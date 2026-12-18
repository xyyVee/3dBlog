# 双岛博客

把作品放进港口的集装箱，把长文放上灯塔的书架，把生活片段夹在别墅的照片墙上。读者可以在海湾里自己找，也可以用链接直达某一篇文章。

## 打开当前站点

在根目录使用 Node.js 24 执行。代码和文章修改后，重新运行构建命令并刷新页面。

```sh
node scripts/build.mjs
node scripts/serve.mjs --port 3228
```

进入[双岛](http://127.0.0.1:3228/)或[直接去别墅](http://127.0.0.1:3228/villa)。无需网络时可双击 `dist/offline/index.html`。若已有预览在运行，沿用该预览或为另一站指定不同端口。

## 定制两只猫和一只狗

```sh
node scripts/studio.mjs --port 3231
```

打开[本机宠物定制页](http://127.0.0.1:3231/)。三只宠物可分别替换模型、调整大小和朝向、改名、换叫声或隐藏。预览时不改站点文件。保存到本机后，重新构建并刷新博客。独立站点在命令末尾加 `--site ../demo`，换成自己的目录。

## 在本地看示例

在项目根目录用 Node.js 24 执行。下面的命令读取三篇虚构示例，并将产物写到单独的目录。

```sh
node scripts/build.mjs --site examples/starter --out dist/example
node scripts/serve.mjs --root dist/example/web --port 3229
```

打开[海湾首页](http://127.0.0.1:3229/)，试试[直达第一篇文章](http://127.0.0.1:3229/posts/first-light)和[纯阅读页](http://127.0.0.1:3229/read/first-light.html)。按 Ctrl+C 停止预览。

## 按目的阅读

| 想做什么 | 从哪里开始 |
| --- | --- |
| 用自己的名字和文章做一套博客 | [Fork 与 AI 定制](docs/Fork与AI定制.md) |
| 换猫狗模型、配置动作和音效、恢复旧版 | [宠物定制](docs/宠物定制.md) |
| 修改文章、加一篇译文、撤下旧稿 | [内容更新](docs/内容更新.md) |
| 预览、部署、切回旧版 | [部署与回滚](docs/部署与回滚.md) |
| 了解可复用的设计，准备贡献代码 | [开源贡献](docs/开源贡献.md) |

站名和开关在站点目录的 `site.config.json`，正文和位置在 `content/`，宠物配置和自选素材在 `pets/`。三维场景和阅读器在 `src/`，构建与预览命令在 `scripts/`。修改原稿后重新构建，直接改 `dist/` 会在下次构建时丢失。

可选的 [AI 定制说明](skills/island-blog/SKILL.md)供写作和本地预览使用。手动修改同样可行，构建无需 AI 密钥。公开或再分发前请核对[许可和素材范围](docs/开源贡献.md#许可和素材范围)。
