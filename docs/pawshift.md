# 更新 PawShift 下载页

应用源码和安装包由 [PawShift](https://github.com/XiaoTongYuCode/PawShift) 仓库维护。网站固定到一个核验过的 Release，下载按钮、Agent 指南和搜索引擎看到同一版本。已安装的客户端需要另行升级。

## 发布应用

在已配置签名和公证的 Mac 上，从 PawShift 仓库运行 `npm run release -- X.Y.Z`。发布工具负责创建版本标签、等待构建、核验安装包并发布 GitHub Release，然后在本站 main 分支更新下载数据，等待部署并从官网复验。操作说明见 [发布指南](https://github.com/XiaoTongYuCode/PawShift/blob/main/docs/release.md)。

官网试玩、作品页和介绍文案由编辑单独维护。同步会保留页面已有的结构化描述和功能列表，只更新版本与下载字段。

- PawShift-VERSION-macOS-arm64.dmg
- PawShift-VERSION-macOS-x64.dmg
- PawShift-VERSION-Windows-x64-setup.exe

每行校验值采用 SHA-256、两个空格、文件名。保留旧版本文件，方便回滚。

## 单独同步网站或恢复旧版

在网站仓库执行以下命令，将示例版本换成实际发布版本。

```sh
npm run pawshift:update -- X.Y.Z --same-signing-and-requirements
```

参数表示维护者已确认本次签名、公证、系统要求和安装方式与站内说明一致。目前为 macOS 13+、两款 Mac 包均通过公证、Windows 10/11 x64 包未签名。情况变化时同步修订 release.json、安装指南、页面说明、llms.txt 和脚本中的结构化数据。脚本通过匿名 HTTPS 读取 Release 并逐包核对 SHA-256。校验使用同一 Release 的摘要，发布者身份和签名由维护者另行验证。

检查 public/pawshift 下的改动，提交并推送网站生产分支。部署完成后运行以下检查，确认访客能从正式页面取得三个匹配的文件。

```sh
npm run test:pawshift -- https://www.xiaotongyu.com/pawshift
```

本地预览可用默认地址 localhost:3107。更新失败时先检查标签、公开状态、文件名和摘要。需要回滚时用旧版本号重新同步并部署。

## 更新网页试玩

默认的鼠标伙伴直接运行 PawShift 的 Swift 动作、骨骼和物理逻辑。浏览器中的 Canvas 负责绘图，输入只来自玩耍区。打字猫保留在海岸场景中。切换模式、离开首屏或打开下载面板都会停止玩耍区的时钟。

静态文件随网站发布。日常 Next.js 构建直接复用 `public/pawshift/play`。更新动作或皮肤时，使用 PawShift 源码和同一版本的 Mac 构建重新生成。当前来源为 [PawShift v1.1.8](https://github.com/XiaoTongYuCode/PawShift/tree/v1.1.8)。在网站仓库安装依赖，使用配套版本的 [Swift 工具链及 WebAssembly SDK](https://www.swift.org/documentation/articles/wasm-getting-started.html)（本次为 6.3.3）。将 SDK 变量指向包含 WASI.sdk 和 swift.xctoolchain 的目录。

```sh
export WASM_SDK=/path/to/wasm32-unknown-wasip1
APP=/path/to/PawShift
python3 scripts/pawshift-web/build.py "$APP" "$APP/dist/PawShift-darwin-arm64/PawShift.app/Contents/Resources/PawMotion"
node --test tests/pawshift-play.test.mjs tests/pawshift-release.test.mjs
```

左上角的头像图集直接使用工作台内置的头像及其默认取景。单独更新时可运行 `node scripts/pawshift-web/assets.cjs "$APP" --portraits public/pawshift/play`。构建脚本的第二个参数传 `-` 可复用现有动作图集。脚本在临时目录适配原生渲染接口，生成压缩的 WebAssembly、动作清单和每种外观的 WebP 图集。同步保留应用许可文件。更新后用宽屏与触屏检查横向动作栏、移动水碗、自由活动、打字响应以及下载对话框。
