import { describe, expect, it } from "vitest"
import type { CodebookParam } from "@/api/codebook/types/codebook"
import { buildSampleArgs, createParam, validateParams } from "./params"

const param = (patch: Partial<CodebookParam>): CodebookParam => ({ ...createParam(), ...patch })

describe("validateParams", () => {
  it.each([
    { name: "合法", params: [param({ name: "env" }), param({ name: "_n1" })], want: undefined },
    {
      name: "非法名称",
      params: [param({ name: "1env" })],
      want: "入参名「1env」只能包含字母、数字、下划线且不能以数字开头"
    },
    { name: "空名称", params: [param({ name: " " })], want: "入参名「空」只能包含字母、数字、下划线且不能以数字开头" },
    { name: "重复", params: [param({ name: "a" }), param({ name: " a " })], want: "入参「a」重复" }
  ])("$name", ({ params, want }) => {
    expect(validateParams("入参", params)).toBe(want)
  })
})

describe("buildSampleArgs", () => {
  it("按类型转换默认值，没有默认值时留空", () => {
    expect(
      buildSampleArgs([
        param({ name: "env", default: "test" }),
        param({ name: "replicas", type: "number", default: "3" }),
        param({ name: "force", type: "boolean", default: "true" }),
        param({ name: "extra", type: "json", default: '{"a":1}' }),
        param({ name: "bad", type: "json", default: "{" }),
        param({ name: "todo" }),
        param({ name: "" })
      ])
    ).toEqual({ env: "test", replicas: 3, force: true, extra: { a: 1 }, bad: "{", todo: "" })
  })
})
