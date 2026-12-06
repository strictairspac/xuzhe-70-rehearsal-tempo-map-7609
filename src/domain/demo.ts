import type { Item, ScoreFile } from '../core/types'
import { seedRecords } from './records'

function clone(items: Item[]): Item[] {
  return items.map(item => ({ ...item, values: { ...item.values } }))
}

export function demoBase(): Item[] {
  const base = clone(seedRecords)
  const push = base.find(item => item.id === 'Cue-02')
  if (push) {
    push.values.start = 16
    push.note = '原定第 16 拍推灯，灯控声道打点。'
  }
  base.push({
    id: 'Cue-06',
    name: '转场推灯',
    group: '灯光提示',
    values: { kind: '提示点', start: 44, end: 0, bpmStart: 0, bpmEnd: 0, recorded: 27.83 },
    note: '另一盏同名推灯，原定第 44 拍。',
  })
  return base
}

function edit(base: Item[], id: string, patch: { start?: number; note?: string }): Item[] {
  return base.map(item => item.id === id
    ? { ...item, note: patch.note ?? item.note, values: { ...item.values, start: patch.start ?? item.values.start } }
    : { ...item, values: { ...item.values } })
}

export function demoScoreFiles(): ScoreFile[] {
  const base = demoBase()
  return [
    {
      kind: 'rehearsal-score',
      version: 1,
      source: '灯光排练机',
      exportedAt: '2026-12-06T19:21:00.000Z',
      base,
      records: edit(edit(base, 'Cue-02', { start: 18, note: '灯光改到第 18 拍，这次走台想跟完这盏灯。' }),
        'Cue-06', { start: 46, note: '同名推灯，灯光改了拍位与备注。' }),
    },
    {
      kind: 'rehearsal-score',
      version: 1,
      source: '舞监排练机',
      exportedAt: '2026-12-06T19:24:00.000Z',
      base,
      records: edit(edit(base, 'Cue-02', { start: 20, note: '舞监改到第 20 拍，未定前不要当口令。' }),
        'Cue-06', { start: 42, note: '同名推灯，舞监另改拍位与备注。' }),
    },
  ]
}
