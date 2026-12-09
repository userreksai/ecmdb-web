/** 可传给脚本的模板表单字段 */
export interface InputFieldOption {
  field: string
  title: string
}

interface RuleLike {
  field?: unknown
  title?: unknown
  children?: unknown
}

const parseRules = (rules: unknown): unknown[] => {
  if (typeof rules === "string") {
    try {
      return parseRules(JSON.parse(rules))
    } catch {
      return []
    }
  }
  return Array.isArray(rules) ? rules : []
}

/**
 * 从流程绑定的模板表单规则（form-create）中提取字段，含布局组件里嵌套的子字段；
 * 多个模板同名字段只保留一个，保持首次出现的顺序
 */
export function extractTemplateInputFields(templates: { rules?: unknown }[]): InputFieldOption[] {
  const result: InputFieldOption[] = []
  const seen = new Set<string>()
  const walk = (rules: unknown[]) => {
    for (const raw of rules) {
      if (!raw || typeof raw !== "object") continue
      const rule = raw as RuleLike
      if (typeof rule.field === "string" && rule.field && !seen.has(rule.field)) {
        seen.add(rule.field)
        result.push({
          field: rule.field,
          title: typeof rule.title === "string" && rule.title ? rule.title : rule.field
        })
      }
      if (Array.isArray(rule.children)) walk(rule.children)
    }
  }
  templates.forEach((t) => walk(parseRules(t.rules)))
  return result
}

/** 脚本声明的入参（脚本库“参数与说明”中维护） */
export interface DeclaredInput {
  name: string
  label?: string
  required?: boolean
}

/**
 * 合并候选字段：脚本声明的入参排在前面并标注（必填会注明），其余为模板表单字段；同名只保留一个
 */
export function mergeInputFieldOptions(
  declared: DeclaredInput[],
  templateFields: InputFieldOption[]
): InputFieldOption[] {
  const result: InputFieldOption[] = []
  const seen = new Set<string>()
  const titleOf = new Map(templateFields.map((f) => [f.field, f.title]))
  for (const input of declared) {
    if (!input.name || seen.has(input.name)) continue
    seen.add(input.name)
    const base = input.label || titleOf.get(input.name) || input.name
    result.push({ field: input.name, title: `${base}（脚本${input.required ? "必填" : ""}入参）` })
  }
  for (const f of templateFields) {
    if (seen.has(f.field)) continue
    seen.add(f.field)
    result.push(f)
  }
  return result
}
