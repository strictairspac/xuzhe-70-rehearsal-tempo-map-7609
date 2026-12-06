import type { Item } from './types'
import { fields } from '../domain/records'
import { parseScore } from './merge'

export function exportScore(items: Item[], source = '排练机') {
  const payload = {
    kind: 'rehearsal-score',
    version: 1,
    source,
    exportedAt: new Date().toISOString(),
    base: items,
    records: items,
  }
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: source.replace(/\s+/g, '-') + '-离线谱.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function readScoreFile(file: File): Promise<{ text?: string; error?: string }> {
  return new Promise(resolve => {
    const reader = new FileReader()
    reader.onerror = () => resolve({ error: '无法读取所选文件。' })
    reader.onload = () => resolve({ text: String(reader.result ?? '') })
    reader.readAsText(file)
  })
}

export { fields, parseScore }
