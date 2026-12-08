import instance from "@/ticket-kit/common/utils/service"
import { API_SERVICE } from "@/ticket-kit/common/utils/service"

/** 引用了执行单元/脚本的流程自动化节点 */
export interface AutomationReference {
  workflow_id: number
  workflow_name: string
  node_id: string
  node_name: string
}

/** 引用了执行单元的自动派发路由规则 */
export interface DispatchReference {
  id: number
  template_id: number
  automation_node_id: string
  runner_id: number
  field: string
  value: string
}

/** 查询引用执行单元或脚本的流程节点（工单服务） */
export function listAutomationReferencesApi(data: { runner_id?: number; codebook_id?: number }) {
  return instance.post<AutomationReference[]>({
    url: `${API_SERVICE.TICKET}/workflow/automation/references`,
    data
  })
}

/** 查询引用执行单元的自动派发路由规则（工单服务） */
export function listDispatchByRunnerApi(runnerId: number) {
  return instance.post<DispatchReference[]>({
    url: `${API_SERVICE.TICKET}/dispatch/list/by_runner`,
    data: { runner_id: runnerId }
  })
}

/** 最多列出的引用条数，避免确认框过长 */
const MAX_LISTED = 8

/**
 * 删除执行单元/脚本前的引用检查（与数据库外键 RESTRICT 语义一致：被引用时禁止删除）。
 * 返回可读的引用描述列表，为空表示可以删除。查询失败时抛错，由调用方阻止删除，避免误删仍在使用的资源。
 */
export async function collectAutomationReferences(target: { runnerId?: number; codebookId?: number }) {
  const lines: string[] = []
  const { data: nodes } = await listAutomationReferencesApi({
    runner_id: target.runnerId,
    codebook_id: target.codebookId
  })
  for (const ref of nodes || []) {
    lines.push(`流程「${ref.workflow_name || ref.workflow_id}」的节点「${ref.node_name || ref.node_id}」`)
  }
  if (target.runnerId) {
    const { data: rules } = await listDispatchByRunnerApi(target.runnerId)
    for (const rule of rules || []) {
      lines.push(`自动派发规则 #${rule.id}（${rule.field} = ${rule.value}）`)
    }
  }
  if (lines.length > MAX_LISTED) {
    return [...lines.slice(0, MAX_LISTED), `…… 等共 ${lines.length} 处`]
  }
  return lines
}
