# NowCoding for Magpie

[在 Magpie 中安装](https://usemagpie.ai/p/magpie-nowcoding) · [卡片样式](https://nowcoding.cc/zh-CN/cards) · [官方仓库](https://github.com/tianpeng-dev/nowcoding)

把你最近的 AI 编程活动变成一张 GitHub 名片。在 Magpie「插件 → 发现」搜索 `nowcoding`，安装 **NowCoding**（`magpie-nowcoding`）。本机预览无需账号。

1. 在 Magpie 侧栏打开 **NowCoding**，选择工具并预览。用量按自然日统计，费用只估算有价格的部分。
2. 在「我的卡片」选择样式，决定公开时连接 GitHub 并确认同步。默认不加入排行榜。
3. 复制 README 代码，或分享公开主页及 1200 × 630 PNG。可以在[账号设置](https://nowcoding.cc/zh-CN/account/settings)写近况、选择时区、隐藏实时状态或暂停展示。

也可以通过终端安装。

```sh
magpie plugin add npm:magpie-nowcoding
```

## 本地开发

```sh
pnpm install --frozen-lockfile
pnpm --filter ./apps/magpie-plugin build
magpie plugin add ./apps/magpie-plugin
```

需要 Magpie 0.1.4079 或更高版本。本机服务默认监听 `127.0.0.1:37481`，可在插件选项中修改端口。设备授权和同步记录与 NowCoding CLI 共用。工具选择保存在 `~/.nowcoding/magpie.json`。仅同步选中的来源，提示词、回复和代码留在本机。暂停公开不会自动停止其他设备的本地采集或同步。

## Magpie 发现机制

Magpie 按 GitHub 仓库的 `magpie-plugin` 主题收录插件，从根目录的 `package.json` 读取包名和页面类型。根包保持私有，名称与 npm 上的 `magpie-nowcoding` 一致，版本和可运行入口由 npm 包提供。只从 `apps/magpie-plugin` 构建和发布插件，保留 `repository.url` 指向本仓库。CLI 仍使用 `nowcoding`。
