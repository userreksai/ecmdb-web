/**
 * 代码模板接口兼容（ticket-kit）：ECMDB 的代码模板是扁平列表（无项目/工作区概念），
 * 工单页面只需要"选择脚本"与"按 ID 查询"两种能力。
 */
import { listCodebookApi } from "@/api/codebook"
import type { codebook as ForkCodebook } from "@/api/codebook/types/codebook"

let cache: Promise<ForkCodebook[]> | null = null

/** 分页拉取的每页条数 */
const PAGE_SIZE = 200
/** 安全上限：防止后端 total 异常时无限翻页 */
const MAX_PAGES = 100

/** 按 total 分页拉取全部代码模板，避免一次 limit=1000 时超出部分选不到、已绑定脚本显示不出名字 */
async function fetchAllCodebooks(): Promise<ForkCodebook[]> {
  const all: ForkCodebook[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data } = await listCodebookApi({ offset: page * PAGE_SIZE, limit: PAGE_SIZE })
    const items = data?.codebooks || []
    all.push(...items)
    if (items.length < PAGE_SIZE || all.length >= (data?.total ?? 0)) break
  }
  return all
}

/** 获取全部代码模板（会话内缓存，供 ID 与 codebook_uid 换算） */
export function listAllCodebooks(refresh = false): Promise<ForkCodebook[]> {
  if (!cache || refresh) {
    cache = fetchAllCodebooks().catch((err) => {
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
