# NowCoding

[English](README.md) · [简体中文](README_zh.md) · [NowCoding Cloud](https://nowcoding.cc)

把你此刻在做的事放上 GitHub。NowCoding 将本机 AI 编程活动变成一张随同步更新的名片。你可以写一句近况、展示七天节奏，也可以只在本机预览。

**[在 Magpie 中安装](https://usemagpie.ai/p/magpie-nowcoding)** · [查看实时主页](https://nowcoding.cc/zh-CN/u/tianpeng-dev) · [挑选样式](https://nowcoding.cc/zh-CN/cards)

[![NowCoding 编程名片示例](docs/assets/nowcoding.svg)](https://github.com/tianpeng-dev/nowcoding)

上图使用示例数据。[查看实时 SVG](https://nowcoding.cc/u/tianpeng-dev/card.svg)

## 快速开始

### Magpie

1. 在 Magpie 0.1.4079 或更高版本中，进入「插件 → 发现」，搜索 `nowcoding`，安装 **NowCoding**（`magpie-nowcoding`）。也可用[直达链接](https://usemagpie.ai/p/magpie-nowcoding)或下方命令安装。
2. 在侧栏打开 **NowCoding**，选择允许读取的工具，先在本机预览卡片。无需账号。
3. 在「我的卡片」选择样式。决定公开时，用 GitHub 连接设备，确认同步，再复制 README 代码。加入排行榜需要单独选择。

```sh
magpie plugin add npm:magpie-nowcoding
```

### 命令行

使用 Node.js 20 或更高版本安装 CLI。在浏览器中完成 GitHub 登录后，执行同步。

```sh
npm install -g nowcoding
nowcoding login
nowcoding sync
```

用 `nowcoding sync --watch` 可以持续同步。macOS 和 Linux 也可安装后台服务。[命令行使用说明](apps/cli/README_zh.md)

## 分享编程活动

在 `https://nowcoding.cc/u/你的GitHub用户名` 查看公开主页，了解近期活动、每日用量、连续活跃天数和年度热力图。

- **GitHub README** · 从公开主页复制 Markdown，或使用下方示例。将 `YOUR_GITHUB_USERNAME` 替换成你的 GitHub 用户名。点击卡片可打开 NowCoding 仓库。
- **社交媒体** · 分享公开主页链接以生成预览，或下载 PNG 图片后发布。
- **卡片样式** · 用自己的公开用量预览社区样式，并分享选中的样式。[浏览卡片样式](https://nowcoding.cc/cards)
- **徽章** · 可嵌入 `/u/YOUR_GITHUB_USERNAME/badge/streak.svg`，也可使用 `today`、`week`、`total`、`model` 或 `live`。

```md
[![NowCoding 活动](https://nowcoding.cc/u/YOUR_GITHUB_USERNAME/card.svg)](https://github.com/tianpeng-dev/nowcoding)
```

GitHub 会缓存 README 图片，卡片的刷新时间可能晚于公开主页。

## 支持的工具与隐私

支持 Claude Code、Codex、Gemini CLI、GitHub Copilot CLI、OpenCode 等有本地用量记录的工具。[完整工具清单与日志格式](docs/parsers.md)

Magpie 面板可在本机查看用量。启用同步时，NowCoding 上传用量汇总和基于哈希的会话统计。提示词、回复、源码和凭据保留在本机。项目名与主机名按隐私设置处理，公开排行榜可自行选择是否加入。[Cloud 与设备授权](docs/cloud.md) · [安全说明](SECURITY.md)

[账号设置](https://nowcoding.cc/zh-CN/account/settings)里可以写近况、选择时区、关闭实时状态或暂停公开。暂停后，源站不再提供主页、卡片、徽章和公开统计。第三方平台可能暂时保留缓存。七天用量含今天，按账号时区计算。费用只在本机按已知价格估算，缺少价格时会标明覆盖范围。

想贡献一款样式？[查看模板规范与审核流程](docs/card-templates.md)。

## 自托管

使用 `apps/web` 和 Postgres 部署单用户实例。配置 `DATABASE_URL`、`NOWCODING_USERNAME`、`NOWCODING_API_TOKEN` 和 `CRON_SECRET`，再初始化数据库。[部署指南](docs/deploy.md) · [环境变量](docs/env.md)

安装 CLI 后，生成用于上传数据的令牌，将它填入服务配置，再通过 CLI 连接并同步。

```sh
nowcoding gen-token
nowcoding init --endpoint https://your-nowcoding.example
nowcoding sync
```

打开实例的 `/setup` 检查部署状态。主页位于 `/`，卡片位于 `/card.svg`，徽章位于 `/badge/`。

## 开发与贡献

使用 Node.js 20 或更高版本及 pnpm 9。

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
```

- `apps/magpie-plugin` · Magpie 面板和本机服务。[插件开发说明](apps/magpie-plugin/README.md)
- `apps/cli` · 命令行和后台同步。`packages/collector` 和 `packages/parsers` 负责数据采集。
- `apps/cloud` · 托管主页、账号和设备。[Cloud 部署说明](docs/cloud-deploy.md)
- `apps/web` · 单用户 Web 应用。[本地验证说明](docs/local-dev.md)

提交 PR 请参阅[贡献指南](CONTRIBUTING.md)。漏洞报告方式见[安全说明](SECURITY.md)。

## 许可证

[MIT](LICENSE)。项目致谢见 [NOTICE](NOTICE)。
