/**
 * 值班接口兼容（ticket-kit）：本部署不接入 ealert，"值班人"审批规则使用 ECMDB 排班（rota）。
 * eflow 后端同样通过 ECMDB rota gRPC 解析当前值班人，ID 两边一致。
 */
import { listRotasApi } from "@/api/rota"
import type * as oncall from "./types/oncall"

/** 值班计划列表（ECMDB rota → OnCall 结构） */
export async function listOnCallsApi(data: oncall.Page): Promise<{ data: oncall.OnCalls }> {
  const { data: res } = await listRotasApi({ offset: data.offset || 0, limit: data.limit })
  const oncalls = (res?.rotas || []).map(
    (r) =>
      ({
        id: r.id,
        name: r.name,
        desc: r.desc,
        enabled: r.enabled,
        owner: r.owner,
        rules: [],
        adjustment_rules: []
      }) as unknown as oncall.OnCall
  )
  return { data: { oncalls, total: res?.total || 0 } }
}
