import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v1'

function valid(item: unknown): item is State {
  if (!item || typeof item !== 'object') return false
  const data = item as State
  return Array.isArray(data.items) && Array.isArray(data.runs) && Array.isArray(data.handoffs) &&
    ['operator', 'reviewer', 'reader'].includes(data.role)
}

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!valid(data)) return
    return {
      ...data,
      scores: Array.isArray(data.scores) ? data.scores : [],
      decisions: Array.isArray(data.decisions) ? data.decisions : [],
      pending: Array.isArray(data.pending) ? data.pending : [],
      baseline: Array.isArray(data.baseline) ? data.baseline : [],
      ignored: Array.isArray(data.ignored) ? data.ignored : [],
    }
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
