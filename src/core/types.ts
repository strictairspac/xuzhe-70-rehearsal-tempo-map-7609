export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
export type Handoff = { runId: string; at: string; note: string }

export type ScoreFile = { kind?: 'rehearsal-score'; version?: 1; source: string; exportedAt?: string; loadedAt?: string; base?: Item[]; records: Item[] }
export type ScoreCandidate = { source: string; value: InputValue }
export type PendingField = { itemId: string; itemName: string; field: string; label: string; base?: InputValue; candidates: ScoreCandidate[] }
export type DecisionScope = 'run' | 'final'
export type Decision = {
  itemId: string
  itemName: string
  field: string
  action: 'follow' | 'skip'
  scope: DecisionScope
  value?: string | number
  source?: string
  at: string
}
export type MergeOutcome = { items: Item[]; pending: PendingField[]; ignored: LateChange[] }
export type LateChange = { itemId: string; itemName: string; field: string; label: string; locked: string | number; candidates: ScoreCandidate[] }
export type RunCue = { id: string; name: string; beat: number; status: 'follow' | 'skip' | 'pending'; provisional?: boolean; detail: string }

export type State = {
  items: Item[]
  runs: Snapshot[]
  handoffs: Handoff[]
  role: Role
  scores: ScoreFile[]
  decisions: Decision[]
  pending: PendingField[]
  baseline: Item[]
  ignored: LateChange[]
}
