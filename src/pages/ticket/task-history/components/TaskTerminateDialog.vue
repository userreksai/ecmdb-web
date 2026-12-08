<template>
  <FormDialog
    v-model="visible"
    :title="title"
    :subtitle="subtitle"
    width="460px"
    :header-icon="mode === 'skip' ? WarningFilled : CircleCloseFilled"
    :confirm-text="mode === 'skip' ? '确认跳过' : '确认终止'"
    :confirm-type="mode === 'skip' ? 'warning' : 'danger'"
    :confirm-loading="loading"
    :confirm-disabled="!reason.trim()"
    :footer-info-text="`任务 ID: ${taskId}`"
    @confirm="submit"
    @cancel="visible = false"
    @closed="reset"
  >
    <div class="terminate-dialog-content">
      <el-alert :title="alertText" type="warning" :closable="false" />
      <el-form label-position="top" @submit.prevent="submit">
        <el-form-item :label="mode === 'skip' ? '跳过原因' : '终止原因'" required>
          <el-input
            v-model="reason"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            resize="none"
            :placeholder="mode === 'skip' ? '请说明跳过原因（会记录在任务上）' : '请说明强制终止原因'"
            autofocus
          />
        </el-form-item>
      </el-form>
    </div>
  </FormDialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import { CircleCloseFilled, WarningFilled } from "@element-plus/icons-vue"
import { FormDialog } from "@/ticket-kit/common/components/Dialogs"
import type { TaskID } from "@/api/ticket/task/types/task"

const props = defineProps<{
  modelValue: boolean
  taskId: TaskID
  loading?: boolean
  /** terminate: 强制终止；skip: 跳过并继续流转（两者都需要填写原因，共用同一个对话框） */
  mode?: "terminate" | "skip"
}>()

const mode = computed(() => props.mode ?? "terminate")
const title = computed(() => (mode.value === "skip" ? "跳过任务" : "强制终止任务"))
const subtitle = computed(() =>
  mode.value === "skip" ? "不再执行本节点，流程按“已跳过”继续流转" : "停止当前执行，稍后可人工重新执行"
)
const alertText = computed(() =>
  mode.value === "skip"
    ? "跳过后本节点结果记为 skipped（网关可通过 <输出变量>.outcome 判断），流程继续向下流转，此操作不可撤销。"
    : "终止后任务将进入已取消状态，可稍后人工重新执行；若任务正在执行，将向执行节点发送停止信号。"
)

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void
  (event: "confirm", reason: string): void
}>()

const reason = ref("")
const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value)
})

const submit = () => {
  const normalizedReason = reason.value.trim()
  if (!normalizedReason || props.loading) return
  emit("confirm", normalizedReason)
}

const reset = () => {
  reason.value = ""
}
</script>

<style scoped lang="scss">
.terminate-dialog-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 2px 8px;
}

:deep(.el-alert) {
  align-items: flex-start;
  padding: 9px 12px;
  line-height: 20px;
}

:deep(.el-form-item) {
  margin-bottom: 0;
}
</style>
