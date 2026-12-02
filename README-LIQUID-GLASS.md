# 原生 Liquid Glass 改造说明

本版本将 UIKit 壳改为“原生导航 + 单 WebView 内容”的结构：

- `UINavigationBar` 接管模块入口、页面标题与设置入口。
- `UITabBar` 接管案例、排盘、时点、洞见、我五项主导航。
- `UISheetPresentationController` 承担模块选择；按排盘体系、传统工具、分析与资料分组。
- WebView 通过 `nativeChromeState` 回传活动页与明暗状态，并接收 `firstlight:nativeNavigate` 事件；原有网页导航仅保留为浏览器和测试环境的后备。
- 原生模块 Sheet 末尾保留「全部功能」入口，回到完整网页模块面板；出生资料、出生时间校正、多人对照、深度报告、分享与诊断不会因原生导航而失去入口。
- 原生壳注入 `data-native-chrome=true`，最终 CSS 覆盖会隐藏网页顶部/底部导航，移除内容卡片的过量毛玻璃，只保留弹层的轻量模糊。
- `nativeChromeState.dark` 同步 `body.dark`，原生导航栏/标签栏/Sheet 跟着网页主题切换，不依赖系统外观。

## 构建

1. 使用最新 Xcode 与 iOS SDK 生成工程：`xcodegen generate --spec project.yml`。
2. 在 iOS 26 设备或模拟器上运行，系统的标准导航栏、标签栏和 Sheet 会采用 Liquid Glass 外观；iOS 15–25 自动回退为标准 UIKit Material。
3. 前端改动后运行 `npm run build:console`，不要直接编辑 `www/js/console.js`。

## 构建环境说明

Liquid Glass 是 iOS 26 / Xcode 26 SDK 的 UIKit 外观。用 Xcode 26 构建并在 iOS 26
设备或模拟器运行时，`UINavigationBar`、`UITabBar` 与 `UISheetPresentationController`
自动采用该材质；用旧 SDK 构建时自动回退为标准 UIKit Material，布局与交互不变。
本仓库 CI 的 macOS runner 若未安装 Xcode 26，产出的 IPA 是回退外观，需要在本地
用 Xcode 26 重新构建才能看到原生 Liquid Glass。

## 验证

```sh
npm test
node --test --test-concurrency=1 test/native-chrome.test.mjs
```

真机应至少验证：首屏、五个 Tab、模块 Sheet、深色模式、动态字体、系统“减少动态效果”、键盘弹出，以及从模块 Sheet 进入每个排盘体系后的标题和选中态同步。
