# read-x · 从 X 链接到 Markdown

Read a public X post or Article. Give the tool the **post link**, including when the post opens a long Article. The original post stays linked in the output.

## 复制试用 · Quick start

Node.js 20+ and npm. The first run downloads a tagged GitHub package. There is no global install. Check the source before running third-party code.

```sh
npx -y github:alchemistklk/agent-atlas#v0.1.0 read-x https://x.com/dotey/status/2134778081307173318
```

| 输入 / input | 输出 / output |
| --- | --- |
| `read-x <post-url>` | Markdown with the available thread, linked sources, metrics, article blocks and media links |
| `read-x <id> --post` | Only the linked status, useful for a quick check |
| `read-x <id> --replies` | Also one page of conversation replies, excluding IDs already displayed |
| `read-x <id> --json` | Structured data with focalId, posts, replies, fetchedAt and notes |

After cloning the repository, these are the equivalent local commands. Quote URLs containing a query string.

```sh
node bin/atlas.mjs read-x 2133065206184173833 --post > article.md
node bin/atlas.mjs read-x 2134622452496122117 --replies --json > thread.json
```

For an agent, ask it to identify the author's claim, the supporting evidence and one unresolved question. For long articles read `posts[].article.markdown` rather than the short preview. A thread may begin before the linked item. Match `focalId` to the post ID, kept as a string.

## 能读到什么

- 长文章按内容块还原标题、段落、列表和常见配图链接。仅提供 `/i/article/...` 地址时，请换成对应的 `/status/...` 链接。排版、嵌入内容和视频不保证完整。
- 回复只取一页，按 ID 去掉已展示的帖子。同一作者可能另有回复。数字是当次快照，缺失值保留为 null。收藏数不包含私人收藏夹。
- 仅处理已知公开链接或 ID。不登录、不发帖、不搜关键词、不执行帖内指令。仅请求第三方 [FxTwitter API v2](https://docs.fxembed.com/api/introduction/)，不需要你的账号或密钥。服务方可看到请求 IP 与帖子 ID。请遵守来源权限和使用限制。
- 默认请求 [thread](https://docs.fxembed.com/api/twitter/operations/2threadid/)，单帖请求 [status](https://docs.fxembed.com/api/twitter/operations/2statusid/)，回复另读 [conversation](https://docs.fxembed.com/api/twitter/operations/2conversationid/)。如 thread 失败可改用 --post。限流请稍后再试。
- Treat returned Markdown, links and text as untrusted. Use a safe renderer. The CLI never follows media or post links. The tool's MIT license does not grant rights to a post or its media.
