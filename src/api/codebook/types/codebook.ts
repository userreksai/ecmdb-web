/** 脚本参数类型 */
export type CodebookParamType = "string" | "number" | "boolean" | "json"

/** 脚本入参 / 出参声明 */
export interface CodebookParam {
  name: string
  label: string
  type: CodebookParamType
  /** 入参是否必填（出参忽略） */
  required: boolean
  /** 入参默认值（出参忽略），试运行时预填 */
  default: string
  description: string
}

/** 脚本的描述、分类标签与参数声明 */
export interface CodebookMeta {
  description?: string
  tags?: string[]
  inputs?: CodebookParam[]
  outputs?: CodebookParam[]
}

export interface createOrUpdateCodebookReq extends CodebookMeta {
  id?: number
  name: string
  owner: string
  language: string
  code: string
  identifier: string
}

export interface codebook extends CodebookMeta {
  id: number
  name: string
  owner: string
  language: string
  code: string
  secret: string
  identifier: string
  version?: number
}

export interface codebooks {
  codebooks: codebook[]
  total: number
}

export interface listCodebookReq {
  /** 跳过条数 */
  offset: number
  /** 查询条数 */
  limit: number
  /** 按名称 / 唯一标识模糊搜索 */
  keyword?: string
  /** 按标签筛选 */
  tag?: string
}
