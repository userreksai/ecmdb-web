<template>
  <PageContainer>
    <!-- 头部区域 -->
    <ManagerHeader
      title="代码本管理"
      subtitle="管理任务代码本和脚本配置"
      add-button-text="新增代码本"
      @add="handlerCreate"
      @refresh="listCodebooksData"
    />

    <!-- 筛选 -->
    <div class="filter-bar">
      <el-input
        v-model="filters.keyword"
        placeholder="搜索名称 / 唯一标识"
        clearable
        class="filter-keyword"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      />
      <el-input
        v-model="filters.tag"
        placeholder="按标签筛选"
        clearable
        class="filter-tag"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      />
      <el-button type="primary" @click="handleSearch">查询</el-button>
    </div>

    <!-- 主内容区域 -->
    <DataTable
      :data="codebooksData"
      :columns="tableColumns"
      :show-selection="true"
      :show-pagination="true"
      :total="paginationData.total"
      :page-size="paginationData.pageSize"
      :current-page="paginationData.currentPage"
      :page-sizes="paginationData.pageSizes"
      :pagination-layout="paginationData.layout"
      @selection-change="handleSelectionChange"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
    >
      <template #tags="{ row }">
        <el-tag v-for="tag in row.tags || []" :key="tag" size="small" class="tag-item" @click="filterByTag(tag)">
          {{ tag }}
        </el-tag>
        <span v-if="!row.tags?.length" class="muted">-</span>
      </template>
      <template #version="{ row }">
        <span>v{{ row.version || 1 }}</span>
      </template>
      <!-- 操作列插槽 -->
      <template #actions="{ row }">
        <OperateBtn :items="operateBtnItems" @routeEvent="handleOperateEvent" :operateItem="row" :maxLength="2" />
      </template>
    </DataTable>
    <!-- 新增/编辑模版 -->
    <el-card v-show="addDialogDrawer">
      <WizardContainer
        :steps="codebookSteps"
        :formData="formData"
        :formRules="formRules"
        @update:formData="updateFormData"
        @close="onClosed"
        @save="saveCodebook"
        ref="wizardRef"
      />
    </el-card>
    <!-- 运行器管理抽屉 -->
    <RunnerDrawer ref="runnerDrawerRef" />
    <!-- 试运行 -->
    <DryRunDialog ref="dryRunRef" />
  </PageContainer>
</template>

<script setup lang="ts">
import { h, ref, reactive, watch, computed, nextTick, markRaw } from "vue"
import { Document, Edit, Delete, Setting, VideoPlay, List } from "@element-plus/icons-vue"
import { usePagination } from "@/common/composables/usePagination"
import WizardContainer from "@@/components/WizardContainer/index.vue"
import OperateBtn from "@@/components/OperateBtn/index.vue"
import { codebook, type createOrUpdateCodebookReq } from "@/api/codebook/types/codebook"
import { cloneDeep } from "lodash-es"
import { deleteCodebookApi, listCodebookApi, createCodebookApi, updateCodebookApi } from "@/api/codebook"
import { collectAutomationReferences } from "@/api/ticket/automation-references"
import { ElMessage, ElMessageBox } from "element-plus"
import InfoPage from "./modal/info.vue"
import Code from "./modal/code.vue"
import ManagerHeader from "@/common/components/ManagerHeader/index.vue"
import DataTable from "@/common/components/DataTable/index.vue"
import PageContainer from "@/common/components/PageContainer/index.vue"
import RunnerDrawer from "./components/RunnerDrawer.vue"
import DryRunDialog from "./components/DryRunDialog.vue"
import ParamsPage from "./modal/params.vue"
const { paginationData, handleCurrentChange, handleSizeChange } = usePagination()
const addDialogDrawer = ref<boolean>(false)

const wizardRef = ref()
const codeEditorMode = ref<"simple" | "advanced">("simple")

import type { Column } from "@@/components/DataTable/types"

// 表格列配置
const tableColumns: Column[] = [
  { prop: "name", label: "名称", align: "center" },
  { prop: "identifier", label: "唯一标识", align: "center" },
  { prop: "tags", label: "标签", align: "center", slot: "tags", minWidth: 160 },
  { prop: "version", label: "版本", align: "center", slot: "version", width: 80 },
  { prop: "secret", label: "密钥", align: "center", width: 320 }
]

// 操作按钮配置
const operateBtnItems = [
  { name: "修改", code: "edit", type: "primary", icon: markRaw(Edit) },
  { name: "执行单元", code: "runner", type: "success", icon: markRaw(Setting) },
  { name: "试运行", code: "dry_run", type: "warning", icon: markRaw(VideoPlay) },
  { name: "删除", code: "delete", type: "danger", icon: markRaw(Delete) }
]

// 选中的行
const selectedRows = ref<codebook[]>([])

// 操作按钮事件
const handleOperateEvent = (row: codebook, action: string) => {
  if (action === "edit") {
    handleUpdate(row)
  } else if (action === "delete") {
    handleDelete(row)
  } else if (action === "runner") {
    handleOpenRunnerDrawer(row)
  } else if (action === "dry_run") {
    dryRunRef.value?.open(row)
  }
}

// 选择变化事件
const handleSelectionChange = (selection: codebook[]) => {
  selectedRows.value = selection
}

// 向导步骤配置
const codebookSteps = computed(() => [
  {
    title: "基本信息",
    description: "填写脚本基本信息",
    icon: markRaw(Document),
    component: markRaw(InfoPage)
  },
  {
    title: "参数与说明",
    description: "声明入参、出参与分类标签",
    icon: markRaw(List),
    component: markRaw(ParamsPage)
  },
  {
    title: "代码编写",
    description: codeEditorMode.value === "simple" ? "编写脚本代码" : "管理多文件项目",
    icon: markRaw(Edit),
    component: markRaw(Code)
  }
])

// 表单数据
const formData = ref<createOrUpdateCodebookReq>(createDefaultFormData())

// 表单验证规则
const formRules = computed(() => {
  const currentStep = wizardRef.value?.currentStep || 0
  if (currentStep === 0) {
    // 基本信息页面验证规则
    return {
      name: [{ required: true, message: "必须输入名称", trigger: "blur" }],
      owner: [{ required: true, message: "必须输入管理员", trigger: "blur" }],
      identifier: [{ required: true, message: "必须输入唯一标识", trigger: "blur" }],
      language: [{ required: true, message: "必须选择脚本语言", trigger: "change" }]
    }
  }
  return {}
})

const codebookRow = ref<codebook>(createDefaultCodebook())

// 创建默认表单数据
function createDefaultFormData(): createOrUpdateCodebookReq {
  return {
    name: "",
    code: "",
    language: "shell",
    owner: "",
    identifier: "",
    description: "",
    tags: [],
    inputs: [],
    outputs: []
  }
}

// 创建默认 codebook 数据
function createDefaultCodebook(): codebook {
  return {
    id: 0,
    name: "",
    owner: "",
    code: "",
    language: "",
    identifier: "",
    secret: "",
    description: "",
    tags: [],
    inputs: [],
    outputs: []
  }
}

// 重置表单数据
function resetFormData() {
  formData.value = createDefaultFormData()
}

// 重置 codebook 数据
function resetCodebookRow() {
  codebookRow.value = createDefaultCodebook()
}

// 监听弹窗显示状态
watch(
  () => addDialogDrawer.value,
  (val: any) => {
    if (val) {
      // 重置到第一步
      nextTick(() => {
        wizardRef.value?.setStep(0)
      })
    }
  }
)

// 监听编辑数据
watch(
  () => codebookRow.value,
  async (val) => {
    if (val && addDialogDrawer.value) {
      // 使用 nextTick 避免循环更新
      nextTick(async () => {
        const newFormData = cloneDeep(val)
        // owner 现在直接存储为 username，无需转换
        formData.value = newFormData
      })
    } else if (!val) {
      // 重置表单数据
      resetFormData()
    }
  },
  { immediate: true }
)

const handlerCreate = () => {
  resetCodebookRow()
  addDialogDrawer.value = true
}

const handleUpdate = (row: codebook) => {
  codebookRow.value = cloneDeep(row)
  addDialogDrawer.value = true
}

const onClosed = () => {
  addDialogDrawer.value = false
  listCodebooksData()
}

// 向导相关方法
const updateFormData = (data: createOrUpdateCodebookReq) => {
  formData.value = { ...formData.value, ...data }
}

// 准备提交数据
function prepareSubmitData(): createOrUpdateCodebookReq {
  return { ...formData.value }
}

// 判断是否为更新操作
function isUpdateOperation(): boolean {
  return !!formData.value.id
}

// 获取对应的 API 函数
function getApiFunction() {
  return isUpdateOperation() ? updateCodebookApi : createCodebookApi
}

// 处理保存成功
function handleSaveSuccess() {
  ElMessage.success("保存成功")
  onClosed()
}

// 处理保存失败
function handleSaveError(error: any) {
  console.error("保存失败:", error)
}

const saveCodebook = async () => {
  try {
    const submitData = prepareSubmitData()
    const api = getApiFunction()
    await api(submitData)
    handleSaveSuccess()
  } catch (error) {
    handleSaveError(error)
  }
}

// 列表筛选条件
const filters = reactive({ keyword: "", tag: "" })
const dryRunRef = ref<InstanceType<typeof DryRunDialog>>()

const handleSearch = () => {
  if (paginationData.currentPage !== 1) {
    paginationData.currentPage = 1 // 页码变化会触发 watch 重新查询
    return
  }
  listCodebooksData()
}

const filterByTag = (tag: string) => {
  filters.tag = tag
  handleSearch()
}

/** 查询模版列表 */
const codebooksData = ref<codebook[]>([])

// 构建查询参数
function buildQueryParams() {
  return {
    offset: (paginationData.currentPage - 1) * paginationData.pageSize,
    limit: paginationData.pageSize,
    keyword: filters.keyword.trim() || undefined,
    tag: filters.tag.trim() || undefined
  }
}

// 处理查询成功
function handleQuerySuccess(data: any) {
  paginationData.total = data.total
  codebooksData.value = data.codebooks
}

// 处理查询失败
function handleQueryError() {
  codebooksData.value = []
}

const listCodebooksData = () => {
  listCodebookApi(buildQueryParams())
    .then(({ data }) => handleQuerySuccess(data))
    .catch(() => handleQueryError())
    .finally(() => {})
}

// 构建删除确认消息
function buildDeleteMessage(row: codebook) {
  return h("p", null, [
    h("span", null, "正在删除名称: "),
    h("i", { style: "color: red" }, `${row.name}`),
    h("span", null, " 确认删除？")
  ])
}

// 处理删除成功
function handleDeleteSuccess() {
  ElMessage.success("删除成功")
  listCodebooksData()
}

// 执行删除操作
function executeDelete(row: codebook) {
  deleteCodebookApi(row.id).then(handleDeleteSuccess)
}

const handleDelete = async (row: codebook) => {
  // 删除前检查是否仍被流程自动化节点引用，被引用时禁止删除
  let refs: string[]
  try {
    refs = await collectAutomationReferences({ codebookId: row.id })
  } catch {
    ElMessage.error("查询脚本引用失败，暂不允许删除")
    return
  }
  if (refs.length > 0) {
    ElMessageBox.alert(
      h("div", null, [
        h("p", null, `脚本「${row.name}」仍被以下流程节点引用，请先修改流程：`),
        h(
          "ul",
          { style: "margin: 8px 0 0 16px; list-style: disc" },
          refs.map((line) => h("li", null, line))
        )
      ]),
      "无法删除",
      { type: "warning", confirmButtonText: "知道了" }
    )
    return
  }
  ElMessageBox({
    title: "删除确认",
    message: buildDeleteMessage(row),
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  }).then(() => executeDelete(row))
}

/** 监听分页参数的变化 */
watch([() => paginationData.currentPage, () => paginationData.pageSize], listCodebooksData, { immediate: true })

// ------ 执行单元 (Runner) 相关逻辑 ------
const runnerDrawerRef = ref<InstanceType<typeof RunnerDrawer>>()

const handleOpenRunnerDrawer = (row: codebook) => {
  runnerDrawerRef.value?.open(row)
}
</script>

<style lang="scss">
.add-drawer {
  .el-drawer__header {
    margin: 0;
  }
}
</style>

<style lang="scss" scoped>
.filter-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.filter-keyword {
  width: 260px;
}

.filter-tag {
  width: 180px;
}

.tag-item {
  margin: 2px;
  cursor: pointer;
}

.muted {
  color: #94a3b8;
}

/* 代码编辑器模式选择器 */
.editor-mode-selector {
  padding: 16px 24px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  text-align: center;

  .el-radio-group {
    .el-radio-button__inner {
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 500;
    }
  }
}

/* WizardContainer 现在自动处理全屏覆盖，无需额外样式 */
</style>
