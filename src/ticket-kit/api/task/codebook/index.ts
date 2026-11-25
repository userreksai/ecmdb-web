/**
 * 代码模板接口兼容（ticket-kit）：ECMDB 的代码模板是扁平列表（无项目/工作区概念），
 * 工单页面只需要"选择脚本"与"按 ID 查询"两种能力。
 */
import { listCodebookApi } from "@/api/codebook"
import type { codebook as ForkCodebook } from "@/api/codebook/types/codebook"

let cache: Promise<ForkCodebook[]> | null = null

/** 获取全部代码模板（会话内缓存，供 ID 与 codebook_uid 换算） */
export function listAllCodebooks(refresh = false): Promise<ForkCodebook[]> {
  if (!cache || refresh) {
    cache = listCodebookApi({ offset: 0, limit: 1000 })
      .then(({ data }) => data?.codebooks || [])
      .catch((err) => {
        cache = null
        throw err
      })
  }
  return cache
}

/** 按 ID 获取代码模板 */
export async function detailCodebookApi(id: number): Promise<{ data: ForkCodebook | undefined }> {
  return { data: (await listAllCodebooks()).find((c) => c.id === id) }
}
