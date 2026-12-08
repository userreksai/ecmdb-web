<template>
  <el-select
    :model-value="modelValue"
    filterable
    :clearable="clearable"
    :disabled="disabled"
    :size="size"
    :loading="loading"
    :placeholder="placeholder"
    @update:model-value="handleChange"
    @visible-change="(v: boolean) => v && load()"
  >
    <el-option v-for="item in codebooks" :key="item.id" :label="item.name" :value="item.id">
      <div class="codebook-option">
        <span class="name">{{ item.name }}</span>
        <span class="meta">{{ item.language }} · {{ item.identifier }}</span>
      </div>
    </el-option>
  </el-select>
</template>

<script setup lang="ts">
/**
 * 代码模板选择器（ticket-kit 简化版）：ECMDB 的代码模板为扁平列表，
 * 替代上游基于 etask 项目/工作区树的选择器，保持相同的 v-model 与 change 事件。
 */
import { onMounted, ref } from "vue"
import { listAllCodebooks } from "@/ticket-kit/api/task/codebook"
import type { codebook } from "@/api/codebook/types/codebook"

withDefaults(
  defineProps<{
    modelValue?: number
    placeholder?: string
    disabled?: boolean
    clearable?: boolean
    size?: "large" | "default" | "small"
    variant?: "fancy" | "simple" | "element"
  }>(),
  { placeholder: "请选择脚本文件", clearable: true, size: "default", variant: "element" }
)

const emit = defineEmits<{
  "update:modelValue": [value: number | undefined]
  change: [item: codebook | null]
}>()

const codebooks = ref<codebook[]>([])
const loading = ref(false)

const load = async () => {
  if (codebooks.value.length > 0 || loading.value) return
  loading.value = true
  try {
    codebooks.value = await listAllCodebooks()
  } finally {
    loading.value = false
  }
}

const handleChange = (id: number | undefined) => {
  emit("update:modelValue", id || undefined)
  emit("change", codebooks.value.find((c) => c.id === id) || null)
}

onMounted(load)
</script>

<style scoped lang="scss">
.codebook-option {
  display: flex;
  justify-content: space-between;
  gap: 12px;

  .meta {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}
</style>
