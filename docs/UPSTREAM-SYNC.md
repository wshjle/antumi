# Antumi TOM 上游同步记录

- 原作者仓库 [flyhero/antumi](https://github.com/flyhero/antumi)，本地远端 `origin`，同步来源为 `origin/main`。
- 本库 [wshjle/antumi-tom](https://github.com/wshjle/antumi-tom)，本地远端 `github`，维护分支为 `github/main`。

## 保留的差异

- 桌面端从本库 Releases 获取更新。发布工作流生成 Apple 芯片 DMG、Windows x64 EXE 和校验清单，保留打包依赖的 Linux 后端。
- 本库桌面端有林思雨宠物和灵动岛外观、智能体和团队头像定制，以及 Kimi Code 模型、额度和会话归组改动。同步时分别核对相关行为。

## 2026-12-06 基线

仅抓取和比较上游。没有合并上游提交，双方应用版本保持如下。

| 对照项 | 应用版本 | 提交 |
| --- | --- | --- |
| 本库改名前的发布基线 | `0.22.4-beta.3` | `c571c1da32024e229247dae9aab2c84204fe8d6a` |
| 上游 `main` | `0.22.5-beta.3` | `6e09104cbffc66feb4d068a2399803d0bf84b653` |
| 共同祖先 | `0.22.4-beta.2` | `dd242e67f19ccc2eeb4f1d50263287e8d94cdade` |

对比上表两个 tip 时，本库独有 9 个提交，上游独有 187 个提交。本库的主要差异是自有更新渠道、宠物和灵动岛、头像定制及 Kimi Code 集成。上游近期提交包括项目标记和图标（`cc4d0580`、`0be613ca`）、移动端和桌面端的回合指标（`9bf9b035`、`2f0780ef`）、CNB 来源插件（`09134371`）及 DSH 模型读取修复（`6e09104c`）。这些是从提交历史抽取的重点，完整差异可从固定的 SHA 重现。

```sh
git log --left-right --oneline c571c1da32024e229247dae9aab2c84204fe8d6a...6e09104cbffc66feb4d068a2399803d0bf84b653
```

## 后续同步

每次在此追加一条记录，注明日期和目标分支，双方应用版本和完整提交 SHA，共同祖先，本库同步后的版本和提交，双向提交差及主要改动，实际纳入或推迟的提交，用户对冲突的取舍和验证结果。同步暂停或没有新增提交时也记录结果。
