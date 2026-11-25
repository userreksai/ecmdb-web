/**
 * IAM 用户接口兼容（ticket-kit）：上游调用 eiam，这里改为调用 ECMDB 用户接口并转换为 IAM 用户结构。
 */
import { findByUsernameApi, findByUsernamesApi, findByUserIdApi, listUsersByKeywordApi } from "@/api/user"
import type { user as ForkUser } from "@/api/user/types/user"
import type * as user from "./type"

/** ECMDB 用户 → IAM 用户结构 */
export function toIamUser(u: ForkUser): user.User {
  return {
    id: u.id,
    username: u.username,
    email: u.email || "",
    nickname: u.display_name || u.username,
    avatar: "",
    job_title: u.title || "",
    phone: "",
    source: u.create_type === 1 ? "ldap" : "system",
    ctime: 0,
    utime: 0,
    last_login_at: 0,
    console_login: true,
    mfa_bound: false,
    mfa_type: ""
  }
}

/** 获取用户列表：usernames 精确批量查询优先，否则按关键字分页搜索 */
export async function listUsersApi(data: user.ListUserRequest): Promise<{ data: user.UserListData }> {
  if (data.usernames && data.usernames.length > 0) {
    const { data: res } = await findByUsernamesApi(data.usernames)
    const users = (res?.users || []).map(toIamUser)
    return { data: { total: users.length, users } }
  }
  const { data: res } = await listUsersByKeywordApi({
    keyword: data.keyword || "",
    offset: data.offset,
    limit: data.limit
  })
  return { data: { total: res?.total || 0, users: (res?.users || []).map(toIamUser) } }
}

/** 用户详情：按 ID 或用户名 */
export async function userDetailApi(params: { id?: number | string; username?: string }): Promise<{ data: user.UserData }> {
  const { data: u } = params.username
    ? await findByUsernameApi(params.username)
    : await findByUserIdApi(Number(params.id))
  return {
    data: { user: toIamUser(u), is_admin: (u.role_codes || []).includes("admin"), permissions: [] }
  }
}
