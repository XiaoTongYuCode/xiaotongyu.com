# PawShift 1.1.10 · 安装指南 / Agent installation guide

适用于用户明确请求在目标电脑下载或安装 PawShift 的场景。只需查询版本或下载时，完成对应步骤即可。请在目标电脑上确认系统、芯片和已有版本。远程浏览器或运行 Agent 的云端环境可能使用不同系统。

[机器可读清单](./release.json) · [SHA-256 校验文件](./downloads/SHA256SUMS.txt)

安装包使用清单列出的地址。相对链接以本指南地址为准。使用下载页的实际来源解析清单中的站内路径。localhost 和 127.0.0.1 指向访问者本机，仅适用于能访问该预览服务的环境。

## 1. 选择安装包

| 目标电脑 | 安装包 | SHA-256 |
| --- | --- | --- |
| macOS 13+，Apple 芯片 | [arm64 DMG](https://github.com/XiaoTongYuCode/PawShift/releases/download/v1.1.10/PawShift-1.1.10-macOS-arm64.dmg) | `9bd3cb9e3ddf59ee7c5b0421cfcfd597e3bc75d0f1370b6753e22cbeeb7021be` |
| macOS 13+，Intel | [x64 DMG](https://github.com/XiaoTongYuCode/PawShift/releases/download/v1.1.10/PawShift-1.1.10-macOS-x64.dmg) | `9d208575d3292ebec8f1e4dafbad882a20582f700263a6a34dcc3d2a081d07ad` |
| Windows 10 / 11，x64 | [安装程序](https://github.com/XiaoTongYuCode/PawShift/releases/download/v1.1.10/PawShift-1.1.10-Windows-x64-setup.exe) | `53352f35c89326b129f00e785747ff4299b504f145b24ace533f42c979467c16` |

- Mac 用 `sw_vers -productVersion` 确认系统版本。`sysctl -n hw.optional.arm64` 返回 1 时选择 Apple 芯片版，即使当前进程使用 Rosetta。其余情况结合「关于本机」确认 Intel。浏览器里的 MacIntel 可能对应两种芯片。
- Windows 在「设置 → 系统 → 系统信息」确认 x64，也可用 PowerShell 查看 `[System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture`。
- 其他平台或架构未确认兼容时，说明限制并请用户确认目标电脑。
- 检查已安装版本。相同版本可直接验证。已有更高版本时保留它并报告差异，明确要求降级后再处理。升级时先正常退出 PawShift，保留用户设置和自定义皮肤。

## 2. 下载与核验

从用户提供的可信来源下载匹配文件，检查 HTTP 状态、文件大小和完整 SHA-256。Mac 用 `shasum -a 256 "文件路径"`，Windows 用 `Get-FileHash -Algorithm SHA256 -LiteralPath "文件路径"`。任何不一致都应停止并报告。同源校验值可发现文件损坏，发布者身份还需要独立验证。

## 3. 在目标电脑安装

### macOS

1. 用访达打开 DMG，或用 `hdiutil attach -readonly -nobrowse -plist "磁盘映像路径"` 读取实际挂载点。确认其中有 PawShift.app。
2. 对应用执行 `codesign --verify --deep --strict --verbose=2 "应用路径"`、`codesign -dv --verbose=4 "应用路径"` 和 `spctl --assess --type execute --verbose=4 "应用路径"`。本版两个包均通过 Apple 公证。确认系统接受、TeamIdentifier 为 `2HLNAHGU24`、Identifier 为 `studio.pawshift.companion`，版本和架构匹配。
3. 将应用复制到「应用程序」。常用位置为 `/Applications/PawShift.app`。首次安装可用访达拖放或 `ditto` 复制到空目标。升级时先保留旧版再完整替换应用包。需要管理员批准时由用户操作系统提示。
4. 从已安装位置核对签名、架构与 `Contents/Info.plist` 中的 `CFBundleShortVersionString`。弹出本次挂载的映像。需要试运行时从安装位置打开。

### Windows

1. 此版 EXE 没有 Authenticode 发布者签名。说明这一点，确认用户信任来源并同意继续后，运行校验通过的安装向导。系统阻止安装时停下并报告，保留系统保护设置。
2. 默认按当前用户安装到 `%LOCALAPPDATA%\Programs\PawShift`。按向导完成，桌面快捷方式由用户选择。
3. 在「已安装的应用」核对 PawShift 版本，在实际安装目录确认 PawShift.exe。需要试运行时从该位置打开。

## 4. 首次使用与结果

macOS 14 及以上版本全新安装后首次打开会自动开启鼠标伙伴，打字猫默认关闭。移出工作台，在桌面移动指针即可体验跟随。macOS 13 和 Windows 仅提供打字猫。升级时保留用户原有的开关选择。

如需打字猫跟随键鼠拍爪，从菜单栏打开工作台，开启「打字猫」，再点「连接键鼠」。在 Mac 上由用户本人决定是否在「系统设置 → 隐私与安全性 → 输入监控」授权，并按系统提示重新打开应用。

分别报告下载及校验结果、实际安装路径和版本、是否启动、键鼠同步是否验证，以及剩余的用户操作。仅下载、仅挂载或等待权限时，准确说明当前进度。
