/** IAM 用户结构（ticket-kit 兼容层）：字段与上游 eiam 一致，数据来自 ECMDB 用户 */
export interface User {
  id: number
  username: string
  email: string
  nickname: string
  avatar: string
  job_title: string
  phone: string
  source: string
  ctime: number
  utime: number
  last_login_at: number
  console_login: boolean
  mfa_bound: boolean
  mfa_type: string
  status?: string
  identities?: unknown[]
}

export interface UserListData {
  total: number
  users: User[]
}

export interface UserData {
  user: User
  is_admin: boolean
  permissions: string[]
}

export interface ListUserRequest {
  offset: number
  limit: number
  keyword?: string
  /** 按用户名精确批量查询（优先级高于 keyword 模糊搜索） */
  usernames?: string[]
}
