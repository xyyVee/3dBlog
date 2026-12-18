---
name: island-blog
description: 为双岛三维博客的 Fork 创建个人站点，或用作者提供的素材更新一套现有站点的品牌、场景清单、宠物模型和音效、Markdown 正文与译稿。适用于本仓库的内容定制和本地预览。
---

# 定制双岛博客

从含 `scripts/init.mjs` 的项目根目录运行 Node.js 24。区分作者的站点目录和引擎目录。下文示例把站点放在 `../my-island`，构建输出另放在 `../my-island-build`。以作者实际路径为准。

## 1. 新建或打开站点

已有站点直接读取其 `site.config.json` 和 `content/manifest.json`。新建时使用未占用的路径，替换下列示例站名和作者。只有作者明确指定 GitHub 仓库时才追加 `--repo owner/repo`。

```sh
node scripts/init.mjs ../my-island --name '风从海上来' --author '林舟'
```

新站从 `examples/starter/` 取三篇虚构示例。它们用于跑通场景。不要把示例当作作者经历，也不要从引擎根目录复制原站的正文、链接、个人模型或反馈库。

## 2. 配置品牌

核对站名、署名、`signText` 山牌、`shortName` 短标、`armMark` 机械臂印字和语言。保留中文原稿，按需增加英文、日文或韩文。作者未指定仓库时保留 `githubRepository: null`。模板默认使用三只轻量宠物。自选 GLB 无需启用 `features.personalPets`。反馈默认关闭，开启前核对同源反馈服务。

## 3. 把文章放进场景

可直接改写示例文章。新增条目使用稳定的小写英文、数字、短横线 ID。在站点的 `content/<id>/zh.md` 保存正文，在 `content/manifest.json` 安排场景与位置。示例清单项如下。

```json
{"id":"sea-log","scene":"library","type":"idea","slot":1,"no":"02"}
```

| 场景 | 常见类型 | slot |
| --- | --- | --- |
| 码头 harbor | product、lab | -1、0、1 |
| 书屋 library | log、tech、idea | 从 0 开始 |
| 别墅 villa | diary、album、comic | 0 至 4 |

同场景位置不可重复。新文章沿用普通 Markdown 阅读方式。只有已有交互程序时才设置 `interactive`。各场景至少保留一个已发布条目。资料不足时保留明确标注的示例供本地检查，并向作者指出尚未替换的内容。

## 4. 写稿与校对

从作者提供的事实中提炼标题与摘要。未经确认的新稿标为草稿。日期取自原稿或作者指定日期。以下是格式示例。

```markdown
---
title: "海边的一天"
date: "2026-03-15"
summary: "记录一次清晨散步。"
published: false
---

## 清晨

这里替换为作者的正文。
```

按需在同一目录补 `en.md`、`ja.md` 或 `ko.md`。译稿同样需要两行 `---` 包住单独的 `published` 字段。替换示例后移除或停用不对应的译稿。只有允许公开的稿件才写 `published: true`。密钥、私人档案和未授权原图留在公开构建范围之外。

## 5. 按需更换宠物

只在作者要求换宠物时读取站点的 `pets/manifest.json` 和[宠物定制说明](../../docs/宠物定制.md)。`maine` 是别墅左猫，`silver` 是右猫，`collie` 是户外狗。保留未指定位置及其文件。按需调整名字、尺寸、朝向、声音与可见性。

```sh
node scripts/studio.mjs --site ../my-island --port 3231
```

使用[本机预览](http://127.0.0.1:3231/)查看作者提供的模型和录音。优先预览，按作者要求保存。手工替换前先备份，使用 `pets/<位置>/model.glb` 和 `pets/<位置>/sound.mp3`。按文件内实际动作名映射 `clips`，不承诺静态模型能复现原版动作。检查地面接触、镜头范围、遮挡、点击与音效。缺少文件时保留原设置，说明还缺什么。

## 6. 构建和预览

```sh
node scripts/build.mjs --site ../my-island --out ../my-island-build
node scripts/serve.mjs --root ../my-island-build/web --port 3228
```

检查 [首页](http://127.0.0.1:3228/)、[灯塔书屋](http://127.0.0.1:3228/desk) 和 [别墅](http://127.0.0.1:3228/villa)。逐项核对场景点击、文章、署名、外链及小屏布局。搜索生成的网页和离线包，验证草稿、未授权素材、旧作者信息与未使用的译文没有混入。

## 7. 交付

给出站点目录、改动清单、实际验证结果、仍为示例的条目和本地预览链接。原稿和配置是后续维护入口。将外部发布与本地定制分开，仅按作者授权操作。
