# GitHub 上传说明

## 结论

当前目录可以上传，但不建议直接对整个工作区执行 `git add .`。应先使用根目录 `.gitignore`，避免把官方附件、下载的论文原文、旧方案和临时文件混入当前主线仓库。

当前目录尚未初始化为 Git 仓库。

## 建议进入仓库的目录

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

其中：

- `prototype_huixue/` 是当前“小有余力”原型源码；
- `deliverables/回血实验室/` 是当前构建产物，路径暂时保留旧名以避免已有链接失效；
- `methods/Q1/`、`results/Q1/`、`code/Q1/`、`planning/` 是实验、决策和质量记录；
- 两份 research Markdown 是可公开交流的原创总结。

## 不建议进入主线仓库的内容

- `reference/`：官方附件和模板，不应作为团队原创代码再分发；
- `workspace/papers/*.html` 和 `*_extracted.txt`：第三方论文网页与提取文本；
- `prototype/`、`deliverables/prototype/`、`deliverables/prototypes/`：早期“来劲”或“回一格”原型；
- `scripts/`：旧文档生成脚本；
- `deliverables/01-05` 旧文档：方向和项目名称已过时；
- `tmp/`、`__pycache__/`、日志和编辑器目录。

这些内容仍保留在本地，后续如需保存，建议放到单独的私有归档仓库或清理后移动到 `archive/` 分支。

## 安全检查结果

- 未发现真实 DeepSeek/OpenAI API Key、密码、私钥或签名文件；
- 未发现真实用户健康数据或个人聊天记录；
- 原型中的健康数据、反馈历史和截图均为明确标注的演示数据；
- 当前总大小约 7 MB，没有 Git LFS 需求；
- 主要第三方材料已通过 `.gitignore` 排除。

注意：`workspace/papers/related_paper_analysis.md` 和 `workspace/research/github_project_scan.md` 会引用第三方项目或论文，必须保留出处，不得把引用内容改写成团队原创成果。

## 首次上传命令

先确认远程仓库已经创建，并复制它的地址：

```powershell
cd D:\26软创赛

git init
git branch -M main
git add .
git status

# 检查 git status，确认 reference、旧 prototype、论文 HTML、tmp 均未进入暂存区
git commit -m "init: 小有余力（暂定名）项目原型与讨论总结"
git remote add origin <团队仓库地址>
git push -u origin main
```

如果远程仓库已经初始化过 `main`，先拉取并处理远程内容，再提交，不要直接强推。

## 上传后还需要补充

- 项目许可证的选择；
- 团队约定的分支策略；
- 密钥配置 `.env.example`，不得提交 `.env`；
- 当前项目计划书（旧“来劲”版本不应上传为正式计划）；
- Android 版本建立后的独立分支或目录；
- 真实用户试验前，知情同意和匿名化规则。

