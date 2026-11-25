/** 任务管理实时事件结构（ticket-kit），与 ecmdb-task internal/sse 的事件 JSON 一致 */
export interface TaskStatusEvent {
  task_id: number
  status: "ACTIVE" | "PREEMPTED" | "INACTIVE" | "COMPLETED"
  next_time: number
  version: number
}

/** 任务日志实时推送事件结构定义 */
export interface TaskLogEvent {
  id: number
  task_id: number
  execution_id: number
  content: string
  c_time: number
}

/** 任务执行进度及状态变更事件结构定义 */
export interface TaskExecutionEvent {
  id: number
  task_id: number
  task_name: string
  start_time: number
  end_time: number
  status: string
  running_progress: number
  executor_node_id: string
  task_result: string
  c_time: number
}
