import type { CodebookParam } from "@/api/codebook/types/codebook"

/** 参数名需能作为脚本入参键与网关表达式标识符使用（与后端校验一致） */
export const PARAM_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/

export const PARAM_TYPE_OPTIONS = [
  { label: "字符串", value: "string" },
  { label: "数字", value: "number" },
  { label: "布尔", value: "boolean" },
  { label: "JSON", value: "json" }
] as const

export const createParam = (): CodebookParam => ({
  name: "",
  label: "",
  type: "string",
  required: false,
  default: "",
  description: ""
})

/** 前端预校验参数声明，返回第一条错误信息（后端会再次校验） */
export function validateParams(kind: string, params: CodebookParam[]): string | undefined {
  const seen = new Set<string>()
  for (const p of params) {
    const name = p.name.trim()
    if (!PARAM_NAME_PATTERN.test(name)) return `${kind}名「${name || "空"}」只能包含字母、数字、下划线且不能以数字开头`
    if (seen.has(name)) return `${kind}「${name}」重复`
    seen.add(name)
  }
  return undefined
}

/** 按声明的类型转换默认值；无法转换时保留原字符串，由脚本自行处理 */
function convertDefault(param: CodebookParam): unknown {
  const raw = param.default
  switch (param.type) {
    case "number": {
      const num = Number(raw)
      return raw.trim() !== "" && Number.isFinite(num) ? num : raw
    }
    case "boolean":
      return raw === "true" ? true : raw === "false" ? false : raw
    case "json":
      try {
        return JSON.parse(raw)
      } catch {
        return raw
      }
    default:
      return raw
  }
}

/** 根据入参声明生成试运行的示例入参：有默认值用默认值，否则留空字符串提示填写 */
export function buildSampleArgs(inputs: CodebookParam[] = []): Record<string, unknown> {
  const args: Record<string, unknown> = {}
  for (const p of inputs) {
    if (!p.name) continue
    args[p.name] = p.default !== "" ? convertDefault(p) : ""
  }
  return args
}
