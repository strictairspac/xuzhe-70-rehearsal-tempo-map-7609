import type { Decision, InputValue, Item, LateChange, MergeOutcome, PendingField, RunCue, ScoreCandidate, ScoreFile } from './types'
import { fields } from '../domain/records'

const extraLabels: Record<string, string> = {
  name: '记录名称',
  group: '记录分组',
  note: '备注',
}

const valueKeys = fields.map(field => field.key)
const fieldOrder = ['name', 'group', 'note', ...valueKeys]
const numericKeys = new Set(fields.filter(field => field.type === 'number').map(field => field.key))

export function fieldLabel(key: string): string {
  return extraLabels[key] ?? fields.find(field => field.key === key)?.label ?? key
}

function same(a: InputValue | undefined, b: InputValue | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  return typeof a === 'number' && typeof b === 'number' ? a === b : String(a) === String(b)
}

function valueOf(item: Item, key: string): InputValue | undefined {
  if (key === 'name') return item.name
  if (key === 'group') return item.group
  if (key === 'note') return item.note
  return item.values[key]
}

function withValue(item: Item, key: string, value: InputValue): Item {
  if (key === 'name') return { ...item, name: String(value) }
  if (key === 'group') return { ...item, group: String(value) }
  if (key === 'note') return { ...item, note: String(value) }
  return { ...item, values: { ...item.values, [key]: value } }
}

function cloneItem(item: Item): Item {
  return { ...item, values: { ...item.values } }
}

function normalizeItem(raw: unknown): Item | undefined {
  if (!raw || typeof raw !== 'object') return
  const source = raw as Record<string, unknown>
  const id = typeof source.id === 'string' ? source.id.trim() : ''
  const name = typeof source.name === 'string' ? source.name : ''
  if (!id || !name) return
  const values: Record<string, InputValue> = source.values && typeof source.values === 'object'
    ? { ...(source.values as Record<string, InputValue>) }
    : {}
  for (const key of valueKeys) {
    if (key in values) continue
    const value = source[key]
    if (typeof value !== 'number' && typeof value !== 'string') continue
    values[key] = numericKeys.has(key) && typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
      ? Number(value) : value
  }
  for (const key of numericKeys) {
    const value = values[key]
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) values[key] = Number(value)
  }
  return {
    id,
    name,
    group: typeof source.group === 'string' ? source.group : '',
    values,
    note: typeof source.note === 'string' ? source.note : '',
  }
}

function normalizeList(raw: unknown): Item[] | undefined {
  if (!Array.isArray(raw)) return
  const items: Item[] = []
  for (const entry of raw) {
    const item = normalizeItem(entry)
    if (item) items.push(item)
  }
  return items
}

export function normalizeScore(raw: unknown, fallbackSource = '离线谱'): { file?: ScoreFile; error?: string } {
  if (Array.isArray(raw)) {
    const records = normalizeList(raw)
    if (!records?.length) return { error: '离线谱没有可用的记录。' }
    return { file: { source: fallbackSource, records } }
  }
  if (!raw || typeof raw !== 'object') return { error: '离线谱不是有效的 JSON 对象。' }
  const data = raw as Record<string, unknown>
  const nested = data.data && typeof data.data === 'object' ? data.data as Record<string, unknown> : {}
  const records = normalizeList(data.records ?? data.items ?? data.score ?? nested.records)
  if (!records) return { error: '离线谱缺少记录列表（records）。' }
  if (!records.length) return { error: '离线谱没有可用的记录。' }
  const base = normalizeList(data.base ?? data.baseline ?? data.baseRecords ?? nested.base)
  const label = String(data.source ?? data.machine ?? data.editor ?? fallbackSource).trim()
  return {
    file: {
      kind: 'rehearsal-score',
      version: 1,
      source: label || fallbackSource,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : undefined,
      base,
      records,
    },
  }
}

export function parseScore(text: string, fallbackSource = '离线谱'): { file?: ScoreFile; error?: string } {
  if (!text.trim()) return { error: '请先粘贴或选择一份离线谱。' }
  try {
    return normalizeScore(JSON.parse(text), fallbackSource)
  } catch {
    return { error: '离线谱不是有效的 JSON。' }
  }
}

function canonicalRecords(records: Item[] | undefined): unknown[] {
  if (!records) return []
  return [...records]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(item => [
      item.id, item.name, item.group, item.note,
      ...fieldOrder.filter(key => key !== 'name' && key !== 'group' && key !== 'note').map(key => item.values[key] ?? null),
    ])
}

export function scoreFingerprint(file: ScoreFile): string {
  const text = JSON.stringify([canonicalRecords(file.base), canonicalRecords(file.records)])
  let hash = 2166136261
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return 'fp-' + (hash >>> 0).toString(36)
}

type Side = { source: string; loadedAt?: string; records: Map<string, Item>; base: Map<string, Item> }

function toSides(files: ScoreFile[]): Side[] {
  return files.map((file, index) => ({
    source: file.source?.trim() || '离线谱' + (index + 1),
    loadedAt: file.loadedAt,
    records: new Map(file.records.map(item => [item.id, item])),
    base: new Map((file.base ?? []).map(item => [item.id, item])),
  }))
}

function compareCandidates(a: ScoreCandidate, b: ScoreCandidate): number {
  if (typeof a.value === 'number' && typeof b.value === 'number') {
    if (a.value !== b.value) return a.value - b.value
  } else {
    const order = String(a.value).localeCompare(String(b.value), 'zh-CN')
    if (order) return order
  }
  return a.source.localeCompare(b.source, 'zh-CN')
}

function sortCandidates(candidates: ScoreCandidate[]): ScoreCandidate[] {
  return [...candidates].sort(compareCandidates)
}

function baseValue(itemId: string, field: string, sides: Side[], ancestor: Map<string, Item>): InputValue | undefined {
  const provided: InputValue[] = []
  for (const side of sides) {
    const record = side.base.get(itemId)
    const value = record ? valueOf(record, field) : undefined
    if (value !== undefined) provided.push(value)
  }
  if (provided.length && provided.every(value => same(value, provided[0]))) return provided[0]
  const inherited = ancestor.get(itemId)
  return inherited ? valueOf(inherited, field) : undefined
}

function mergeField(itemId: string, field: string, sides: Side[], ancestor: Map<string, Item>, decisions: Decision[]) {
  const base = baseValue(itemId, field, sides, ancestor)
  const decided = decisions.find(entry => entry.itemId === itemId && entry.field === field &&
    entry.action === 'follow' && entry.scope === 'final')

  const groups: { value: InputValue; sources: string[] }[] = []
  for (const side of sides) {
    const record = side.records.get(itemId)
    if (!record) continue
    const value = valueOf(record, field)
    if (value === undefined) continue
    const group = groups.find(entry => same(entry.value, value))
    if (group) {
      if (!group.sources.includes(side.source)) group.sources.push(side.source)
    } else {
      groups.push({ value, sources: [side.source] })
    }
  }
  const candidates: ScoreCandidate[] = groups.map(group => ({
    source: [...group.sources].sort((a, b) => a.localeCompare(b, 'zh-CN')).join('、'),
    value: group.value,
  }))

  if (decided) {
    const late = candidates.filter(candidate => {
      if (same(candidate.value, decided.value)) return false
      const names = candidate.source.split('、')
      return names.some(name => {
        const side = sides.find(entry => entry.source === name)
        if (!side?.loadedAt || !(side.loadedAt > decided.at)) return false
        const record = side.records.get(itemId)
        const ownBase = side.base.get(itemId)
        const value = record ? valueOf(record, field) : undefined
        const before = ownBase ? valueOf(ownBase, field) : undefined
        return value !== undefined && !same(value, before)
      })
    })
    const ignored = late.length
      ? { itemId, itemName: '', field, label: fieldLabel(field), locked: decided.value ?? '', candidates: sortCandidates(late) }
      : undefined
    return { value: decided.value ?? base ?? '', pending: undefined as PendingField | undefined, ignored }
  }

  if (!candidates.length) return { value: base ?? '', pending: undefined as PendingField | undefined }
  if (candidates.length === 1) return { value: candidates[0].value, pending: undefined as PendingField | undefined }

  const changed = base === undefined ? candidates : candidates.filter(candidate => !same(candidate.value, base))
  if (!changed.length) return { value: base as InputValue, pending: undefined as PendingField | undefined }
  if (changed.length === 1) return { value: changed[0].value, pending: undefined as PendingField | undefined }

  return {
    value: base ?? changed[0].value,
    pending: {
      itemId,
      itemName: '',
      field,
      label: fieldLabel(field),
      base,
      candidates: sortCandidates(changed),
    } as PendingField,
  }
}

export function mergeScores(files: ScoreFile[], decisions: Decision[] = [], ancestorItems: Item[] = []): MergeOutcome {
  const sides = toSides(files)
  const ancestor = new Map(ancestorItems.map(item => [item.id, item]))
  const ids = new Set<string>()
  for (const side of sides) {
    for (const id of side.records.keys()) ids.add(id)
    for (const id of side.base.keys()) ids.add(id)
  }
  for (const id of ancestor.keys()) ids.add(id)

  const items: Item[] = []
  const pending: PendingField[] = []
  const ignored: LateChange[] = []
  for (const id of ids) {
    const active = sides.filter(side => side.records.has(id))
    if (!active.length) {
      const untouched = ancestor.get(id)
      if (untouched) items.push(cloneItem(untouched))
      continue
    }
    const template = active[0].records.get(id)
    if (!template) continue
    let merged = cloneItem(template)
    const keys = new Set<string>(fieldOrder)
    for (const side of sides) {
      const record = side.records.get(id)
      if (record) for (const key of Object.keys(record.values)) keys.add(key)
      const baseRecord = side.base.get(id)
      if (baseRecord) for (const key of Object.keys(baseRecord.values)) keys.add(key)
    }
    const inherited = ancestor.get(id)
    if (inherited) for (const key of Object.keys(inherited.values)) keys.add(key)
    for (const field of keys) {
      const outcome = mergeField(id, field, sides, ancestor, decisions)
      merged = withValue(merged, field, outcome.value)
      if (outcome.pending) {
        outcome.pending.itemName = merged.name
        pending.push(outcome.pending)
      }
      if (outcome.ignored) {
        outcome.ignored.itemName = merged.name
        ignored.push(outcome.ignored)
      }
    }
    items.push(merged)
  }

  pending.sort((a, b) => {
    const name = a.itemName.localeCompare(b.itemName, 'zh-CN') || a.itemId.localeCompare(b.itemId, 'zh-CN')
    if (name) return name
    return fieldOrder.indexOf(a.field) - fieldOrder.indexOf(b.field)
  })
  ignored.sort((a, b) => a.itemId.localeCompare(b.itemId, 'zh-CN') || fieldOrder.indexOf(a.field) - fieldOrder.indexOf(b.field))
  items.sort((a, b) => {
    const beatA = Number(a.values.start)
    const beatB = Number(b.values.start)
    if (Number.isFinite(beatA) && Number.isFinite(beatB) && beatA !== beatB) return beatA - beatB
    return a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id, 'zh-CN')
  })
  return { items, pending, ignored }
}

export function runCues(items: Item[], pending: PendingField[], decisions: Decision[]): RunCue[] {
  return items
    .filter(item => item.values.kind === '提示点')
    .sort((a, b) => Number(a.values.start) - Number(b.values.start) || a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id, 'zh-CN'))
    .map(item => {
      const skipped = decisions.find(entry => entry.itemId === item.id && entry.field === '*' &&
        entry.action === 'skip')
      const followed = decisions.find(entry => entry.itemId === item.id && entry.field === 'start' &&
        entry.action === 'follow' && entry.scope === 'run')
      const beatPending = pending.find(entry => entry.itemId === item.id && entry.field === 'start')
      if (skipped) {
        return { id: item.id, name: item.name, beat: Number(item.values.start), status: 'skip', detail: '本次跳过这盏灯' }
      }
      if (followed) {
        const suffix = followed.source ? '（' + followed.source + '）' : ''
        return { id: item.id, name: item.name, beat: Number(followed.value ?? item.values.start), status: 'follow',
          detail: '本次跟第 ' + followed.value + ' 拍' + suffix }
      }
      if (beatPending) {
        return { id: item.id, name: item.name, beat: Number(item.values.start), status: 'pending', provisional: true,
          detail: '拍位待定 · 本次不执行，勿当口令' }
      }
      return { id: item.id, name: item.name, beat: Number(item.values.start), status: 'follow',
        detail: '跟第 ' + item.values.start + ' 拍' }
    })
}
