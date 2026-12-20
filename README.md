# 小有余力

> 工作名暂定：小有余力  
> AI 向导名称：小余  
> 当前阶段：区域赛初赛探索与技术原型

面向考试、赶 DDL、比赛准备、论文写作等大学生高压任务期的恢复、安排与兴趣探索应用。

产品把“当前状态—任务时间—余力底线”放在同一张时间轴上：先检查任务是否过满，再由用户决定是否让 AI 生成安排草案，并在任务之间提供可选恢复实验。

## 当前状态

当前已有一个可运行的网页原型，用来验证核心产品闭环：

```text
状态签到或自然语言描述
→ 可纠正的状态判断
→ 小余追问或给出三个恢复实验
→ 用户选择、跳过或拒绝
→ 记录放松、精力、负担、重复意愿和兴趣
→ 更新恢复排序与续航线索
```

当前已完成：

- 考试周、赶 DDL、比赛和论文等场景的状态签到；
- 自定义状态输入；
- 健康数据来源、缺失信息和手动录入；
- AI 多轮对话；
- AI 记忆开关；
- 四种高压任务场景；
- 自定义任务场景，并选择显示在首页；
- 手动添加课程、考试和截止日期；
- ICS 日历导入；
- 余力底线与任务量 / 可用时间容量检查；
- AI 可选的建议模式和计划草案模式；
- 三个恢复实验与“不需要建议”；
- 负反馈冷却；
- 兴趣探索与个人足迹；
- 本地保存、导出和清空；
- DeepSeek/OpenAI 兼容服务端接口；
- 无模型密钥时的透明离线规则。

当前尚未完成：

- Android APK；
- Health Connect、OPPO健康服务或小米/华为真实设备接入；
- 真实模型密钥的在线质量验证；
- 高压任务期大学生正式试用；
- 逐字流式 AI 输出。

## 快速打开

### 离线规则模式

直接打开：

```text
deliverables/回血实验室/index.html
```

也可以双击：

```text
deliverables/回血实验室/打开原型.bat
```

> “回血实验室”只是保留的目录名；页面和当前工作名已经改为“小有余力”。

### AI 模式

在 PowerShell 中设置 DeepSeek API Key 后启动本地服务：

```powershell
$env:DEEPSEEK_API_KEY="你的密钥"
cd prototype_huixue
node server.mjs
```

然后打开：

```text
http://127.0.0.1:4173
```

也可以用 `AI_API_BASE`、`AI_API_KEY`、`AI_MODEL` 接入其他 OpenAI 兼容服务。

不要将真实密钥写入代码、Markdown 或 GitHub。

## 目录结构

```text
prototype_huixue/                 当前原型源码、测试与服务端
deliverables/回血实验室/          已构建的单文件原型
deliverables/讨论总结_小有余力_团队版.md
methods/Q1/                       方法卡、决策与风险探针
results/Q1/                       实验与运行记录
code/Q1/                          代码审查记录
planning/                         题面解析、分类与决策记录
workspace/papers/                 原创论文阅读总结
workspace/research/               GitHub 项目调研总结
开题/                             团队原有开题材料与官方附件
```

## 当前开发方式

原型使用：

- 原生 HTML、CSS、JavaScript；
- 无前端第三方依赖；
- Node.js 本地服务；
- OpenAI 兼容 Chat Completions API；
- 本地 `localStorage` 保存体验记录。

运行测试：

```powershell
cd prototype_huixue
node test_engine.js
node server_test.js
```

浏览器流程测试使用 Playwright 和本机 Chrome，测试脚本为：

```text
prototype_huixue/ui_test.js
```

## 团队协作

当前协作用主线分支为 `main`。

开始开发前先同步：

```powershell
git pull --rebase origin main
```

建议每位成员使用独立分支：

```powershell
git switch -c feature/你的任务名
```

提交前至少运行：

```powershell
cd prototype_huixue
node test_engine.js
node server_test.js
```

详见 [GITHUB上传说明.md](GITHUB上传说明.md) 和 [prototype_huixue/README.md](prototype_huixue/README.md)。

## 边界

- 这是低强度生活支持和恢复建议，不是医疗器械或心理诊断；
- 不将心率等单一数据直接解释成情绪；
- 不把用户个人体验表述成普遍疗效；
- 演示数据必须明确标注；
- 用户可以关闭健康数据、AI 记忆、建议和聊天记录；
- 出现明显不适或持续心理困扰时，应停止普通推荐并寻求专业帮助。

