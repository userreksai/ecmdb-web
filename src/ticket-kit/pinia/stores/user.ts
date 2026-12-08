/**
 * ticket-kit 用户 store 兼容（shim）
 *
 * 上游工单页面依赖 eiam 用户 store 的少量能力（当前用户名、按用户名解析用户、权限码）。
 * 这里不新建全局用户状态，而是委托给 fork 的用户 store / 权限 store（ECMDB 会话）：
 *   - isAdmin：拥有 admin 角色（与 ECMDB 鉴权、v-permission 指令一致）
 *   - permissions：当前路由在 ECMDB 菜单中配置的按钮权限码（route.meta.buttons）
 */
import { computed } from "vue"
import { defineStore } from "pinia"
import { useUserStore as useForkUserStore } from "@/pinia/stores/user"
import { usePermissionStore } from "@/pinia/stores/permission"
import router from "@/router/index"
import { toIamUser } from "@/ticket-kit/api/iam/user"
import type { User } from "@/ticket-kit/api/iam/user/type"

export const useUserStore = defineStore("ticket-kit-user", () => {
  const fork = useForkUserStore()
  const permissionStore = usePermissionStore()

  const username = computed(() => fork.username)
  const isAdmin = computed(() => [...fork.roles, ...permissionStore.roles].includes("admin"))
  const permissions = computed<string[]>(() => (router.currentRoute.value.meta.buttons as string[] | undefined) || [])

  const fetchCurrentUser = async () => {
    await fork.getInfo()
  }

  const getUserByUsername = async (targetUsername: string): Promise<User | null> => {
    const u = await fork.resolveUser(targetUsername)
    return u ? toIamUser(u) : null
  }

  const batchGetUsersByUsername = async (targetUsernames: string[]): Promise<User[]> => {
    const unique = [...new Set(targetUsernames.filter(Boolean))]
    const users = await Promise.all(unique.map((un) => getUserByUsername(un)))
    return users.filter((u): u is User => !!u)
  }

  return { username, isAdmin, permissions, fetchCurrentUser, getUserByUsername, batchGetUsersByUsername }
})
