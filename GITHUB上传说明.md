# GitHub 协作说明

## 仓库状态

- 远程仓库：`https://github.com/miaoxiaoling233/swcontest2026`
- 当前主线分支：`main`
- 当前仓库已保留原有 `开题/` 文件夹，并新增当前原型源码、构建产物和项目记录。

## 本次初始提交中包含的内容

```text
README.md
GITHUB上传说明.md
.gitignore

prototype_huixue/
deliverables/回血实验室/
deliverables/讨论总结_小有余力_团队版.md
methods/Q1/
results/Q1/
code/Q1/
planning/
workspace/papers/related_paper_analysis.md
workspace/research/github_project_scan.md
```

## 其中需要理解的命名

- `prototype_huixue/` 是当前“小有余力”原型源码目录；
- `deliverables/回血实验室/` 是保留旧目录名构建出来的当前页面；
- 页面内工作名已显示为“小有余力”，AI 叫“小余”；
- `开题/` 是队友原先已提交的材料，本次没有删除或重构它。

## 不应提交到主线的内容

`.gitignore` 已排除以下本地材料：

- `reference/`：官方附件和模板；
- `workspace/papers/*.html`、`*_extracted.txt`：第三方论文网页和提取文本；
- `prototype/`、`deliverables/prototype/`、`deliverables/prototypes/`：早期“来劲”或“回一格”原型；
- `scripts/`：旧文档生成脚本；
- `deliverables/01-05` 旧文档；
- `tmp/`、`__pycache__/`、日志和编辑器目录；
- `.env`、私钥、密钥、签名文件。

## 安全与隐私

- 当前没有真实 DeepSeek/OpenAI API Key、密码、私钥或签名文件；
- 当前没有真实用户健康数据或个人聊天记录；
- 健康数据和截图均为明确标注的演示数据；
- 本地用户记录仅保存在浏览器 `localStorage`，不会自动上传；
- 不要在 Markdown、代码或提交记录中写入真实模型密钥。

## 日常协作命令

开始前先同步远程：

```powershell
git pull --rebase origin main
```

创建功能分支：

```powershell
git switch -c feature/你的任务名
```

提交前检查：

```powershell
git status
git diff
```

运行基础测试：

```powershell
cd prototype_huixue
node test_engine.js
node server_test.js
```

提交：

```powershell
git add .
git commit -m "feat: 写清楚本次改变"
```

将功能分支推送到远程，再创建 Pull Request：

```powershell
git push -u origin feature/你的任务名
```

不要在自己的分支中直接强推 `main`。

## 当前仍未完成

- 真实模型密钥的在线验证；
- Android Kotlin + Jetpack Compose 原型；
- Health Connect、OPPO健康服务或小米/华为设备的实测；
- 考试周学生正式试用；
- 新的“小有余力”项目计划书；
- 团队许可证和分支保护策略。

