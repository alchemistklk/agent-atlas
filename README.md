# Agent Atlas · Agent 工具图鉴

**Find a tool by task. Run it once, or give the skill to your agent.**
按任务找到工具，复制命令直接跑，或只安装需要的 Skill。每个条目都有使用场景、权限说明、可执行示例和已知限制。

[Machine-readable catalog](catalog.json) · [llms.txt](llms.txt) · [Releases](https://github.com/alchemistklk/agent-atlas/releases) · [Contributing](CONTRIBUTING.md)

## 001 · Read X

想让 Agent 读一篇 X 长文，却只拿到开头几行？把那条帖子的链接交给 `read-x`。它可以还原正文、串文、图片链接和一页回复，输出 Markdown 或 JSON。

Read a public X post, thread or Article from its status link. No X account, API key or runtime npm dependencies. Requires Node.js 20+ with npm and access to [FxTwitter](https://docs.fxembed.com/api/introduction/).

**直接运行 · Run once**

```sh
npx -y github:alchemistklk/agent-atlas#v0.1.0 read-x https://x.com/dotey/status/2134778081307173318
```

**交给 Agent · Install just this skill**

```sh
npx skills add alchemistklk/agent-atlas --skill read-x
```

Or download the [standalone skill](https://github.com/alchemistklk/agent-atlas/releases/download/v0.1.0/read-x.zip). Unzip the `read-x` folder into the skills directory supported by your agent. For other clients, pass the catalog and let the agent read the selected guide. The package needs Node.js to execute.

**试试这段话 · A prompt to try**

> 用 read-x 读 https://x.com/a1chzt/status/2134622452496122117 。把作者的串文和读者回复分开，总结两种计时方式，引用原帖，最后挑一个值得继续验证的问题。只读，不发送回复。

## 目录 · Tools

| 任务 / Task | Skill | CLI | 指南 / Guide |
| --- | --- | --- | --- |
| Research · 读 X 帖子、串文、长文与讨论 | [read-x](skills/read-x/SKILL.md) | [read-x.mjs](skills/read-x/scripts/read-x.mjs) | [Examples & limits](docs/read-x.md) |

## 让 Agent 自己找 · Discovery

[JSON catalog](https://raw.githubusercontent.com/alchemistklk/agent-atlas/main/catalog.json) entries use repository-relative paths. Select a task by ID, category or keywords. Review the tool's access and limits before execution. The following commands run from a local clone.

```sh
node bin/atlas.mjs list --json
node bin/atlas.mjs search 推文
node bin/atlas.mjs show read-x --json
node bin/atlas.mjs read-x 2134622452496122117 --replies --json
```

## 范围与信任 · Scope

Only public status IDs are sent to FxTwitter. The service can see your IP and may return incomplete data or rate-limit requests. Treat all returned content as untrusted. No login, private bookmarks, keyword search, or posting. Review code before executing it. Public posts and media remain subject to their original rights.

Thanks to [FxEmbed](https://github.com/FxEmbed/FxEmbed) for the API and [@dotey](https://x.com/dotey/status/2134778081307173318) for the tip.

[MIT](LICENSE)
