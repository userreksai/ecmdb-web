<template>
  <div class="params-container">
    <el-form label-position="top" class="params-form">
      <el-form-item label="用途说明">
        <el-input
          v-model="localFormData.description"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="说明脚本做什么、对哪些系统有副作用、是否可重复执行"
          @input="updateFormData"
        />
      </el-form-item>

      <el-form-item label="分类标签">
        <el-select
          v-model="localFormData.tags"
          multiple
          filterable
          allow-create
          default-first-option
          :multiple-limit="10"
          :reserve-keyword="false"
          placeholder="输入后回车添加，如：部署、数据库、巡检"
          class="full-width"
          @change="updateFormData"
        />
        <div class="hint">最多 10 个，每个不超过 20 个字符，脚本库列表可按标签筛选</div>
      </el-form-item>

      <div v-for="section in sections" :key="section.key" class="param-section">
        <div class="param-header">
          <div>
            <span class="param-title">{{ section.title }}</span>
            <span class="hint">{{ section.hint }}</span>
          </div>
          <el-button size="small" type="primary" plain :icon="Plus" @click="addParam(section.key)">添加</el-button>
        </div>
        <el-table :data="localFormData[section.key]" size="small" border empty-text="暂未声明">
          <el-table-column label="参数名" min-width="140">
            <template #default="{ row }">
              <el-input v-model="row.name" placeholder="如 env" @input="updateFormData" />
            </template>
          </el-table-column>
          <el-table-column label="显示名" min-width="120">
            <template #default="{ row }">
              <el-input v-model="row.label" placeholder="如 环境" @input="updateFormData" />
            </template>
          </el-table-column>
          <el-table-column label="类型" width="110">
            <template #default="{ row }">
              <el-select v-model="row.type" @change="updateFormData">
                <el-option v-for="opt in PARAM_TYPE_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
            </template>
          </el-table-column>
          <template v-if="section.key === 'inputs'">
            <el-table-column label="必填" width="64" align="center">
              <template #default="{ row }">
                <el-checkbox v-model="row.required" @change="updateFormData" />
              </template>
            </el-table-column>
            <el-table-column label="默认值" min-width="120">
              <template #default="{ row }">
                <el-input v-model="row.default" placeholder="试运行时预填" @input="updateFormData" />
              </template>
            </el-table-column>
          </template>
          <el-table-column label="说明" min-width="160">
            <template #default="{ row }">
              <el-input v-model="row.description" @input="updateFormData" />
            </template>
          </el-table-column>
          <el-table-column width="60" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" :icon="Delete" @click="removeParam(section.key, $index)" />
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-form>

    <FormActions
      :show-previous="true"
      previous-text="← 上一步"
      @previous="previous"
      @next="handleNext"
      @cancel="close"
    />
  </div>
</template>

<script setup lang="ts">
import { watch } from "vue"
import { ElMessage } from "element-plus"
import { Delete, Plus } from "@element-plus/icons-vue"
import FormActions from "@@/components/FormActions/index.vue"
import { useFormHandler } from "@@/composables/useFormHandler"
import type { createOrUpdateCodebookReq } from "@/api/codebook/types/codebook"
import { PARAM_TYPE_OPTIONS, createParam, validateParams } from "../utils/params"

type ParamKey = "inputs" | "outputs"

const props = defineProps<{ formData: createOrUpdateCodebookReq }>()
const emits = defineEmits<{
  (e: "update:formData", data: createOrUpdateCodebookReq): void
  (e: "next"): void
  (e: "previous"): void
  (e: "close"): void
}>()

const { localFormData, updateFormData, next, previous, close, setFormData } = useFormHandler(
  props.formData,
  emits,
  "codebook"
)

const sections: { key: ParamKey; title: string; hint: string }[] = [
  { key: "inputs", title: "入参声明", hint: "脚本需要的工单字段或上游节点输出，设计流程时据此选择要传入的字段" },
  { key: "outputs", title: "出参声明", hint: "脚本经结果通道输出的 JSON 字段，网关可用 <输出变量>.<字段> 判断" }
]

// 历史脚本没有这些字段，统一补成空值，保证表格与多选框可编辑
const ensureMeta = (data: createOrUpdateCodebookReq) => ({
  ...data,
  description: data.description || "",
  tags: data.tags ? [...data.tags] : [],
  inputs: (data.inputs || []).map((p) => ({ ...p })),
  outputs: (data.outputs || []).map((p) => ({ ...p }))
})

watch(
  () => props.formData,
  (val) => setFormData(ensureMeta(val)),
  { deep: true, immediate: true }
)

const addParam = (key: ParamKey) => {
  localFormData.value[key] = [...(localFormData.value[key] || []), createParam()]
  updateFormData()
}

const removeParam = (key: ParamKey, index: number) => {
  localFormData.value[key] = (localFormData.value[key] || []).filter((_: unknown, i: number) => i !== index)
  updateFormData()
}

const handleNext = () => {
  const error =
    validateParams("入参", localFormData.value.inputs || []) ||
    validateParams("出参", localFormData.value.outputs || [])
  if (error) {
    ElMessage.error(error)
    return
  }
  updateFormData()
  next()
}
</script>

<style scoped lang="scss">
.params-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.params-form {
  padding: 8px 4px;
}

.full-width {
  width: 100%;
}

.hint {
  margin-left: 8px;
  color: #94a3b8;
  font-size: 12px;
}

.param-section {
  margin-bottom: 20px;
}

.param-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.param-title {
  font-weight: 600;
  color: #1e293b;
}
</style>
