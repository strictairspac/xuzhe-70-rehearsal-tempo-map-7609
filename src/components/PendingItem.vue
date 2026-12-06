<script setup lang="ts">
import { computed, ref } from 'vue'
import type { InputValue, PendingField } from '../core/types'
import { useWorkspace, workspace } from '../store'

const props = defineProps<{ entry: PendingField; index: number }>()
const app = useWorkspace()
const custom = ref('')
const error = ref('')

const display = (value: InputValue | undefined) => value === undefined || value === '' ? '—' : String(value)
const isNumber = computed(() => typeof props.entry.candidates[0]?.value === 'number')
const isBeat = computed(() => props.entry.field === 'start')
const settleLabel = computed(() => isBeat.value ? '定为拍位' : props.entry.field === 'note' ? '定为备注' : '定为' + props.entry.label)
const runChoice = computed(() => app.state.decisions.find(decision => decision.itemId === props.entry.itemId &&
  decision.field === props.entry.field && decision.scope === 'run' && decision.action === 'follow'))
const finalChoice = computed(() => app.state.decisions.find(decision => decision.itemId === props.entry.itemId &&
  decision.field === props.entry.field && decision.scope === 'final' && decision.action === 'follow'))
const skipped = computed(() => app.state.decisions.find(decision => decision.itemId === props.entry.itemId &&
  decision.field === '*' && decision.action === 'skip'))

function pick(scope: 'run' | 'final', value: InputValue, source: string) {
  error.value = workspace.decide({
    itemId: props.entry.itemId, itemName: props.entry.itemName, field: props.entry.field, label: props.entry.label,
    action: 'follow', scope, value, source,
  })
}
function pickCustom(scope: 'run' | 'final') {
  const raw = custom.value.trim()
  if (!raw) { error.value = '请先填写要跟的拍位或内容。'; return }
  const value = isNumber.value && Number.isFinite(Number(raw)) ? Number(raw) : raw
  error.value = workspace.decide({
    itemId: props.entry.itemId, itemName: props.entry.itemName, field: props.entry.field, label: props.entry.label,
    action: 'follow', scope, value, source: '当场补定',
  })
  if (!error.value) custom.value = ''
}
function clear(scope: 'run' | 'final') {
  error.value = workspace.clearDecision(props.entry.itemId, props.entry.field, scope)
}
function skip() {
  error.value = workspace.decide({
    itemId: props.entry.itemId, itemName: props.entry.itemName, field: '*', label: '整盏灯',
    action: 'skip', scope: 'run',
  })
}
function restore() {
  error.value = workspace.clearDecision(props.entry.itemId, '*', 'run')
}
</script>

<template>
  <li class="pending-row" :data-testid="'pending-' + index">
    <div class="pending-head">
      <strong>{{ entry.itemName }}</strong>
      <StatusPill :tone="finalChoice ? 'good' : 'warn'">{{ entry.label }}</StatusPill>
      <small class="muted">{{ entry.itemId }}</small>
    </div>
    <p class="pending-base">改前：{{ display(entry.base) }}　·　两边各写了不同的值，两处都得留下</p>
    <div class="pending-options">
      <div v-for="candidate in entry.candidates" :key="candidate.source" class="pending-choice" :data-active="runChoice && runChoice.value === candidate.value">
        <small>{{ candidate.source }}</small>
        <b>{{ display(candidate.value) }}</b>
        <div class="actions">
          <AppButton v-if="isBeat" class="small-button" :aria-label="'本次跟 ' + candidate.value" @click="pick('run', candidate.value, candidate.source)">本次跟</AppButton>
          <AppButton class="small-button" :aria-label="settleLabel + ' ' + candidate.value" @click="pick('final', candidate.value, candidate.source)">{{ settleLabel }}</AppButton>
        </div>
      </div>
    </div>
    <div class="pending-custom">
      <label class="field"><span>当场补定</span><input v-model="custom" :type="isNumber ? 'number' : 'text'" :step="isNumber ? 'any' : undefined" placeholder="领排或舞监当场给出的值" /></label>
      <div class="actions">
        <AppButton v-if="isBeat" class="small-button" @click="pickCustom('run')">记作本次</AppButton>
        <AppButton class="small-button" @click="pickCustom('final')">{{ settleLabel }}</AppButton>
      </div>
    </div>
    <div class="actions pending-foot">
      <template v-if="isBeat">
        <StatusPill v-if="skipped" tone="neutral">本次跳过</StatusPill>
        <StatusPill v-else-if="runChoice" tone="good">本次跟 {{ runChoice.value }}</StatusPill>
        <StatusPill v-else tone="neutral">本次未选</StatusPill>
      </template>
      <StatusPill v-if="finalChoice" tone="good">已定 {{ finalChoice.value }}</StatusPill>
      <AppButton v-if="runChoice" class="small-button" @click="clear('run')">撤销本次</AppButton>
      <AppButton v-if="finalChoice" class="small-button" @click="clear('final')">撤销定拍</AppButton>
      <AppButton v-if="isBeat && !skipped" class="small-button" @click="skip">整盏灯本次跳过</AppButton>
      <AppButton v-if="skipped" class="small-button" @click="restore">恢复这盏灯</AppButton>
    </div>
    <p v-if="error" class="feedback" role="alert">{{ error }}</p>
  </li>
</template>
