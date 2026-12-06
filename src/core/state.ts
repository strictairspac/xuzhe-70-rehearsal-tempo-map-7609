import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { mergeScores, runCues, scoreFingerprint } from './merge'
import type { Decision, InputValue, Item, Parameters, Role, ScoreFile, Snapshot, State } from './types'

function initialState(): State {
  return {
    items: structuredClone(seedRecords),
    runs: [],
    handoffs: [],
    role: 'operator',
    scores: [],
    decisions: [],
    pending: [],
    baseline: [],
    ignored: [],
  }
}

function remeasure(state: State): State {
  if (!state.scores.length) return state
  const outcome = mergeScores(state.scores, state.decisions, state.baseline.length ? state.baseline : state.items)
  return { ...state, items: outcome.items, pending: outcome.pending, ignored: outcome.ignored }
}

function sameDecision(a: Decision, b: Decision): boolean {
  return a.itemId === b.itemId && a.field === b.field && a.scope === b.scope && a.action === b.action
}

export function createWorkspace() {
  let current: State = readState() ?? initialState()
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      if (current.scores.length) return '已载入离线谱，合并后的记录请在待定项里定拍，或先移出全部离线谱再直接编辑。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      const baseline = current.baseline.length ? current.baseline : current.items
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }], baseline })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing), baseline })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      if (current.scores.length) return '已载入离线谱，请移出全部离线谱后再删除记录，避免合并时又出现。'
      const baseline = current.baseline.length ? current.baseline : current.items
      return commit({ ...current, items: current.items.filter(item => item.id !== id), baseline })
    },
    loadScore(file: ScoreFile) {
      if (current.role === 'reader') return '访客仅可查看谱面，请切换到录入员或复核员载入离线谱。'
      if (!file.records.length) return '离线谱没有可用的记录。'
      const fingerprint = scoreFingerprint(file)
      const existing = current.scores.findIndex(score => scoreFingerprint(score) === fingerprint)
      let scores: ScoreFile[]
      const loadedAt = new Date().toISOString()
      if (existing >= 0) {
        scores = current.scores.map((score, index) => index === existing ? { ...score, source: file.source?.trim() || score.source, loadedAt } : score)
      } else {
        const requested = file.source?.trim() || '离线谱' + (current.scores.length + 1)
        let label = requested
        let suffix = 2
        while (current.scores.some(score => score.source === label)) label = requested + '·' + suffix++
        scores = [...current.scores, { ...file, source: label, loadedAt }]
      }
      const baseline = current.baseline.length ? current.baseline : (file.base?.length ? file.base : current.items)
      return commit(remeasure({ ...current, scores, baseline }))
    },
    removeScore(index: number) {
      if (current.role === 'reader') return '访客仅可查看谱面。'
      const scores = current.scores.filter((_, position) => position !== index)
      if (!scores.length) {
        return commit({ ...current, scores, decisions: [], pending: [], baseline: [], items: structuredClone(seedRecords), ignored: [] })
      }
      return commit(remeasure({ ...current, scores }))
    },
    swapScores() {
      if (current.role === 'reader') return '访客仅可查看谱面。'
      if (current.scores.length < 2) return '至少载入两份离线谱才能交换到达顺序。'
      return commit(remeasure({ ...current, scores: [...current.scores].reverse() }))
    },
    resetScores() {
      if (current.role !== 'operator') return '请切换到录入员清空离线谱。'
      return commit({ ...current, scores: [], decisions: [], pending: [], baseline: [], items: structuredClone(seedRecords), ignored: [] })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
    decide(entry: { itemId: string; itemName: string; field: string; label: string; action: 'follow' | 'skip'; scope: 'run' | 'final'; value?: InputValue; source?: string }) {
      if (current.role === 'reader') return '访客仅可查看本遍跟拍清单。'
      if (entry.action === 'follow' && entry.value === undefined) return '请选择要跟的拍位。'
      const decision: Decision = {
        itemId: entry.itemId, itemName: entry.itemName, field: entry.field, action: entry.action,
        scope: entry.scope, value: entry.value, source: entry.source,
        at: new Date().toISOString(),
      }
      const others = current.decisions.filter(existing => !sameDecision(existing, decision))
      const next: State = { ...current, decisions: [...others, decision] }
      return commit(entry.scope === 'final' ? remeasure(next) : next)
    },
    clearDecision(itemId: string, field: string, scope: Decision['scope']) {
      if (current.role === 'reader') return '访客仅可查看本遍跟拍清单。'
      const decisions = current.decisions.filter(existing => !(existing.itemId === itemId && existing.field === field && existing.scope === scope))
      const next: State = { ...current, decisions }
      return commit(scope === 'final' ? remeasure(next) : next)
    },
    finalize() {
      if (current.role !== 'operator') return '请切换到录入员定拍。'
      if (!current.scores.length) return '请先载入并合并两份离线谱。'
      const outcome = mergeScores(current.scores, current.decisions, current.baseline.length ? current.baseline : current.items)
      if (outcome.pending.length) return '仍有 ' + outcome.pending.length + ' 处拍位或备注待定，定拍前需逐项处理。'
      const at = new Date().toISOString()
      const pins: Decision[] = []
      for (const item of outcome.items) {
        for (const field of ['name', 'group', 'note', ...fields.map(entry => entry.key)]) {
          const value: InputValue = field === 'name' ? item.name : field === 'group' ? item.group
            : field === 'note' ? item.note : item.values[field] ?? ''
          pins.push({
            itemId: item.id, itemName: item.name, field, action: 'follow', scope: 'final',
            value, source: '定拍', at,
          })
        }
      }
      const kept = current.decisions.filter(existing => existing.scope === 'run' && existing.action === 'skip' &&
        !pins.some(pin => sameDecision(pin, existing)))
      return commit({ ...current, decisions: [...kept, ...pins], items: outcome.items, pending: [], ignored: [], baseline: outcome.items })
    },
  }
}

export const workspace = createWorkspace()
export { runCues }
