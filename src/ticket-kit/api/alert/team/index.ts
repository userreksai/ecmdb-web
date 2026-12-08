/**
 * 团队接口兼容（ticket-kit）：本部署不接入 ealert，"按团队分配审批人"与群聊节点不可用，
 * 返回空数据让界面正常渲染（后端在解析该规则时同样跳过并降级）。
 */
import type * as team from "./types"

export async function listTeamsApi(_data?: unknown): Promise<{ data: { teams: team.Team[]; total: number } }> {
  return { data: { teams: [], total: 0 } }
}

export async function getTeamDetailApi(id: number): Promise<{ data: team.Team }> {
  return { data: { id, name: String(id) } as unknown as team.Team }
}
