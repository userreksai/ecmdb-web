/** IAM 部门结构（ticket-kit 兼容层） */
export interface IDepartment {
  id: number
  parent_id: number
  name: string
  sort: number
  leaders: string[]
  main_leader: string
  ctime: number
  utime: number
}

export interface IDepartmentNode extends IDepartment {
  children?: IDepartmentNode[]
}
