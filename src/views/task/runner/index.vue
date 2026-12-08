<template>
  <PageContainer>
    <!-- 头部区域 -->
    <ManagerHeader
      title="运行器管理"
      subtitle="管理工作节点运行器配置"
      add-button-text="新增运行器"
      @add="handlerCreate"
      @refresh="listRunnerData"
    />

    <!-- 主内容区域 -->
    <DataTable
      :data="runnersData"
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
      <!-- 运行模式插槽 -->
      <template #kind="{ row }">
        <el-tag v-if="row.kind === Kind.KAFKA" type="info" effect="light" round> 消息推送 </el-tag>
        <el-tag v-else-if="row.kind === Kind.GRPC" type="success" effect="light" round> 分布式调度 </el-tag>
      </template>

      <!-- 标签列插槽 -->
      <template #tags="{ row }">
        <el-tag
          v-for="tag in row.tags"
          :key="tag"
          :style="{ marginRight: '5px' }"
          effect="plain"
          type="primary"
          size="small"
          round
        >
          {{ tag }}
        </el-tag>
      </template>

      <!-- 操作列插槽 -->
      <template #actions="{ row }">
        <OperateBtn :items="operateBtnItems" @routeEvent="handleOperateEvent" :operateItem="row" :maxLength="2" />
      </template>
    </DataTable>
    <Drawer
      v-model="dialogVisible"
      :title="isEditMode ? '修改执行器' : '添加执行器'"
      subtitle="配置执行器的基本信息和运行参数"
      :header-icon="Setting"
      size="35%"
      direction="rtl"
      :show-footer="true"
      cancel-button-text="取消"
      confirm-button-text="保存"
      @closed="onClosed"
      @cancel="dialogVisible = false"
      @confirm="handlerCreateOrUpdagte"
    >
      <!-- 注册Runner -->
      <Form ref="runnerApiRef" @callback="listRunnerData" @closed="onClosed" />
    </Drawer>
  </PageContainer>
</template>

<script setup lang="ts">
import { h, nextTick, ref, watch } from "vue"
import { Edit, Delete, Setting } from "@element-plus/icons-vue"
import { usePagination } from "@/common/composables/usePagination"
import { runner, Kind } from "@/api/runner/types/runner"
import { deleteRunnerApi, listRunnerApi } from "@/api/runner"
import { collectAutomationReferences } from "@/api/ticket/automation-references"
import Form from "./form.vue"
import { ElMessage, ElMessageBox } from "element-plus"
import ManagerHeader from "@/common/components/ManagerHeader/index.vue"
import DataTable from "@/common/components/DataTable/index.vue"
import PageContainer from "@/common/components/PageContainer/index.vue"
import OperateBtn from "@@/components/OperateBtn/index.vue"
import { Drawer } from "@@/components/Dialogs"
const { paginationData, handleCurrentChange, handleSizeChange } = usePagination()

import type { Column } from "@@/components/DataTable/types"

// 表格列配置
const tableColumns: Column[] = [
  { prop: "name", label: "名称", align: "center", width: 300 },
  { prop: "kind", label: "运行模式", align: "center", slot: "kind" },
  { prop: "codebook_uid", label: "绑定任务模版", align: "center" },
  { prop: "tags", label: "标签", align: "center", slot: "tags" }
]

// 操作按钮配置
const operateBtnItems = [
  { name: "修改", code: "edit", type: "primary", icon: Edit },
  { name: "删除", code: "delete", type: "danger", icon: Delete }
]

// 选中的行
const selectedRows = ref<runner[]>([])

// 操作按钮事件
const handleOperateEvent = (row: runner, action: string) => {
  if (action === "edit") {
    handleUpdate(row)
  } else if (action === "delete") {
    handleDelete(row)
  }
}

// 选择变化事件
const handleSelectionChange = (selection: runner[]) => {
  selectedRows.value = selection
}

const runnerApiRef = ref<InstanceType<typeof Form>>()
const dialogVisible = ref<boolean>(false)
const isEditMode = ref<boolean>(false)

const handlerCreate = () => {
  isEditMode.value = false
  dialogVisible.value = true
}

const onClosed = () => {
  runnerApiRef.value?.resetForm()
  dialogVisible.value = false
  isEditMode.value = false
}

/** 查询模版列表 */
const runnersData = ref<runner[]>([])
const listRunnerData = () => {
  listRunnerApi({
    offset: (paginationData.currentPage - 1) * paginationData.pageSize,
    limit: paginationData.pageSize
  })
    .then(({ data }) => {
      paginationData.total = data.total
      runnersData.value = data.runners
    })
    .catch(() => {
      runnersData.value = []
    })
    .finally(() => {})
}

const handleUpdate = (row: runner) => {
  isEditMode.value = true
  dialogVisible.value = true
  nextTick(() => {
    runnerApiRef.value?.setFrom(row)
  })
}

const handlerCreateOrUpdagte = () => {
  runnerApiRef.value?.submitForm()
}

const handleDelete = async (row: runner) => {
  // 删除前检查是否仍被流程节点或自动派发规则引用，被引用时禁止删除
  let refs: string[]
  try {
    refs = await collectAutomationReferences({ runnerId: row.id })
  } catch {
    ElMessage.error("查询执行单元引用失败，暂不允许删除")
    return
  }
  if (refs.length > 0) {
    ElMessageBox.alert(
      h("div", null, [
        h("p", null, `执行单元「${row.name}」仍被以下配置引用，请先修改或删除这些引用：`),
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
    message: h("p", null, [
      h("span", null, "正在删除名称: "),
      h("i", { style: "color: red" }, `${row.name}`),
      h("span", null, " 确认删除？")
    ]),
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  }).then(() => {
    deleteRunnerApi(row.id).then(() => {
      ElMessage.success("删除成功")
      listRunnerData()
    })
  })
}

/** 监听分页参数的变化 */
watch([() => paginationData.currentPage, () => paginationData.pageSize], listRunnerData, { immediate: true })
</script>

<style lang="scss" scoped>
.target-info {
  display: flex;
  justify-content: center;
  align-items: center;

  .execute-target {
    font-weight: 500;
    color: var(--el-color-success);
  }
}
</style>
