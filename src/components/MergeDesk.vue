<script setup lang="ts">
import { computed, ref } from 'vue'
import { demoBase, demoScoreFiles } from '../domain/demo'
import { parseScore, runCues } from '../core/merge'
import type { ScoreFile } from '../core/types'
import { exportScore, readScoreFile } from '../core/score-io'
import { useWorkspace, workspace } from '../store'
import RunCueList from './RunCueList.vue'
import PendingItem from './PendingItem.vue'
import MergedPreview from './MergedPreview.vue'

const app = useWorkspace()
const draft = ref('')
const sourceName = ref('')
const error = ref('')
const notice = ref('')

const canMerge = computed(() => app.state.role !== 'reader')
const canFinalize = computed(() => app.state.role === 'operator')
const pending = computed(() => app.state.pending)
const ignored = computed(() => app.state.ignored)
const cues = computed(() => runCues(app.state.items, app.state.pending, app.state.decisions))
const finalized = computed(() => app.state.decisions.some(decision => decision.scope === 'final' && decision.source === '定拍'))
const decided = computed(() => app.state.decisions.filter(decision => decision.scope === 'final').length)

function absorb(result: { file?: ScoreFile; error?: string }) {
  if (result.error) { error.value = result.error; return false }
  if (!result.file) return false
  const message = workspace.loadScore(result.file)
  error.value = message
  return !message
}
function submitText() {
  notice.value = ''
  absorb(parseScore(draft.value, sourceName.value.trim() || '离线谱'))
  if (!error.value) { notice.value = '已载入离线谱，待定项已重新汇总。'; draft.value = ''; sourceName.value = '' }
}
async function submitFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const read = await readScoreFile(file)
  if (read.error) { error.value = read.error; return }
  notice.value = ''
  absorb(parseScore(read.text ?? '', file.name.replace(/\.json$/i, '')))
  if (!error.value) notice.value = '已载入 ' + file.name + '，待定项已重新汇总。'
  input.value = ''
}
function loadDemo() {
  error.value = ''
  for (const file of demoScoreFiles()) {
    const message = workspace.loadScore(file)
    if (message) { error.value = message; return }
  }
  notice.value = '已载入两台排练机的演示谱：灯光 18 拍、舞监 20 拍，原定 16 拍。'
}
function loadStale() {
  error.value = ''
  const message = workspace.loadScore({
    kind: 'rehearsal-score', version: 1, source: '改前旧谱',
    exportedAt: '2026-12-06T18:40:00.000Z', base: demoBase(), records: demoBase(),
  })
  if (message) { error.value = message; return }
  notice.value = finalized.value
    ? '已收到改前旧谱并重试合并，已定的拍位保持不变。'
    : '已收到改前旧谱并重试合并；还没定拍，暂未写回任何拍位。'
}
function reset() {
  error.value = workspace.resetScores()
  notice.value = error.value ? '' : '已清空离线谱与本次跟拍选择，回到原始谱面。'
}
function swap() {
  error.value = workspace.swapScores()
  if (!error.value) notice.value = '已交换两份谱的到达顺序，待定项前后一致。'
}
function remove(index: number) {
  error.value = workspace.removeScore(index)
  if (!error.value) notice.value = '已移出这份离线谱，待定项已重新汇总。'
}
function finalize() {
  error.value = workspace.finalize()
  notice.value = error.value ? '' : '已定拍并锁住拍位，之后收到旧谱重试合并也不覆盖。'
}
function exportLocal() {
  exportScore(app.state.items, sourceName.value.trim() || '排练机')
}
</script>

<template>
  <section class="panel merge-desk" data-testid="merge-desk">
    <div class="actions section-actions">
      <h2>离线谱合并</h2>
      <div class="actions">
        <AppButton class="small-button" data-testid="load-demo" :disabled="!canMerge" @click="loadDemo">载入两台排练机的演示谱</AppButton>
        <AppButton class="small-button" data-testid="load-stale" :disabled="!canMerge" @click="loadStale">载入改前旧谱</AppButton>
        <AppButton class="small-button" data-testid="swap-scores" :disabled="!canMerge || app.state.scores.length < 2" @click="swap">交换到达顺序</AppButton>
        <AppButton class="small-button" data-testid="export-score" :disabled="!canMerge" @click="exportLocal">导出本机离线谱</AppButton>
        <AppButton v-if="app.state.scores.length" class="small-button" data-testid="reset-scores" :disabled="!canFinalize" @click="reset">清空离线谱</AppButton>
      </div>
    </div>
    <p class="muted">两台排练机从同一份谱离线改提示，回到这里逐份载入。先载哪份、后载哪份都不改变待定项；同一处出现两种改法就保持待定，等定拍后再写回。定拍后即使再收到改前旧谱，重试合并不覆盖已定的拍位。</p>

    <div class="score-slots">
      <article v-for="(score, index) in app.state.scores" :key="score.source + index" class="score-slot" :data-testid="'score-' + index">
        <div class="score-head">
          <strong>{{ index + 1 }} · {{ score.source }}</strong>
          <StatusPill tone="good">{{ score.records.length }} 条</StatusPill>
        </div>
        <small>{{ score.exportedAt ? '导出于 ' + score.exportedAt : '离线改出的提示' }}</small>
        <AppButton v-if="canMerge" class="small-button" :aria-label="'移出 ' + score.source" @click="remove(index)">移出</AppButton>
      </article>
      <div v-if="!app.state.scores.length" class="empty slot-empty">还没有载入离线谱。可一键载入演示，或在下方粘贴 / 选择两份谱。</div>
    </div>

    <div v-if="canMerge" class="score-intake">
      <label class="field"><span>谱的来源名</span><input v-model="sourceName" placeholder="例如 灯光排练机" /></label>
      <label class="field"><span>粘贴离线谱 JSON</span><textarea v-model="draft" rows="3" placeholder='可粘贴 {"source":"灯光","records":[...]}，也接受记录数组' /></label>
      <div class="actions">
        <AppButton primary data-testid="load-score" @click="submitText">载入离线谱</AppButton>
        <label class="file-pick">或选择 .json 文件<input type="file" accept=".json,application/json" data-testid="score-file" @change="submitFile" /></label>
      </div>
    </div>
    <p v-if="!canMerge" class="muted">访客可查看本遍跟拍清单，不能载入或改谱。</p>
    <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    <p v-else-if="notice" class="feedback notice" role="status">{{ notice }}</p>

    <div class="merge-grid">
      <section class="pending-block">
        <div class="actions section-actions">
          <h2>待定项<span class="count">{{ pending.length }}</span></h2>
          <AppButton v-if="canFinalize" class="small-button" data-testid="finalize" :disabled="!app.state.scores.length" @click="finalize">定拍并锁住拍位</AppButton>
        </div>
        <p class="muted">领排可只选“本次跟”，拍位仍留待定；只有“定为拍位 / 定为备注”才写回记录。同名灯按记录编号区分，两处都保留。</p>
        <div v-if="!pending.length" class="empty" data-testid="pending-empty">
          当前没有待定项。{{ finalized ? '已定拍并锁住拍位，之后收到旧谱重试合并不覆盖。' : '' }}
        </div>
        <ul v-else class="pending-list">
          <PendingItem v-for="(entry, index) in pending" :key="entry.itemId + ':' + entry.field" :entry="entry" :index="index" />
        </ul>
        <div v-if="ignored.length" class="late-changes" data-testid="late-changes">
          <h3>已定拍位后收到的新改动</h3>
          <p class="muted">这些改动来自新到的谱，已定的拍位未被覆盖；如需采用请撤销对应定拍后重选。</p>
          <ul>
            <li v-for="entry in ignored" :key="entry.itemId + ':' + entry.field">
              <strong>{{ entry.itemName }}</strong><small>{{ entry.label }} · 已定 {{ entry.locked }}</small>
              <small>新到：{{ entry.candidates.map(candidate => candidate.source + '=' + candidate.value).join('；') }}</small>
            </li>
          </ul>
        </div>
        <p v-if="decided && pending.length" class="muted">已写下 {{ decided }} 处定拍选择。</p>
        <MergedPreview v-if="app.state.scores.length" :items="app.state.items" />
      </section>

      <RunCueList :cues="cues" />
    </div>
  </section>
</template>
