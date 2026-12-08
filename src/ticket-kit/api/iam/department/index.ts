/**
 * IAM 部门接口兼容（ticket-kit）：改为调用 ECMDB 部门树接口并转换结构（pid → parent_id）。
 */
import { listDepartmentTreeApi as listForkDepartmentTreeApi } from "@/api/department"
import type { department } from "@/api/department/types/department"
import type * as dept from "./type"

const toNode = (d: department): dept.IDepartmentNode => ({
  id: d.id,
  parent_id: d.pid,
  name: d.name,
  sort: d.sort,
  leaders: d.leaders || [],
  main_leader: d.main_leader || "",
  ctime: 0,
  utime: 0,
  children: (d.children || []).map(toNode)
})

/** 获取部门树 */
export async function listDepartmentTreeApi(): Promise<{ data: dept.IDepartmentNode[] }> {
  const { data } = await listForkDepartmentTreeApi()
  return { data: ((data as unknown as department[]) || []).map(toNode) }
}
