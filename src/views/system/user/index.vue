<template>
  <PageContainer>
    <!-- 头部区域 -->
    <ManagerHeader
      title="用户管理"
      subtitle="管理系统用户和角色分配"
      add-button-text="新增用户"
      @add="handlerCreateUser"
      @refresh="handleRefresh"
    >
      <template #actions>
        <el-button type="primary" :icon="CirclePlus" class="action-btn" @click="handlerCreateUser">
          新增用户
        </el-button>
        <el-button type="success" :icon="User" class="action-btn" @click="handleSyncUser"> 同步用户 </el-button>
        <el-tooltip content="刷新数据">
          <el-button type="primary" :icon="RefreshRight" circle class="refresh-btn" @click="handleRefresh" />
        </el-tooltip>
      </template>
    </ManagerHeader>

    <!-- 主内容区域 -->
    <DataTable
      :data="usersData"
      :columns="tableColumns"
      :show-selection="true"
      :show-pagination="true"
      :total="paginationData.total"
      :page-size="paginationData.pageSize"
      :current-page="paginationData.currentPage"
      :page-sizes="paginationData.pageSizes"
      :pagination-layout="paginationData.layout"
      :table-props="{}"
      @selection-change="handleSelectionChange"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
    >
      <!-- 用户名称插槽 -->
      <template #userName="{ row }">
        <div class="user-name">
          <span>{{ row.username }}</span>
        </div>
      </template>

      <!-- 创建方式插槽 -->
      <template #createType="{ row }">
        <!-- 与后端一致：1 = LDAP，2 = 系统用户 -->
        <el-tag
          v-if="row.create_type === CREATE_TYPE_SYSTEM"
          type="primary"
          effect="plain"
          class="type-tag"
          disable-transitions
        >
          SYSTEM
        </el-tag>
        <el-tag
          v-else-if="row.create_type === CREATE_TYPE_LDAP"
          type="success"
          effect="plain"
          class="type-tag"
          disable-transitions
        >
          LDAP
        </el-tag>
        <el-tag v-else type="info" effect="plain" class="type-tag" disable-transitions> 未知类型 </el-tag>
      </template>

      <!-- 操作列插槽 -->
      <template #actions="{ row }">
        <OperateBtn
          :items="getOperateBtnItems(row)"
          @routeEvent="handleOperateEvent"
          :operateItem="row"
          :maxLength="2"
        />
      </template>
    </DataTable>

    <!-- 新增/编辑用户对话框 -->
    <FormDialog
      v-model="dialogVisible"
      :title="isEditMode ? '编辑用户' : '新增用户'"
      :subtitle="isEditMode ? '修改用户信息' : '创建新的用户'"
      width="500px"
      header-icon="User"
      @closed="onClosedCreateOrUpdae"
      @confirm="handlerSubmitUser"
      @cancel="onClosedCreateOrUpdae"
    >
      <Form ref="apiRef" @closed="onClosedCreateOrUpdae" @callback="listUsersData" />
    </FormDialog>

    <!-- 角色管理弹窗 -->
    <FormDialog
      v-model="dialogBindRole"
      title="角色分配"
      subtitle="为用户分配相应的角色权限"
      header-icon="UserFilled"
      confirm-text="确认分配"
      :show-footer-info="false"
      @closed="handleRoleCancel"
      @confirm="handleRoleDialogConfirm"
      @cancel="handleRoleCancel"
    >
      <RoleSelector
        ref="roleSelectorRef"
        v-if="dialogBindRole && selectedUser"
        :default-selected-roles="getUserRoleCodes()"
        :user-id="selectedUser.id"
        @confirm="handleRoleConfirm"
        @cancel="handleRoleCancel"
      />
    </FormDialog>

    <!-- 重置密码弹窗（管理员，仅系统用户） -->
    <FormDialog
      v-model="dialogResetPassword"
      title="重置密码"
      :subtitle="resetTarget ? `为用户 ${resetTarget.display_name || resetTarget.username} 设置新密码` : ''"
      width="460px"
      header-icon="Key"
      confirm-text="确认重置"
      :confirm-loading="resetLoading"
      :show-footer-info="false"
      @confirm="handleResetPasswordConfirm"
      @cancel="onClosedResetPassword"
      @closed="onClosedResetPassword"
    >
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-position="top">
        <el-form-item label="新密码" prop="password">
          <el-input
            v-model="resetForm.password"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="6-64 位"
          />
        </el-form-item>
        <el-form-item label="确认新密码" prop="re_password">
          <el-input
            v-model="resetForm.re_password"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="再次输入新密码"
          />
        </el-form-item>
      </el-form>
    </FormDialog>

    <!-- 同步用户弹窗 -->
    <FormDialog
      v-model="dialogSyncUser"
      title="LDAP 用户同步"
      subtitle="从 LDAP 服务器同步用户信息"
      header-icon="Refresh"
      :show-footer="false"
      @closed="onClosedSyncUser"
    >
      <Sync ref="syncRef" @closed="onClosedSyncUser" @listUsersData="listUsersData" />
    </FormDialog>
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, computed, reactive, onMounted } from "vue"
import { usePagination } from "@/common/composables/usePagination"
import { User, Edit, UserFilled, RefreshRight, CirclePlus, Key, Delete } from "@element-plus/icons-vue"
import { listUsersApi, bindRoleCodesAPi, resetPasswordApi, deleteUserApi, getUserInfoApi } from "@/api/user"
import { useUserStore } from "@/pinia/stores/user"
import type { FormInstance, FormRules } from "element-plus"

import RoleSelector from "./roleSelector.vue"
import { user } from "@/api/user/types/user"
import Form from "./form.vue"
import Sync from "./sync.vue"
import { ElMessage, ElMessageBox } from "element-plus"
import DataTable from "@@/components/DataTable/index.vue"
import ManagerHeader from "@/common/components/ManagerHeader/index.vue"
import OperateBtn from "@@/components/OperateBtn/index.vue"
import { FormDialog } from "@@/components/Dialogs"
import PageContainer from "@/common/components/PageContainer/index.vue"

const { paginationData, handleCurrentChange, handleSizeChange } = usePagination()
const dialogVisible = ref<boolean>(false)
const dialogBindRole = ref<boolean>(false)
const dialogSyncUser = ref<boolean>(false)
const isEditMode = ref<boolean>(false)

const apiRef = ref<InstanceType<typeof Form>>()
const syncRef = ref<InstanceType<typeof Sync>>()
const roleSelectorRef = ref<InstanceType<typeof RoleSelector>>()

import type { Column } from "@@/components/DataTable/types"

// 表格列配置
const tableColumns: Column[] = [
  {
    prop: "username",
    label: "用户名称",
    slot: "userName"
  },
  {
    prop: "display_name",
    label: "显示名称"
  },
  {
    prop: "title",
    label: "岗位"
  },
  {
    prop: "create_type",
    label: "创建方式",
    slot: "createType"
  }
]

// 用户创建方式，与后端 domain.CreateType 一致
const CREATE_TYPE_LDAP = 1
const CREATE_TYPE_SYSTEM = 2

const userStore = useUserStore()
const isAdmin = computed(() => userStore.roles.includes("admin"))

// 用户 store 持久化在浏览器中，登录后角色变更（如绑定 admin 角色）不会自动刷新；
// 进入用户管理页时重新拉取当前用户的实际角色，保证管理员操作按钮按最新角色显示
onMounted(async () => {
  try {
    const { data } = await getUserInfoApi()
    if (Array.isArray(data?.role_codes)) userStore.roles = data.role_codes
  } catch (error) {
    console.error("刷新当前用户角色失败:", error)
  }
})

// 操作按钮配置：重置密码仅对系统用户开放（LDAP 用户密码由 LDAP 管理），删除不能作用于自己；两者仅管理员可见
const getOperateBtnItems = (row: user) => {
  const items: Array<{ name: string; code: string; type?: string; icon?: any }> = [
    { name: "修改", code: "edit", type: "primary", icon: Edit },
    { name: "绑定角色", code: "bindRole", type: "success", icon: UserFilled }
  ]
  if (!isAdmin.value) return items
  if (row.create_type === CREATE_TYPE_SYSTEM) {
    items.push({ name: "重置密码", code: "resetPassword", type: "warning", icon: Key })
  }
  if (row.username !== userStore.username) {
    items.push({ name: "删除", code: "delete", type: "danger", icon: Delete })
  }
  return items
}

const handleSyncUser = () => {
  dialogSyncUser.value = true
}

const onClosedSyncUser = () => {
  dialogSyncUser.value = false
}

const handleRefresh = () => {
  listUsersData()
}

// 表格操作处理
const handleOperateEvent = (operateItem: user, actionName: string) => {
  switch (actionName) {
    case "edit":
      handleUpdate(operateItem)
      break
    case "bindRole":
      handleBindRole(operateItem)
      break
    case "resetPassword":
      handleResetPassword(operateItem)
      break
    case "delete":
      handleDelete(operateItem)
      break
  }
}

// ---------- 重置密码 ----------
const dialogResetPassword = ref<boolean>(false)
const resetTarget = ref<user>()
const resetFormRef = ref<FormInstance>()
const resetForm = reactive({ password: "", re_password: "" })
const resetRules: FormRules = {
  password: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 6, max: 64, message: "密码长度需为 6-64 位", trigger: "blur" }
  ],
  re_password: [
    { required: true, message: "请再次输入新密码", trigger: "blur" },
    {
      validator: (_rule, value, callback) => {
        if (value !== resetForm.password) callback(new Error("两次输入的密码不一致"))
        else callback()
      },
      trigger: "blur"
    }
  ]
}

const handleResetPassword = (row: user) => {
  resetTarget.value = row
  dialogResetPassword.value = true
}

const resetLoading = ref<boolean>(false)

const handleResetPasswordConfirm = async () => {
  const target = resetTarget.value
  if (!target || !resetFormRef.value || resetLoading.value) return
  const valid = await resetFormRef.value.validate().catch(() => false)
  if (!valid) return
  resetLoading.value = true
  try {
    await resetPasswordApi({ id: target.id, password: resetForm.password, re_password: resetForm.re_password })
    ElMessage.success(`已重置用户 ${target.username} 的密码`)
    onClosedResetPassword()
  } catch (error) {
    // 错误提示由请求层统一弹出
    console.error("重置密码失败:", error)
  } finally {
    resetLoading.value = false
  }
}

const onClosedResetPassword = () => {
  resetFormRef.value?.resetFields()
  resetForm.password = ""
  resetForm.re_password = ""
  resetTarget.value = undefined
  dialogResetPassword.value = false
}

// ---------- 删除用户 ----------
const handleDelete = async (row: user) => {
  try {
    await ElMessageBox.confirm(
      `确定删除用户「${row.display_name || row.username}」（${row.username}）吗？删除后该用户无法登录，其角色绑定会一并移除，此操作不可恢复。`,
      "删除用户",
      {
        type: "warning",
        confirmButtonText: "确认删除",
        cancelButtonText: "取消",
        confirmButtonClass: "el-button--danger"
      }
    )
  } catch {
    return
  }
  try {
    await deleteUserApi(row.id)
    ElMessage.success(`已删除用户 ${row.username}`)
    // 当前页只剩这一条时回到上一页，避免显示空页
    if (usersData.value.length === 1 && paginationData.currentPage > 1) {
      paginationData.currentPage -= 1
    } else {
      listUsersData()
    }
  } catch (error) {
    console.error("删除用户失败:", error)
  }
}

// 选择变化处理
const handleSelectionChange = (selection: any[]) => {
  console.log("选中的用户:", selection)
}

/** 查询模版列表 */
const usersData = ref<user[]>([])

const listUsersData = () => {
  listUsersApi({
    offset: (paginationData.currentPage - 1) * paginationData.pageSize,
    limit: paginationData.pageSize
  })
    .then(({ data }) => {
      paginationData.total = data.total
      usersData.value = data.users

      reset()
    })
    .catch(() => {
      usersData.value = []
    })
    .finally(() => {})
}

const selectedUser = ref<user>()

const reset = () => {
  selectedUser.value = undefined
}

const handleBindRole = (row: user) => {
  // 打开弹窗
  dialogBindRole.value = true

  // 数据传递
  selectedUser.value = row
}

// 获取用户的角色代码列表
const getUserRoleCodes = (): string[] => {
  // 这里可以根据需要从用户数据中获取角色代码
  return selectedUser.value?.role_codes || []
}

// 处理角色弹窗确认
const handleRoleDialogConfirm = () => {
  if (roleSelectorRef.value) {
    const selectedRoles = roleSelectorRef.value.getSelectedRoles()
    handleRoleConfirm(selectedRoles)
  } else {
    ElMessage.error("无法获取选中的角色")
  }
}

// 处理角色选择确认
const handleRoleConfirm = async (selectedRoles: Array<{ id: number; name: string; code: string; desc: string }>) => {
  if (!selectedUser.value) return

  try {
    const roleCodes = selectedRoles.map((role) => role.code)
    await bindRoleCodesAPi({
      id: selectedUser.value.id,
      role_codes: roleCodes
    })

    ElMessage.success("角色更新成功")
    dialogBindRole.value = false
    listUsersData() // 刷新用户列表
  } catch (error) {
    console.error("角色更新失败:", error)
  }
}

// 处理角色选择取消
const handleRoleCancel = () => {
  dialogBindRole.value = false
}

const handlerCreateUser = () => {
  isEditMode.value = false
  dialogVisible.value = true
}

const handleUpdate = (row: user) => {
  isEditMode.value = true
  dialogVisible.value = true
  nextTick(() => {
    apiRef.value?.setFrom(row)
  })
}

const handlerSubmitUser = () => {
  apiRef.value?.submitForm()
}

const onClosedCreateOrUpdae = () => {
  apiRef.value?.resetForm()
  dialogVisible.value = false
  isEditMode.value = false
}

/** 监听分页参数的变化 */
watch([() => paginationData.currentPage, () => paginationData.pageSize], listUsersData, { immediate: true })
</script>

<style lang="scss" scoped>
/* 用户名称样式 */
.user-name {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  .user-icon {
    color: #3b82f6;
  }
}

/* 类型标签样式 */
.type-tag {
  font-size: 11px;
  font-weight: 500;
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  text-align: center;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .user-manager {
    padding: 16px;
  }

  .manager-header {
    padding: 16px 20px;
    margin-bottom: 16px;

    .header-left {
      .manager-title {
        font-size: 16px;
      }

      .manager-subtitle {
        font-size: 12px;
      }
    }

    .header-right {
      gap: 8px;

      .action-btn {
        height: 32px;
        font-size: 12px;
        padding: 0 12px;
      }

      .refresh-btn {
        width: 32px;
        height: 32px;
      }
    }
  }
}
</style>
