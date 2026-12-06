# 回拍排练室·乐谱节拍定位

回拍排练室的六人乐队排练《雾桥》时，谱师在段首移速，录音员在声音轨道上标出换气、踏板和灯光提示。领奏按拍数变化核对标记时间，用差值将需要重对的提示交给值班录音员。

## 业务模块

1. 排练拍位表
2. 速度段与提示
3. 时间复核
4. 录音标记交接

核心数据包括 速度区段、拍位提示、录音标记，以及两台排练机离线改出的离线谱。

## 离线谱合并

「速度段与提示」页顶部新增离线谱合并区：

- 两台排练机从同一份谱离线改提示，回到记录页逐份载入（粘贴 JSON 或选择文件，也可一键载入演示）。
- 合并按记录编号做三方对照：只一边改过就自动并入，两边各写了不同值就**保持待定**。同名灯按记录编号区分，两处都保留。
- 到达顺序不影响结果，可随时交换顺序；待定项按拍位和字段稳定排序。
- 领排可对每个待定项选「本次跟」某拍、或「整盏灯本次跳过」：只影响本遍跟拍清单，拍位仍留待定，不会被当成口令。
- 选「定为拍位 / 定为备注」才写回合并谱；所有待定项处理完后「定拍并锁住拍位」，之后即使再收到改前旧谱，重试合并也不会覆盖已定的拍位。
- 定拍后到达的新改动会列入「已定拍位后收到的新改动」，仅提示不覆盖；需要采用时撤销对应定拍再重选。

## 浏览器计算

从演奏第 0 个四分音符开始。引擎按开始拍到结束拍分段，在线性速度段积分 60 除以当前每分钟拍数。若时间轴缺失或重叠，超出连续段的提示列为待补。统一应用全曲倍率及录音零点后，拿理论时间和录音标记相减。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18854。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 19:30 从谱夹抽出《雾桥》排练版，确认第一拍为起点 0。
2. 录入 16 拍渐快段和下一段平台速度。
3. 核对踏板提示和渐慢起点在录音标记中的时间。
4. 用原始伴奏速度统一换算。
5. 切到快排 108% 并找出需要移动的标记。
6. 导出偏差和建议时间，交给录音员重标。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  四个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「速度段与提示」的录入字段与初始样例
    controls.ts              「时间复核」的参数与对比方案
    analysis.ts              积分换算速度渐变段并检查提示点时间偏移
    demo.ts                  两台排练机的离线谱演示数据
  pages/                     路由页面
    Overview.vue             「排练拍位表」的示例图与当前进度
    Records.vue              「速度段与提示」的维护、检索、离线谱合并与分组筛选
    Workbench.vue            「时间复核」的参数调整、选样与复核结果
    Handoff.vue              「录音标记交接」的历史、签发与凭证下载
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
    MergeDesk.vue            载入离线谱、汇总待定项与定拍
    PendingItem.vue          单个待定项：本次跟、定拍或整盏跳过
    RunCueList.vue           本遍跟拍清单
    MergedPreview.vue        合并后的谱面与各自备注
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、计算结果、快照、身份与离线谱合并类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新、演算、交接签发与离线谱合并状态
    storage.ts               站点隔离存储、样例装载与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    merge.ts                 离线谱三方合并、待定项与本遍跟拍清单
    score-io.ts              离线谱导出与文件读取
    exports.ts               创建和下载交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
```
