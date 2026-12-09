import type * as task from "./types/task"
import type { TaskID } from "@/api/ticket/manager/types/manager"
import instance from "@/ticket-kit/common/utils/service"
import { API_SERVICE } from "@/ticket-kit/common/utils/service"

const TASK_API = `${API_SERVICE.TICKET}/task`

export function listTasksApi(data: task.Page) {
  return instance.post<task.TasksResp>({ url: `${TASK_API}/list`, data })
}

export function listTasksByTicketIdApi(data: task.ListByTicketIDReq) {
  return instance.post<task.TasksResp>({ url: `${TASK_API}/list/by_ticket_id`, data })
}

export function retryTaskApi(id: TaskID) {
  return instance.post<void>({ url: `${TASK_API}/retry`, data: { id } })
}

/** 人工跳过失败/阻塞/已取消的自动化任务，流程按 outcome=skipped 继续流转 */
export function skipTaskApi(id: TaskID, reason: string) {
  return instance.post<void>({ url: `${TASK_API}/skip`, data: { id, reason } })
}

export function terminateTaskApi(id: TaskID, reason: string) {
  return instance.post<void>({ url: `${TASK_API}/terminate`, data: { id, reason } })
}

export function listTaskAttemptsApi(taskId: TaskID) {
  return instance.post<task.ListAttemptsResp>({ url: `${TASK_API}/attempt/list`, data: { task_id: taskId } })
}

export function getTaskAttemptLogsApi(attemptId: number, minId = 0, limit = 1000) {
  return instance.post<task.LogsResp>({
    url: `${TASK_API}/attempt/logs`,
    data: { attempt_id: attemptId, min_id: minId, limit }
  })
}

/** 脚本试运行：在执行单元上用测试入参真实执行一次脚本（不关联工单） */
export function dryRunCodebookApi(data: task.DryRunReq) {
  return instance.post<task.DryRunResp>({ url: `${TASK_API}/dry_run`, data })
}

/** 查询试运行状态、输出与增量日志 */
export function getDryRunResultApi(executionId: number, minId = 0) {
  return instance.post<task.DryRunResultResp>({
    url: `${TASK_API}/dry_run/result`,
    data: { execution_id: executionId, min_id: minId }
  })
}
