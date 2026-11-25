/**
 * 执行单元接口兼容（ticket-kit）：上游调用 etask，这里改为调用 ECMDB 执行单元接口。
 * ECMDB 执行单元以 codebook_uid 关联代码模板，eflow 以数字 codebook_id 引用，这里负责换算。
 */
import { listRunnerByCodebookUidApi, listRunnerByIdsApi as listForkRunnerByIdsApi } from "@/api/runner"
import type { runner as ForkRunner } from "@/api/runner/types/runner"
import { ProgramKind } from "../program"
import { listAllCodebooks } from "../codebook"
import type * as runner from "./types/runner"

const toRunner = (r: ForkRunner, codebookId: number): runner.runner => ({
  id: r.id,
  name: r.name,
  codebook_id: codebookId,
  program_kind: ProgramKind.INLINE,
  codebook_name: r.codebook_name,
  codebook_secret: r.codebook_secret,
  kind: r.kind as unknown as runner.Kind,
  target: r.target,
  handler: r.handler,
  desc: r.desc,
  tags: r.tags || [],
  variables: (r.variables || []) as runner.variables[]
})

/** 按代码模板 ID 获取执行单元列表 */
export async function listRunnerByCodebookIdApi(codebookId: number): Promise<{ data: runner.runners }> {
  const cb = (await listAllCodebooks()).find((c) => c.id === codebookId)
  if (!cb) return { data: { runners: [], total: 0 } }
  const { data } = await listRunnerByCodebookUidApi({ codebook_uid: cb.identifier, offset: 0, limit: 1000 })
  const runners = (data?.runners || []).map((r) => toRunner(r, codebookId))
  return { data: { runners, total: runners.length } }
}

/** 按 ID 批量获取执行单元 */
export async function listRunnerByIdsApi(ids: number[]): Promise<{ data: runner.runners }> {
  if (ids.length === 0) return { data: { runners: [], total: 0 } }
  const [{ data }, codebooks] = await Promise.all([listForkRunnerByIdsApi(ids), listAllCodebooks()])
  const idByUid = new Map(codebooks.map((c) => [c.identifier, c.id]))
  const runners = (data?.runners || []).map((r) => toRunner(r, idByUid.get(r.codebook_uid) || 0))
  return { data: { runners, total: runners.length } }
}
