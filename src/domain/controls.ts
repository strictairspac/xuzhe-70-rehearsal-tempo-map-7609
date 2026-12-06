import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {key:'scale',label:'全曲速度倍率',type:'number',min:30,max:180,unit:'%',step:1},
  {key:'origin',label:'录音中的演奏零点',type:'number',min:0,max:120,unit:'s',step:0.001},
  {key:'tolerance',label:'提示偏差上限',type:'number',min:20,max:2500,unit:'ms',step:5},
]

export const scenarios: Scenario[] = [
  {name:'原始伴奏速度',description:'原速回放，演奏第一拍比录音起点晚 55 ms。',values:{scale:100,origin:0.055,tolerance:650}},
  {name:'快排 108%',description:'速度整体抬高，与原录音逐点核对。',values:{scale:108,origin:0.055,tolerance:650}},
  {name:'舞监严检',description:'原速保留，把可接受标记误差收紧至 140 ms。',values:{scale:100,origin:0.055,tolerance:140}},
]
