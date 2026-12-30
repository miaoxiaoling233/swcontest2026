# 团队 Vibe Coding 协作规范

> 适用项目：小有余力（第二十届全国大学生软件创新大赛 · 赛题 4）  
> 目标：让多位队友和各自使用的 AI 工具在同一条主线上高效迭代，不撞车、不产生平行副本，并顺手沉淀比赛所需的工程证据与 AI 辅助编程记录。

---

## 一、目录分工（单一真源原则）

开发时只改源码，产物和文档各归其位：

| 目录 | 定位 | 规则 |
|---|---|---|
| `prototype_huixue/src/`、`server.mjs` | **唯一开发真源** | 所有页面、样式、规则引擎、AI 代理改动只在这里进行。 |
| `prototype_huixue/*.js` | **自动化测试与探针** | `test_engine.js`、`server_test.js`、`risk_probe.js`、`ui_test.js` 随功能同步维护。 |
| `deliverables/回血实验室/index.html` | **构建产物** | 仅由 `node build.mjs` 生成，**禁止手动编辑**。 |
| `planning/` | **赛题拆解与决策日志** | 方向大改时追加 `framing_decisions.jsonl`，阶段里程碑更新 `manifests/Q1.json`。 |
| `methods/Q1/` | **方法卡与方法决策** | 推荐规则、AI 记忆、安全边界变更时同步更新 `q1_method_card.md`。 |
| `results/Q1/`、`code/Q1/` | **测试汇总与代码审查** | 大功能合并前统一刷新 `run_summary.json`、`q1_javascript_review.json`。 |
| `workspace/` | **文献与开源调研** | 新增论文或 GitHub 参考分析时放在这里。 |
| `开题/` | **官方附件、脑暴与沟通稿** | **不再新增或维护 `index.html` 副本**；新方向先做文档对齐，确认后再合入 `prototype_huixue/src/`。 |

---

## 二、标准 Vibe Coding 6 步流程

### 1. 同步主线并新建分支
```powershell
git pull --rebase origin main
git switch -c feature/你的任务名
```
分支命名示例：`feature/pet-home-scene`、`feature/deepseek-live-test`、`fix/ics-timezone`、`docs/project-plan`。

### 2. 先对齐“决策层”（仅方向/机制大改时做）
- **小修小补、样式调整**：跳过本步，直接改代码。
- **新增核心机制或改变产品主线**（例如：合并“养成式小余”8 地点交互、调整 AI 记忆结构）：
  1. 在 `planning/framing_decisions.jsonl` 或 `methods/Q1/q1_decisions.jsonl` 追加一行 JSON 记录（包含改动内容、理由、拍板人、时间）。
  2. 如果改变了输入/输出约束或推荐算法，同步更新 `methods/Q1/q1_method_card.md`。

### 3. 只改真源，并用约束约束 AI
只让 AI 修改 `prototype_huixue/src/`、`prototype_huixue/server.mjs` 及对应测试文件。每次任务必须守住以下红线：

- 不伪造真实穿戴数据；演示数据必须显式标注。
- AI 只能从候选库 `activityId` 白名单中返回选项，禁止自由编造健康/医疗建议。
- 无 API Key 或断网时必须显式降级为本地透明规则，并诚实提示“AI 未连接”。
- 禁止把真实 `DEEPSEEK_API_KEY`、`AI_API_KEY`、密码或个人健康隐私写入代码、Markdown、截图、Prompt 或 Git 提交。
- 当前产物是网页原型，对外文案不要表述为已完成 Android APK、真机接入或临床/疗效验证。

### 4. 打包并运行验证“四件套”
```powershell
cd prototype_huixue
node build.mjs          # 重新打包 deliverables/回血实验室/index.html
node test_engine.js     # 校验推荐约束、负反馈冷却、主观纠偏
node server_test.js     # mock 模式校验服务端接口契约与白名单拦截
node risk_probe.js      # 校验非退化、扰动敏感性与耗时
```
涉及界面或交互流程改动时，再加跑：
```powershell
node ui_test.js         # Playwright 端到端测试并刷新 screenshots/
```
**硬规则**：上述必跑测试未通过的代码，不合入 `main`。

### 5. 更新证据层 & 顺手留存 AI 协作轨迹
软创赛附件 7 包含《AI 辅助编程交互记录文档模板》和《常见 Agent 轨迹导出方法》，建议每次大功能迭代时顺手记录：

- 刷新 `results/Q1/experiments/round1/run_summary.json`（或新增 `round2/`）与 `code/Q1/reviews/q1_javascript_review.json`。
- 在自己的记录里留存：
  1. 本次任务目标与关键 Prompt；
  2. AI 给出的方案中，你**采纳 / 修改 / 否决**了什么及原因；
  3. 实际跑过的验证命令与结果；
  4. 尚未验证的限制或遗留问题。

### 6. 自查并提交 PR
```powershell
git status
git diff --stat
```
Commit 信息沿用约定前缀：
- `feat:` 新功能
- `fix:` 修 bug
- `docs:` 文档 / 决策记录 / 方法卡
- `test:` 测试与探针
- `refactor:` 重构（不改变行为）

推送并提 Pull Request：
```powershell
git push -u origin feature/你的任务名
```
PR 描述固定写清 3 件事：**改了什么、跑了哪些测试、还有什么没验证**。

---

## 三、避免互相踩坑的 3 条约定

1. **禁止维护平行 HTML 原型**：不要在 `开题/` 或其他目录复制/另起一套独立前端。目前 `开题/小有余力_交互预览.html` 中的有效设计，确认取舍后应逐步拆回 `prototype_huixue/src/`。
2. **截图与审查文件按节点更新**：日常小提交不必每次重刷 `screenshots/` 和 `run_summary.json`；大功能提 PR 合并前统一跑一次即可，减少合并冲突。
3. **先小步提交，再换下一个任务**：一次 Vibe Coding 会话只聚焦一个明确功能或修复，避免一次改动十几个文件导致无法审查和回滚。

---

## 四、直接复制给 AI 的启动 Prompt 模板

每次开新对话做开发时，复制下面这段话并填好“本次任务”：

```text
请先阅读 README.md、methods/Q1/q1_method_card.md 和 planning/manifests/Q1.json，再开始本次开发。

本次任务：<写清你要做的功能或修复>

约束：
1. 只修改 prototype_huixue/src/、prototype_huixue/server.mjs 及必要测试文件，不要手改 deliverables/ 或 开题/ 下的 HTML。
2. 保持现有红线：不伪造真实穿戴数据、演示数据显式标注、AI 只能从白名单 activityId 中选择、无 Key/断网显式降级为离线规则、绝不写入真实 API Key。
3. 完成后执行 node build.mjs、node test_engine.js、node server_test.js、node risk_probe.js（涉及 UI 改动再跑 node ui_test.js）。
4. 最后用简短清单汇报：修改了哪些文件、测试结果、尚未验证的限制，以及是否需要同步更新 q1_method_card.md / run_summary.json / q1_javascript_review.json。
```

---

## 五、PR 合并前检查清单

- [ ] 只修改了 `prototype_huixue/src/` / `server.mjs` / 对应测试与文档，没有误改 `开题/` 副本
- [ ] 已运行 `node build.mjs`，产物与源码同步
- [ ] `node test_engine.js`、`node server_test.js`、`node risk_probe.js` 全部通过（涉及 UI 已跑 `node ui_test.js`）
- [ ] 无真实 API Key、个人隐私数据或未标注的模拟健康数据
- [ ] 方向/约束若有变化，已同步更新 `planning/` 或 `methods/Q1/`
- [ ] PR 描述中写明了改动点、验证结果与当前限制
