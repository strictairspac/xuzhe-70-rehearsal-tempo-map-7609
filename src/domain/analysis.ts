import type { Item, Parameters, Result } from '../core/types'

type Span = { item: Item; start: number; end: number; first: number; last: number }

function seconds(span: Span, end: number, speed: number): number {
  const beats = end - span.start
  const slope = (span.last - span.first) / (span.end - span.start)
  if (Math.abs(slope) < 1e-9) return 60 * beats / (span.first * speed)
  return 60 * Math.log1p(slope * beats / span.first) / (slope * speed)
}

const decimal = (n: number) => Number(n.toFixed(3))
const near = (a: number, b: number) => Math.abs(a - b) < 1e-8

export function evaluate(items: Item[], parameters: Parameters): Result {
  const speed = Number(parameters.scale) / 100
  const origin = Number(parameters.origin)
  const limit = Number(parameters.tolerance)
  const ready = Number.isFinite(speed) && speed > 0 && Number.isFinite(origin) && origin >= 0 &&
    Number.isFinite(limit) && limit >= 0
  const points = items.filter(item => item.values.kind === '提示点')
    .sort((a, b) => Number(a.values.start) - Number(b.values.start))
  const spans = items.filter(item => item.values.kind === '速度段').map(item => ({
    item,start:Number(item.values.start),end:Number(item.values.end),first:Number(item.values.bpmStart),last:Number(item.values.bpmEnd),
  })).sort((a,b) => a.start-b.start)
  const validSpans: Span[] = []
  const findings: Result['findings'] = []
  let lastBeat = 0
  let invalidSpans = 0
  let brokenFrom = Infinity
  for (const span of ready ? spans : []) {
    if (![span.start, span.end, span.first, span.last].every(Number.isFinite) || span.start < 0 || span.end <= span.start ||
      span.first <= 0 || span.last <= 0 || !near(span.start, lastBeat)) {
      invalidSpans++
      if (span.start < lastBeat) brokenFrom = Math.min(brokenFrom, Math.max(0, span.start))
      findings.push({id:span.item.id,title:span.item.name,detail:`速度段应从第 ${lastBeat} 拍续接，并使用正速度与递增拍位。`,value:'段落待核',tone:'warn'})
      continue
    }
    validSpans.push(span)
    lastBeat = span.end
  }
  const verifiedBeat = Math.min(lastBeat, brokenFrom)
  const marks: Result['plot']['marks'] = []
  let off = 0
  let blocked = 0
  let maximum = 0
  for (const cue of ready ? points : []) {
    const beat = Number(cue.values.start)
    const time = Number(cue.values.recorded)
    if (!validSpans.length || !Number.isFinite(beat) || beat < 0 || beat > verifiedBeat || !Number.isFinite(time) || time < 0) {
      blocked++
      findings.push({id:cue.id,title:cue.name,detail:'提示须落在从第 0 拍连续且无重叠的乐段内，并填写有效录音时间。',value:'缺少有效时间',tone:'warn'})
      continue
    }
    const expected = validSpans.reduce((elapsed, span) => beat > span.start ? elapsed + seconds(span, Math.min(span.end, beat), speed) : elapsed, origin)
    const offset = 1000 * (time - expected)
    const warn = Math.abs(offset) > limit
    if (warn) off++
    maximum = Math.max(maximum, Math.abs(offset))
    findings.push({id:cue.id,title:cue.name,
      detail:`第 ${beat} 拍 · 录音 ${decimal(time)} s · 建议 ${decimal(expected)} s${warn ? (offset > 0 ? ' · 标记偏晚' : ' · 标记偏早') : ''}`,
      value:`${offset >= 0 ? '+' : '−'}${Math.abs(Math.round(offset))} ms`,tone:warn?'warn':'good'})
    marks.push({label:cue.name,value:Math.round(Math.abs(offset)),limit,group:cue.group})
  }
  const duration = validSpans.reduce((elapsed, span) => verifiedBeat > span.start
    ? elapsed + seconds(span, Math.min(span.end, verifiedBeat), speed) : elapsed, 0)
  return {
    headline:!items.length?'待登记速度和拍点':!ready?'待核对录音倍率':!points.length?'待登记录音提示':blocked || invalidSpans ? '请补全速度或提示记录' :
      off ? `${off} 个提示点需重对` : '本轮提示点均对齐',
    summary:ready ? `覆盖第 0–${verifiedBeat} 拍 · 播放倍率 ${decimal(speed*100)}% · 偏差上限 ${limit} ms。` : '核对播放倍率、录音零点和提示允差。',
    metrics:[
      {label:'演奏时长',value:ready && validSpans.length ? `${decimal(duration)} 秒`:'—',detail:'从第 0 拍累计到可复核区段末尾'},
      {label:'准时提示',value:`${ready ? points.length-off-blocked : 0} / ${points.length}`,detail:'落在允差内且可换算的提示点'},
      {label:'最大偏差',value:marks.length ? `${Math.round(maximum)} ms`:'—',detail:'录音标记减理论时间后的最大绝对值'},
    ],
    findings,
    plot:{title:'各提示点距目标时间的绝对偏差',unit:'ms',variant:'bars',marks},
  }
}
