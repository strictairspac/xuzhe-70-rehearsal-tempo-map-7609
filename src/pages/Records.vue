<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { emptyRecord } from '../core/validation'
import type { Item } from '../core/types'
import { fields } from '../domain/records'
import { runCues } from '../core/merge'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import RecordEditor from '../components/RecordEditor.vue'
import MergeDesk from '../components/MergeDesk.vue'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const edited = ref<Item>()
const editing = computed(() => app.state.role === 'operator' && !app.state.scores.length)
const visible = computed(() => matchingRecords(app.state.items, query.value, group.value))
const cueCount = computed(() => runCues(app.state.items, app.state.pending, app.state.decisions).length)
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="筛选本批资料，载入两台排练机离线改出的谱；待定项和本遍跟拍清单都在下方。">
      <AppButton v-if="editing" primary @click="edited = emptyRecord(fields)">新增记录</AppButton>
    </SectionHead>

    <MergeDesk />

    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、分组、备注或字段值" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groupNames(app.state.items)" :key="name">{{ name }}</option></select>
        </label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 条 · {{ cueCount }} 盏灯</small>
      </div>
      <p v-if="app.state.role === 'operator' && app.state.scores.length" class="muted table-tip">已载入离线谱：可直接改的入口暂收起，拍位在待定项里定，或移出全部离线谱后回到原表格编辑。</p>
      <RecordTable :items="visible" :fields="fields" :editable="editing" @edit="edited = $event" />
    </section>
    <RecordEditor v-if="edited && editing" :source="edited" :on-save="workspace.save" :on-remove="workspace.remove" @close="edited = undefined" />
  </main>
</template>
