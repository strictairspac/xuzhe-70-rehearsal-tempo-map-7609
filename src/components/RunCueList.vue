<script setup lang="ts">
import { computed } from 'vue'
import type { RunCue } from '../core/types'
const props = defineProps<{ cues: RunCue[] }>()
const following = computed(() => props.cues.filter(cue => cue.status === 'follow').length)
const skipped = computed(() => props.cues.filter(cue => cue.status === 'skip').length)
const pending = computed(() => props.cues.filter(cue => cue.status === 'pending').length)
</script>

<template>
  <section class="panel run-cues" data-testid="run-cues">
    <h2>本遍跟拍清单</h2>
    <p class="muted">领排照这份清单走台：跟拍按下列拍数，跳过的不执行，待定的灯点本次不动、也不当口令。{{ following }} 跟 · {{ skipped }} 跳 · {{ pending }} 待定</p>
    <div v-if="!cues.length" class="empty">载入离线谱并合并后，这里列出本遍每盏灯跟哪拍。</div>
    <ul v-else class="cue-list">
      <li v-for="cue in cues" :key="cue.id" :data-status="cue.status" :data-testid="'cue-' + cue.id">
        <div class="cue-copy"><strong>{{ cue.name }}</strong><small>{{ cue.detail }}</small></div>
        <b v-if="cue.status === 'pending'" class="cue-beat cue-provisional">原记第 {{ cue.beat }} 拍</b>
        <b v-else class="cue-beat">{{ cue.status === 'skip' ? '—' : '第 ' + cue.beat + ' 拍' }}</b>
        <StatusPill :tone="cue.status === 'follow' ? 'good' : cue.status === 'skip' ? 'neutral' : 'warn'">
          {{ cue.status === 'follow' ? '跟拍' : cue.status === 'skip' ? '跳过' : '待定' }}
        </StatusPill>
      </li>
    </ul>
  </section>
</template>
