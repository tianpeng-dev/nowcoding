# NowCoding 卡片样式商店

在 Cloud 的「卡片样式」页面预览已上架的样式。输入拥有公开主页的 GitHub 用户名后，选择「使用此样式」。主页链接、README Markdown 和 PNG 会采用同一个样式。样式由链接中的 `?style=blueprint` 保存，可以为同一账号分享多个样式。

GitHub README 使用图片外层的 Markdown 链接跳转到官方仓库。直接打开 SVG 时，卡片底部的仓库地址也可点击。X、LinkedIn 和 Facebook 可分享公开主页链接。公开主页提供 1200 × 630 PNG 作为社交预览，也可将 PNG 下载后发到支持图片上传的平台。社交平台会独立缓存预览。

## 提交

1. Fork 本仓库。复制 `packages/badge/src/templates/blueprint.json` 为同目录下的新文件。将文件名和 `id` 设为唯一的小写标识符，填写中英文名称、说明和 GitHub 作者名。提交者需要有权以 MIT 授权其中的内容。
2. 在 `packages/badge/src/templates.ts` 导入新文件并加入 `templates` 数组。保留已经发布的样式标识符，使现有外链继续可用。
3. 使用下方命令检查模板并启动 Cloud。打开 `/cards` 查看示例，检查长用户名、缺少费用或模型、零用量和窄屏布局。

```sh
pnpm test packages/badge/tests/templates.test.ts
pnpm --filter @nowcoding/cloud dev
```

4. 向 `main` 提交 GitHub PR。在描述中说明样式、授权和本地预览结果。维护者检查 SVG、可读性和授权，查看 CI 后合并。合并后的 Cloud 部署会自动包含该样式，自托管构建使用同一份目录。

[提交 GitHub PR](https://github.com/tianpeng-dev/nowcoding/compare)

## 模板约定

- `svg` 是 SVG 源码的逐行数组。根元素使用 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 330">`。`background` 和 `footerColor` 使用十六进制颜色，底部 25 像素由 NowCoding 渲染仓库链接。
- 允许 `g`、`rect`、`circle`、`line`、`polyline`、`polygon`、`path`、`text`、`tspan` 及其白名单属性。通过几何形状、颜色和静态字体排版自定义外观。文件大小最多 12 KB，元素最多 96 个。
- 在文字元素内使用 `{{name}}`、`{{tokens}}` 和 `{{period}}`。可选字段包括 `{{handle}}`、`{{cost}}`、`{{model}}`、`{{streak}}`、`{{status}}`、`{{note}}` 和 `{{active}}`。`note` 优先显示用户主动填写的近况，`active` 显示活跃天数。Cloud 不公开费用，`cost` 留空。关闭实时状态后不输出当前工具或时间。
- 渲染器重建白名单内的元素及属性，并转义动态文本。样式不包含脚本、CSS、动画、网络资源或自定义跳转。GitHub 审核与 CI 共同检查提交。
