<template>
  <el-dialog
    v-model="visible"
    :title="`试运行：${current?.name || ''}`"
    width="820px"
    :close-on-click-modal="false"
    destroy-on-close
    @closed="reset"
  >
    <el-alert
      type="warning"
      :closable="false"
      show-icon
      title="试运行会在所选执行单元上真实执行脚本，可能产生副作用；脚本入参中会带上 dry_run=true，可据此跳过危险操作。"
    />

    <el-form label-position="top" class="dry-run-form">
      <div class="form-row">
        <el-form-item label="执行单元" required class="grow">
          <el-select
            v-model="runnerId"
            placeholder="选择绑定了该脚本的执行单元"
            :loading="runnersLoading"
            :disabled="running"
            class="full-width"
          >
            <el-option v-for="r in runners" :key="r.id" :label="r.name" :value="r.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="最长执行时间（秒）">
          <el-input-number v-model="timeoutSeconds" :min="10" :max="1800" :step="30" :disabled="running" />
        </el-form-item>
      </div>
      <el-form-item label="测试入参（JSON 对象）">
        <el-input v-model="argsText" type="textarea" :rows="6" spellcheck="false" :disabled="running" class="mono" />
        <div v-if="argsError" class="error-text">{{ argsError }}</div>
      </el-form-item>
    </el-form>

    <div v-if="executionId" class="result">
      <div class="result-head">
        <span
          >执行 #{{ executionId }}<template v-if="codebookVersion">（脚本 v{{ codebookVersion }}）</template></span
        >
        <el-tag :type="statusTag.type" effect="light">{{ statusTag.text }}</el-tag>
      </div>
      <pre ref="logRef" class="log-box">{{ logText || "等待日志输出…" }}</pre>
      <div v-if="output" class="output">
        <div class="output-title">脚本输出</div>
        <pre class="log-box output-box">{{ output }}</pre>
      </div>
    </div>

    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" :loading="running" :disabled="!runnerId" @click="start">
        {{ executionId ? "再次运行" : "开始试运行" }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from "vue"
import { ElMessage } from "element-plus"
import type { codebook } from "@/api/codebook/types/codebook"
import type { runner } from "@/api/runner/types/runner"
import { listRunnerByCodebookUidApi } from "@/api/runner"
import { dryRunCodebookApi, getDryRunResultApi } from "@/api/ticket/task"
import { buildSampleArgs } from "../utils/params"

/** 轮询间隔（毫秒） */
const POLL_INTERVAL = 2000

const visible = ref(false)
const current = ref<codebook>()
const runners = ref<runner[]>([])
const runnersLoading = ref(false)
const runnerId = ref<number>()
const timeoutSeconds = ref(300)
const argsText = ref("{}")
const argsError = ref("")

const running = ref(false)
const executionId = ref(0)
const codebookVersion = ref(0)
const status = ref("")
const output = ref("")
const logs = ref<string[]>([])
const minLogId = ref(0)
const logRef = ref<HTMLElement>()
let timer: ReturnType<typeof setTimeout> | undefined

const logText = computed(() => logs.value.join("\n"))

const statusTag = computed(() => {
  switch (status.value) {
    case "SUCCESS":
      return { type: "success" as const, text: "成功" }
    case "CANCELLED":
      return { type: "info" as const, text: "已终止" }
    case "FAILED":
    case "FAILED_RETRYABLE":
    case "FAILED_RESCHEDULABLE":
      return { type: "danger" as const, text: "失败" }
    default:
      return { type: "warning" as const, text: running.value ? "执行中" : status.value || "等待中" }
  }
})

const stopPolling = () => {
  if (timer) clearTimeout(timer)
  timer = undefined
}

const reset = () => {
  stopPolling()
  running.value = false
  executionId.value = 0
  codebookVersion.value = 0
  status.value = ""
  output.value = ""
  logs.value = []
  minLogId.value = 0
  argsError.value = ""
}

/** 打开试运行弹窗：加载绑定该脚本的执行单元，并按入参声明预填测试入参 */
const open = async (row: codebook) => {
  reset()
  current.value = row
  argsText.value = JSON.stringify(buildSampleArgs(row.inputs), null, 2)
  runnerId.value = undefined
  visible.value = true
  runnersLoading.value = true
  try {
    const { data } = await listRunnerByCodebookUidApi({ codebook_uid: row.identifier, offset: 0, limit: 100 })
    runners.value = data?.runners || []
    if (runners.value.length === 1) runnerId.value = runners.value[0].id
    if (runners.value.length === 0) ElMessage.warning("该脚本还没有执行单元，请先在“执行单元”中创建")
  } catch {
    runners.value = []
  } finally {
    runnersLoading.value = false
  }
}

const parseArgs = (): Record<string, unknown> | undefined => {
  try {
    const parsed = JSON.parse(argsText.value || "{}")
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      argsError.value = "测试入参必须是 JSON 对象"
      return undefined
    }
    argsError.value = ""
    return parsed
  } catch (e) {
    argsError.value = `JSON 格式错误：${(e as Error).message}`
    return undefined
  }
}

const poll = async () => {
  if (!executionId.value) return
  try {
    const { data } = await getDryRunResultApi(executionId.value, minLogId.value)
    status.value = data.status
    output.value = data.output || ""
    if (data.logs?.length) {
      logs.value.push(...data.logs.map((l) => l.content))
      nextTick(() => logRef.value?.scrollTo({ top: logRef.value.scrollHeight }))
    }
    if (data.max_id > minLogId.value) minLogId.value = data.max_id
    if (data.finished) {
      running.value = false
      return
    }
  } catch {
    // 单次查询失败不终止轮询，网络恢复后继续
  }
  if (visible.value && running.value) timer = setTimeout(poll, POLL_INTERVAL)
}

const start = async () => {
  if (!current.value || !runnerId.value || running.value) return
  const args = parseArgs()
  if (!args) return
  reset()
  running.value = true
  try {
    const { data } = await dryRunCodebookApi({
      codebook_id: current.value.id,
      runner_id: runnerId.value,
      args,
      max_execution_seconds: timeoutSeconds.value
    })
    executionId.value = data.execution_id
    codebookVersion.value = data.codebook_version
    poll()
  } catch {
    running.value = false
    ElMessage.error("提交试运行失败")
  }
}

onBeforeUnmount(stopPolling)

defineExpose({ open })
</script>

<style scoped lang="scss">
.dry-run-form {
  margin-top: 16px;
}

.form-row {
  display: flex;
  gap: 16px;
}

.grow {
  flex: 1;
}

.full-width {
  width: 100%;
}

.mono :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.error-text {
  color: #dc2626;
  font-size: 12px;
  margin-top: 4px;
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-weight: 600;
}

.log-box {
  max-height: 280px;
  overflow: auto;
  margin: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: #0f172a;
  color: #e2e8f0;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}

.output {
  margin-top: 12px;
}

.output-title {
  font-weight: 600;
  margin-bottom: 6px;
}

.output-box {
  max-height: 160px;
}
</style>
