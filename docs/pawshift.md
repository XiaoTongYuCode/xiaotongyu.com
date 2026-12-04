# 更新 PawShift 下载页

应用源码和安装包由 [PawShift](https://github.com/XiaoTongYuCode/PawShift) 仓库维护。网站固定到一个核验过的 Release，下载按钮、Agent 指南和搜索引擎看到同一版本。已安装的客户端需要另行升级。

## 发布应用

在应用仓库构建并检查正式包，完成 Mac 签名、公证和安装测试。当前 push 工作流只生成临时测试产物。把三个正式安装包和同次构建的 SHA256SUMS.txt 一起发布到公开的 GitHub Release。标签采用 v 加版本号，文件名沿用以下格式。

- PawShift-VERSION-macOS-arm64.dmg
- PawShift-VERSION-macOS-x64.dmg
- PawShift-VERSION-Windows-x64-setup.exe

每行校验值采用 SHA-256、两个空格、文件名。保留旧版本文件，方便回滚。

## 同步网站

在网站仓库执行以下命令，将示例版本换成实际发布版本。

```sh
npm run pawshift:update -- 1.0.35 --same-signing-and-requirements
```

参数表示维护者已确认本次签名、公证、系统要求和安装方式与站内说明一致。目前为 macOS 13+、两款 Mac 包均通过公证、Windows 10/11 x64 包未签名。情况变化时同步修订 release.json、安装指南、页面说明、llms.txt 和脚本中的结构化数据。脚本通过匿名 HTTPS 读取 Release 并逐包核对 SHA-256。校验使用同一 Release 的摘要，发布者身份和签名由维护者另行验证。

检查 public/pawshift 下的改动，提交并推送网站生产分支。部署完成后运行以下检查，确认访客能从正式页面取得三个匹配的文件。

```sh
npm run test:pawshift -- https://www.xiaotongyu.com/pawshift
```

本地预览可用默认地址 localhost:3107。更新失败时先检查标签、公开状态、文件名和摘要。需要回滚时用旧版本号重新同步并部署。
