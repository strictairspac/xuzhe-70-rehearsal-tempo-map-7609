import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key:'kind', label:'记录类型', type:'select', options:['速度段', '提示点'] },
  { key:'start', label:'起始拍／提示拍', type:'number', min:0, max:3000, unit:'拍', step:0.25 },
  { key:'end', label:'结束拍（提示点填 0）', type:'number', min:0, max:3000, unit:'拍', step:0.25 },
  { key:'bpmStart', label:'起始速度（提示点填 0）', type:'number', min:0, max:360, unit:'bpm', step:0.1 },
  { key:'bpmEnd', label:'结束速度（提示点填 0）', type:'number', min:0, max:360, unit:'bpm', step:0.1 },
  { key:'recorded', label:'录音标记时间（速度段填 0）', type:'number', min:0, max:9000, unit:'s', step:0.01 },
]

const tempo = (start:number,end:number,bpmStart:number,bpmEnd:number): Item['values'] =>
  ({kind:'速度段',start,end,bpmStart,bpmEnd,recorded:0})
const cue = (start:number,recorded:number): Item['values'] => ({kind:'提示点',start,end:0,bpmStart:0,bpmEnd:0,recorded})

export const seedRecords: Item[] = [
  {id:'S-01',name:'开篇渐快',group:'乐谱速度',values:tempo(0,16,82,106),note:'弦乐从 82 bpm 推至第一段落。'},
  {id:'S-02',name:'中段平速',group:'乐谱速度',values:tempo(16,36,106,106),note:'主奏成型后维持 106 bpm。'},
  {id:'S-03',name:'桥尾渐慢',group:'乐谱速度',values:tempo(36,52,106,74),note:'小号尾句渐慢，第三遍练习从这里接入。'},
  {id:'S-04',name:'尾奏平速',group:'乐谱速度',values:tempo(52,64,74,74),note:'四拍还原落幕。'},
  {id:'Cue-01',name:'第二句踏板',group:'琴组动作',values:cue(8,5.51),note:'台上第一遍换踏板的标记。'},
  {id:'Cue-02',name:'转场推灯',group:'灯光提示',values:cue(17.5,11.40),note:'过门后半，灯控声道打点。'},
  {id:'Cue-03',name:'中段换气',group:'管组动作',values:cue(32,19.44),note:'长音换气从第三列开始。'},
  {id:'Cue-04',name:'尾句弱音',group:'管组动作',values:cue(47.5,29.18),note:'录音员在弱音器接触时标记。'},
  {id:'Cue-05',name:'全员止拍',group:'尾奏动作',values:cue(64,42.25),note:'检视过门后尾奏衰减位置。'},
]
