/**
 * ticket-kit 请求层兼容（shim）
 *
 * 上游工单页面面向 eiam 多租户请求层编写（API_SERVICE.TICKET / IAM、租户请求头、凭证工具）。
 * 本部署沿用 fork 自身的请求实例与登录凭证（ECMDB 会话），这里只做导出层面的适配：
 *   - API_SERVICE 增加 TICKET（eflow，经 /api/ticket 转发）；IAM 指向 ECMDB（用户、部门由 ECMDB 提供）
 *   - 单租户部署不发送租户请求头，租户相关工具返回空值
 */
import instance, { API_SERVICE as FORK_API_SERVICE } from "@/common/utils/service"
import { getToken } from "@@/utils/cache/cookies"

export const API_SERVICE = {
  ...FORK_API_SERVICE,
  TICKET: import.meta.env.VITE_TICKET_API_PREFIX || "ticket",
  IAM: FORK_API_SERVICE.CMDB
}

export type ApiService = keyof typeof API_SERVICE

export const ACTIVE_TENANT_HEADER = "X-Active-Tenant-ID"

/** 单租户部署：无活跃租户 */
export function getActiveTenantId(): number | undefined {
  return undefined
}

/** 单租户部署：不需要租户请求头 */
export function activeTenantHeaders(_tenantId?: number): Record<string, string> {
  return {}
}

/** 单租户部署：不需要指定执行租户 */
export function withActiveTenant(_tenantId?: number): Record<string, never> {
  return {}
}

/** 为非 Axios 请求（例如 SSE）构造认证头，与 fork 请求实例的 Bearer 规则一致 */
export function authHeaders(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export default instance
