<script setup lang="ts">
import type { Item } from '../core/types'
defineProps<{ items: Item[] }>()
</script>

<template>
  <section class="panel merged-preview">
    <h2>合并后的谱面</h2>
    <p class="muted">两边都改过、又能自动对齐的字段已经并入；下面每条都保留各自的改法，定拍前请逐项确认。</p>
    <ul class="merged-list">
      <li v-for="item in items" :key="item.id" :data-kind="item.values.kind">
        <div class="merged-copy">
          <strong>{{ item.name }}</strong>
          <small>{{ item.group }} · {{ item.id }}</small>
        </div>
        <small v-if="item.values.kind === '提示点'">第 {{ item.values.start }} 拍 · 录音 {{ item.values.recorded }} s</small>
        <small v-else>第 {{ item.values.start }}–{{ item.values.end }} 拍 · {{ item.values.bpmStart }}→{{ item.values.bpmEnd }} bpm</small>
        <small class="merged-note">{{ item.note || '—' }}</small>
      </li>
    </ul>
  </section>
</template>
