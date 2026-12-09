import { describe, expect, it } from "vitest"
import { extractTemplateInputFields, mergeInputFieldOptions } from "./inputFields"

describe("extractTemplateInputFields", () => {
  it.each([
    { name: "无模板", templates: [], want: [] },
    {
      name: "数组规则与嵌套子字段",
      templates: [
        {
          rules: [
            { field: "env", title: "环境" },
            { type: "row", children: [{ field: "app", title: "" }, "文本"] }
          ]
        }
      ],
      want: [
        { field: "env", title: "环境" },
        { field: "app", title: "app" }
      ]
    },
    {
      name: "JSON 字符串规则且多模板同名字段去重",
      templates: [
        { rules: JSON.stringify([{ field: "env", title: "环境" }]) },
        { rules: [{ field: "env", title: "环境2" }] }
      ],
      want: [{ field: "env", title: "环境" }]
    },
    { name: "非法 JSON", templates: [{ rules: "{" }], want: [] }
  ])("$name", ({ templates, want }) => {
    expect(extractTemplateInputFields(templates)).toEqual(want)
  })
})

describe("mergeInputFieldOptions", () => {
  it("脚本声明的入参在前并标注，模板字段去重", () => {
    expect(
      mergeInputFieldOptions(
        [{ name: "env", required: true }, { name: "version", label: "版本" }, { name: "env" }],
        [
          { field: "env", title: "环境" },
          { field: "app", title: "应用" }
        ]
      )
    ).toEqual([
      { field: "env", title: "环境（脚本必填入参）" },
      { field: "version", title: "版本（脚本入参）" },
      { field: "app", title: "应用" }
    ])
  })
})
