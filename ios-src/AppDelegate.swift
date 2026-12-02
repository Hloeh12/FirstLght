import UIKit
import WebKit
import UserNotifications
import CoreLocation

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        let vc = NativeChromeViewController()
        window?.rootViewController = vc
        UNUserNotificationCenter.current().delegate = vc.webController
        window?.makeKeyAndVisible()
        return true
    }
}

private final class NativeChromeViewController: UIViewController, UITabBarDelegate {
    let webController = WebViewController()
    private let navigationBar = UINavigationBar()
    private let tabBar = UITabBar()
    private var isDark = false
    // 单页 WebView 没有 UIKit 的返回栈，系统左缘返回手势不会触发。
    // 自己接一层屏幕左缘拖拽，交给网页决定退什么（关弹层 / 回上一个标签）。
    private lazy var backSwipe: UIScreenEdgePanGestureRecognizer = {
        let gesture = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handleBackSwipe(_:)))
        gesture.edges = .left
        return gesture
    }()
    private let tabs = [
        ("cases", "案例", "tray.full"),
        ("chart", "排盘", "square.grid.2x2"),
        ("period", "时点", "clock"),
        ("insights", "洞见", "eye"),
        ("me", "我", "person")
    ]

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        configureNavigation()
        configureTabBar()
        addChild(webController)
        webController.view.translatesAutoresizingMaskIntoConstraints = false
        // 内容必须铺到导航栏和标签栏下面，玻璃才有东西可折射。
        // 之前 WebView 夹在两条 bar 之间，bar 后面只有纯色 systemBackground，
        // 即使系统给了 Liquid Glass，看起来也还是一块不透明白条。
        view.insertSubview(webController.view, at: 0)
        webController.didMove(toParent: self)
        view.bringSubviewToFront(navigationBar)
        view.bringSubviewToFront(tabBar)
        NSLayoutConstraint.activate([
            navigationBar.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            navigationBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            navigationBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webController.view.topAnchor.constraint(equalTo: view.topAnchor),
            webController.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webController.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webController.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            tabBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            tabBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            tabBar.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            // iOS 26 的浮动标签栏比旧版 49pt 高；58 会把图标和文字压扁。
            tabBar.heightAnchor.constraint(equalToConstant: 64)
        ])
        webController.chromeStateHandler = { [weak self] state in self?.applyChromeState(state) }
        view.addGestureRecognizer(backSwipe)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // 网页内容铺在 bar 下面，必须把两条 bar 的真实高度（含安全区）交给 CSS，
        // 否则状态栏高度在 WKWebView 里可能读出 0，内容会钻到导航栏图标底下。
        let top = navigationBar.frame.maxY
        let bottom = tabBar.isHidden ? 0 : max(0, view.bounds.height - tabBar.frame.minY)
        webController.setNativeChromeInsets(top: top, bottom: bottom)
    }

    /// 品牌紫。系统默认 tint 是蓝色，会在 Liquid Glass 下给导航栏/标签栏
    /// 和滚动边缘染出一道蓝线，与全局紫色调冲突。
    private static func brandTint(dark: Bool) -> UIColor {
        dark ? UIColor(red: 0.80, green: 0.70, blue: 0.96, alpha: 1)
             : UIColor(red: 0.42, green: 0.25, blue: 0.72, alpha: 1)
    }

    private func configureNavigation() {
        navigationBar.translatesAutoresizingMaskIntoConstraints = false
        // 不设置 UINavigationBarAppearance / backgroundColor：iOS 26 的 Liquid Glass
        // 是系统默认材质，任何自定义 bar appearance 都会把玻璃换成不透明材质。
        // tintColor 只染色不改材质，用来把系统蓝换成品牌紫。
        navigationBar.tintColor = Self.brandTint(dark: false)
        let item = UINavigationItem(title: "星谕")
        item.leftBarButtonItem = UIBarButtonItem(image: UIImage(systemName: "square.grid.2x2"), style: .plain, target: self, action: #selector(showModules))
        item.rightBarButtonItem = UIBarButtonItem(image: UIImage(systemName: "slider.horizontal.3"), style: .plain, target: self, action: #selector(openSettings))
        navigationBar.setItems([item], animated: false)
        view.addSubview(navigationBar)
    }

    private func configureTabBar() {
        tabBar.translatesAutoresizingMaskIntoConstraints = false
        tabBar.delegate = self
        tabBar.items = tabs.map { UITabBarItem(title: $0.1, image: UIImage(systemName: $0.2), tag: 0) }
        tabBar.selectedItem = tabBar.items?[1]
        tabBar.tintColor = Self.brandTint(dark: false)
        // 同样不设置 UITabBarAppearance：iOS 26 默认就是 Liquid Glass 标签栏。
        view.addSubview(tabBar)
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        guard let index = tabBar.items?.firstIndex(of: item), tabs.indices.contains(index) else { return }
        webController.performNativeAction(["tab": tabs[index].0])
    }

    @objc private func openSettings() { webController.performNativeAction(["action": "settings"]) }

    // 左缘拖拽：跟手给一点位移反馈，松手后由网页决定是否消费这次返回。
    @objc private func handleBackSwipe(_ gesture: UIScreenEdgePanGestureRecognizer) {
        let translation = max(0, gesture.translation(in: view).x)
        switch gesture.state {
        case .changed:
            webController.view.transform = CGAffineTransform(
                translationX: min(translation * 0.28, 64), y: 0)
        case .ended, .cancelled, .failed:
            let shouldGoBack = translation > 64 || gesture.velocity(in: view).x > 520
            if shouldGoBack {
                webController.triggerNativeBack { handled in
                    if handled { UIImpactFeedbackGenerator(style: .soft).impactOccurred() }
                }
            }
            UIView.animate(withDuration: 0.22, delay: 0, options: [.curveEaseOut]) {
                self.webController.view.transform = .identity
            }
        default:
            break
        }
    }

    @objc private func showModules() {
        let controller = ModuleSheetController { [weak self] destination in
            self?.webController.performNativeAction(destination)
        }
        let navigation = UINavigationController(rootViewController: controller)
        navigation.overrideUserInterfaceStyle = isDark ? .dark : .light
        navigation.modalPresentationStyle = .pageSheet
        if let sheet = navigation.sheetPresentationController {
            sheet.detents = [.medium(), .large()]
            sheet.prefersGrabberVisible = true
            sheet.preferredCornerRadius = 28
        }
        present(navigation, animated: true)
    }

    private func applyChromeState(_ state: [String: Any]) {
        // 网页里的 xy:appearance 可以独立于系统设置；UIKit 外壳必须跟着一起切，
        // 否则深色网页夹在浅色导航栏/标签栏之间，Liquid Glass 也会是浅色材质。
        let dark = state["dark"] as? Bool ?? false
        if dark != isDark {
            isDark = dark
            let style: UIUserInterfaceStyle = dark ? .dark : .light
            overrideUserInterfaceStyle = style
            navigationBar.overrideUserInterfaceStyle = style
            tabBar.overrideUserInterfaceStyle = style
            navigationBar.tintColor = Self.brandTint(dark: dark)
            tabBar.tintColor = Self.brandTint(dark: dark)
            setNeedsStatusBarAppearanceUpdate()
        }
        navigationBar.topItem?.title = state["title"] as? String ?? "星谕"
        // 网页 bottom sheet / 报告抽屉打开时收起标签栏，避免原生 Tab 压住表单。
        let hideTab = state["modal"] as? Bool ?? false
        if tabBar.isHidden != hideTab {
            tabBar.isHidden = hideTab
            view.setNeedsLayout()
        }
        guard let tab = state["tab"] as? String, let index = tabs.firstIndex(where: { $0.0 == tab }) else { return }
        tabBar.selectedItem = tabBar.items?[index]
    }
}

private final class ModuleSheetController: UITableViewController {
    private struct Destination { let title: String; let subtitle: String; let action: [String: String] }
    private let sections: [(String, [Destination])] = [
        ("排盘体系", [
            Destination(title: "四柱八字", subtitle: "格局、运程与用神", action: ["system": "bazi"]),
            Destination(title: "紫微斗数", subtitle: "十二宫与四化", action: ["system": "ziwei"]),
            Destination(title: "西洋占星", subtitle: "本命盘与行运", action: ["system": "west"]),
            Destination(title: "印度占星", subtitle: "分盘与大运", action: ["system": "vedic"])
        ]),
        ("传统工具", [
            Destination(title: "万年历择日", subtitle: "日期与时辰参考", action: ["system": "calendar"]),
            Destination(title: "七政四余", subtitle: "传统星命", action: ["system": "qizheng"]),
            Destination(title: "易经推命", subtitle: "卦象分析", action: ["system": "yijing"]),
            Destination(title: "六爻纳甲", subtitle: "起卦与解读", action: ["system": "liuyao"])
        ]),
        ("分析与资料", [
            Destination(title: "双人合盘", subtitle: "关系与共振", action: ["system": "synastry"]),
            Destination(title: "案例库", subtitle: "管理出生资料", action: ["tab": "cases"]),
            Destination(title: "时点", subtitle: "阶段与时间窗口", action: ["tab": "period"]),
            Destination(title: "洞见", subtitle: "查看深度解读", action: ["tab": "insights"]),
            // 原生 Sheet 只列高频入口；完整模块面板仍由网页提供，
            // 否则出生资料、校正、多人对照、报告、分享与诊断会失去入口。
            Destination(title: "全部功能", subtitle: "出生资料、校正、报告与诊断", action: ["panel": "modules"])
        ])
    ]
    private let onSelect: ([String: String]) -> Void

    init(onSelect: @escaping ([String: String]) -> Void) {
        self.onSelect = onSelect
        super.init(style: .insetGrouped)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "模块"
        tableView.register(UITableViewCell.self, forCellReuseIdentifier: "module")
    }

    override func numberOfSections(in tableView: UITableView) -> Int { sections.count }
    override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int { sections[section].1.count }
    override func tableView(_ tableView: UITableView, titleForHeaderInSection section: Int) -> String? { sections[section].0 }

    override func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: "module", for: indexPath)
        let destination = sections[indexPath.section].1[indexPath.row]
        var content = UIListContentConfiguration.subtitleCell()
        content.text = destination.title
        content.secondaryText = destination.subtitle
        content.image = UIImage(systemName: "sparkles")
        cell.contentConfiguration = content
        cell.accessoryType = .disclosureIndicator
        return cell
    }

    override func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        let action = sections[indexPath.section].1[indexPath.row].action
        // 先收起原生 Sheet，再打开网页弹层；否则网页 Sheet 会叠在原生 Sheet 后面，
        // 出现「模块」标题残影，看起来像两个弹层卡在一起。
        dismiss(animated: true) { [onSelect] in onSelect(action) }
    }
}

class WebViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate, CLLocationManagerDelegate {
    private var exportedFile: URL?
    private var locationManager: CLLocationManager?
    private var locationToken: Int?
    private var requestingLocation = false
    private var webView: WKWebView!
    private var statusView: UIView?
    private var didInitialLoad = false
    private var zoomGuard: Timer?
    private let appURL = URL(string: "firstlight://bundle/")!
    var chromeStateHandler: (([String: Any]) -> Void)?
    private var nativeTopInset: CGFloat = 0
    private var nativeBottomInset: CGFloat = 0

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 247/255, green: 247/255, blue: 251/255, alpha: 1.0)
        overrideUserInterfaceStyle = .light
        setupWebView()
        // 不在 viewDidLoad 里加载：纯代码 VC 的 view.bounds 此时常为 0×0，
        // WKWebView 会按错误视口渲染首帧（放大/裁切），重进后 frame 正确才恢复。
        // 改为等 viewDidLayoutSubviews 拿到真实尺寸后再加载，并加超时兜底。
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            self?.loadIfNeeded()
        }
    }

    // 首次布局完成后 webView 才有与屏幕一致的 frame，此时加载避免首帧按错误视口排版。
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        loadIfNeeded()
    }

    // 原生 bar 的真实高度由父控制器算好；网页用它设置 CSS 变量，
    // 避免依赖 WKWebView 里可能为 0 的 env(safe-area-inset-top)。
    func setNativeChromeInsets(top: CGFloat, bottom: CGFloat) {
        guard abs(top - nativeTopInset) > 0.5 || abs(bottom - nativeBottomInset) > 0.5 else { return }
        nativeTopInset = top
        nativeBottomInset = bottom
        applyNativeChromeInsets()
    }

    /// 把返回手势交给网页执行：网页按「关弹层 → 回上一标签 → 回本命盘」的顺序处理，
    /// 返回 false 表示已到根页，原生不消费这次手势，避免误退出。
    func triggerNativeBack(completion: @escaping (Bool) -> Void) {
        guard webView != nil else { completion(false); return }
        webView.evaluateJavaScript("window.__FL_NATIVE_BACK__?window.__FL_NATIVE_BACK__():false") { value, _ in
            if let number = value as? NSNumber { completion(number.boolValue) }
            else { completion((value as? Bool) ?? false) }
        }
    }

    private func applyNativeChromeInsets() {
        guard didInitialLoad, webView != nil else { return }
        let top = max(0, Int(nativeTopInset.rounded()))
        let bottom = max(0, Int(nativeBottomInset.rounded()))
        webView.evaluateJavaScript(
            "document.documentElement.style.setProperty('--native-top','\(top)px');" +
            "document.documentElement.style.setProperty('--native-bottom','\(bottom)px');"
        )
    }

    private func loadIfNeeded() {
        guard !didInitialLoad, webView.bounds.width > 0, webView.bounds.height > 0 else { return }
        didInitialLoad = true
        loadContent()
    }

    private func setupWebView() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        // viewport 修正必须在 configuration 阶段作为 WKUserScript 注入：WKWebView 初始化后再 add 不生效。
        // 只锁定初始/最小缩放为 1，不设最大缩放上限、不关闭手势缩放，
        // 保留双指放大查看的无障碍能力。
        let viewportScript = WKUserScript(source:
            "var m=document.querySelector('meta[name=viewport]');if(m){m.setAttribute('content','width=device-width,initial-scale=1,minimum-scale=1,viewport-fit=cover');}",
            injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        config.userContentController.addUserScript(viewportScript)
        // 首屏视口快照：在文档最早时刻记录 innerWidth/scale，供诊断包对比「首帧 vs 当前」，
        // 定位冷启动首屏是否按错误视口排版。仅采样，不改变页面行为。
        let bootProbe = WKUserScript(source:
            "(function(){var s=function(t){var v=window.visualViewport||{};return {tag:t,iw:innerWidth,ih:innerHeight,cw:document.documentElement&&document.documentElement.clientWidth,sw:screen.width,scale:v.scale,vvw:v.width,vvh:v.height,ol:v.offsetLeft};};window.__FL_BOOT__={start:s('start'),marks:[]};var push=function(t){var b=window.__FL_BOOT__;if(b&&b.marks.length<24)b.marks.push(s(t));};document.addEventListener('DOMContentLoaded',function(){push('dom');});window.addEventListener('load',function(){push('load');});try{var v=window.visualViewport;if(v&&v.addEventListener){var n=0;v.addEventListener('resize',function(){if(Math.abs(v.scale-1)>0.001)push('vv-'+(++n));});}}catch(e){}})();",
            injectionTime: .atDocumentStart, forMainFrameOnly: true)
        config.userContentController.addUserScript(bootProbe)
        config.setURLSchemeHandler(LocalResources(), forURLScheme: "firstlight")
        config.userContentController.add(self, name: "shareChart")
        config.userContentController.add(self, name: "caseReminder")
        config.userContentController.add(self, name: "findLocation")
        config.userContentController.add(self, name: "caseBackup")
        config.userContentController.add(self, name: "shareDocument")
        config.userContentController.add(self, name: "exportPdf")
        config.userContentController.add(self, name: "interactionHaptic")
        config.userContentController.add(self, name: "copyDiagnostics")
        config.userContentController.add(self, name: "nativeChromeState")
        config.userContentController.addUserScript(WKUserScript(source: "document.documentElement.dataset.nativeChrome='true';", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.preferences.javaScriptEnabled = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        webView.scrollView.alwaysBounceHorizontal = false
        webView.scrollView.isDirectionalLockEnabled = true
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // 根因硬锁：setZoomScale(1.0) 只是一次性赋值，系统/手势可在之后把 zoomScale 改成非 1。
        // 真机诊断实测加载后 zoomScale=1.0659、innerWidth=413、offsetLeft=14（页被放大且右侧裁切）。
        // 把 min/max 范围本身锁为 1，zoomScale 在物理上不可能再偏离 1，这是唯一根治手段。
        webView.scrollView.minimumZoomScale = 1.0
        webView.scrollView.maximumZoomScale = 1.0
        // 首屏在拿到正确 frame、渲染出第一帧前保持隐藏，杜绝任何错误视口的瞬态被看到。
        webView.alpha = 0
        // 免疫 iOS「显示缩放/大字体」：锁定页面缩放为 1x，避免 WebView 被系统放大后右侧内容被裁切
        resetPageZoom()

        view.addSubview(webView)
    }

    // WKWebView 有两套缩放：pageZoom(CSS 页面缩放) 与 scrollView.zoomScale(visual viewport)。
    // 关键：min/max 范围锁为 1 是根治点；setZoomScale 只是把当前值复位，二者缺一不可 ——
    // 只复位当前值而不锁范围，系统/手势随时可再改（真机抓到 1.0659 导致放大裁切）。
    private func applyZoomLock() {
        let sv = webView.scrollView
        if sv.minimumZoomScale != 1.0 { sv.minimumZoomScale = 1.0 }
        if sv.maximumZoomScale != 1.0 { sv.maximumZoomScale = 1.0 }
        if abs(sv.zoomScale - 1.0) > 0.001 { sv.setZoomScale(1.0, animated: false) }
        if #available(iOS 15.0, *) { webView.pageZoom = 1.0 }
    }
    // 后台回前台 / 系统字体与显示缩放变化时，持续巡检把 visual viewport 按回 1x。
    // min/max 已锁死，这里是双保险：覆盖系统先改范围再改当前值的边缘时序。
    private func startZoomGuard() {
        stopZoomGuard()
        zoomGuard = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            DispatchQueue.main.async { self?.applyZoomLock() }
        }
    }
    private func stopZoomGuard() {
        zoomGuard?.invalidate()
        zoomGuard = nil
    }
    // 初始化/回前台统一走这里；延迟一次覆盖系统延后应用的场景。
    private func resetPageZoom() {
        applyZoomLock()
        DispatchQueue.main.async { [weak self] in self?.applyZoomLock() }
    }

    // 系统字体/显示缩放变化回到前台时，强制把两套缩放复位到 1x 并启动巡检
    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        resetPageZoom()
        startZoomGuard()
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        stopZoomGuard()
    }

    // 页面首次真正可见时再锁一次：冷启动的系统缩放应用晚于 viewWillAppear。
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        resetPageZoom()
        // 兜底：万一 didFinish 未触发，也不能让页面一直隐藏成白屏。
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) { [weak self] in
            guard let self = self, self.webView.alpha < 1 else { return }
            UIView.animate(withDuration: 0.12) { self.webView.alpha = 1 }
        }
    }

    private func loadContent() {
        webView.load(URLRequest(url: appURL))
    }

    private final class LocalResources: NSObject, WKURLSchemeHandler {
        func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
            guard let url = task.request.url, url.host == "bundle",
                  let root = Bundle.main.resourceURL?.appendingPathComponent("www", isDirectory: true) else {
                task.didFailWithError(URLError(.unsupportedURL))
                return
            }
            let relative = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
            let file = root.appendingPathComponent(relative).standardizedFileURL.resolvingSymlinksInPath()
            guard file.path.hasPrefix(root.resolvingSymlinksInPath().path + "/"),
                  let data = try? Data(contentsOf: file) else {
                task.didFailWithError(URLError(.fileDoesNotExist))
                return
            }
            let types = ["html": "text/html", "js": "text/javascript", "css": "text/css"]
            let response = URLResponse(url: url, mimeType: types[file.pathExtension],
                                       expectedContentLength: data.count, textEncodingName: "utf-8")
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        }

        func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
    }

    // 页面加载完成的这一刻，系统才把「显示缩放/大字体」应用到 WKWebView；
    // viewDidLoad/viewWillAppear 里的复位都早于此时，会被覆盖 —— 冷启动首屏放大即源于此。
    // 这里在导航完成后复位，并跨下一次主线程循环再锁一次，覆盖系统延迟应用的场景。
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // 屏外 PDF 渲染完成：布局稳定后按文档实际高度 createPDF 整篇成图。
        if webView === pdfWebView, pdfLoadState != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
                self?.renderOffscreenPdf()
            }
            return
        }
        applyZoomLock()
        applyNativeChromeInsets()
        // 把原生实际 frame 与两套缩放写进首屏快照，供诊断对比（确认加载时视口是否与屏幕一致、
        // zoomScale 是否被系统顶到非 1）。
        let w = Int(webView.bounds.width), h = Int(webView.bounds.height)
        let sw = Int(UIScreen.main.bounds.width), sh = Int(UIScreen.main.bounds.height)
        let zs = webView.scrollView.zoomScale
        let pz: Double
        if #available(iOS 15.0, *) { pz = webView.pageZoom } else { pz = -1 }
        webView.evaluateJavaScript("window.__FL_BOOT__&&(window.__FL_BOOT__.native={w:\(w),h:\(h),sw:\(sw),sh:\(sh),zs:\(zs),pz:\(pz)})")
        // v0.44.0：淡入前先确认视口已收敛到设备宽度且缩放为 1x。
        // 系统「显示缩放/大字体」可能晚于 didFinish 才作用到 WKWebView，
        // 若此刻就淡入，用户会看到内容先按放大视口排版、随后被 applyZoomLock 拉回 —— 即冷启动跳动。
        DispatchQueue.main.async { [weak self] in self?.revealWhenReady() }
        // 冷启动时系统显示缩放的应用可能晚于导航完成，用两道延迟兜底。
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in self?.applyZoomLock() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in self?.applyZoomLock() }
    }

    // 淡入门控：轮询到 JS 视口宽度等于屏幕宽度、visualViewport.scale≈1 时才让内容可见，
    // 把显示时机推迟到布局真正稳定之后；系统缩放晚应用也不会露出放大的中间态。
    private func revealWhenReady(_ attempt: Int = 0) {
        webView.evaluateJavaScript("JSON.stringify({iw:innerWidth,sc:(window.visualViewport&&window.visualViewport.scale)||1})") { [weak self] result, _ in
            guard let self = self else { return }
            var ready = false
            if let str = result as? String, let data = str.data(using: .utf8),
               let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
               let iw = obj["iw"] as? Int, let sc = obj["sc"] as? Double {
                ready = abs(iw - Int(UIScreen.main.bounds.width)) <= 1 && abs(sc - 1.0) < 0.01
            }
            if ready || attempt >= 40 {  // 最多 40×50ms=2s 兜底，绝不长期白屏
                self.applyZoomLock()
                if self.webView.alpha < 1 {
                    UIView.animate(withDuration: 0.12) { self.webView.alpha = 1 }
                }
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    self.revealWhenReady(attempt + 1)
                }
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if webView === pdfWebView {
            pdfLoadState = nil
            pdfWebView?.removeFromSuperview()
            pdfWebView = nil
            notifyPdfResult(ok: false, reason: error.localizedDescription)
            return
        }
        showRetryOverlay(error: error.localizedDescription)
    }

    private func showRetryOverlay(error: String) {
        statusView?.removeFromSuperview()

        let sv = UIView(frame: view.bounds)
        sv.backgroundColor = UIColor(red: 247/255, green: 247/255, blue: 251/255, alpha: 1.0)

        let label = UILabel()
        label.text = "星谕排盘\n\n暂时无法打开本机页面\n(\(error))\n\n请重试打开应用。"
        label.numberOfLines = 0
        label.textAlignment = .center
        label.font = UIFont.systemFont(ofSize: 14, weight: .medium)
        label.textColor = UIColor(red: 140/255, green: 140/255, blue: 154/255, alpha: 1.0)
        label.frame = CGRect(x: 24, y: sv.bounds.height / 2 - 100, width: sv.bounds.width - 48, height: 160)
        sv.addSubview(label)

        let retryBtn = UIButton(type: .system)
        retryBtn.setTitle("重新打开", for: .normal)
        retryBtn.titleLabel?.font = UIFont.systemFont(ofSize: 15, weight: .bold)
        retryBtn.setTitleColor(.white, for: .normal)
        retryBtn.backgroundColor = UIColor(red: 255/255, green: 79/255, blue: 139/255, alpha: 1.0)
        retryBtn.layer.cornerRadius = 22
        retryBtn.frame = CGRect(x: sv.bounds.width / 2 - 70, y: sv.bounds.height / 2 + 70, width: 140, height: 44)
        retryBtn.addTarget(self, action: #selector(retryTapped), for: .touchUpInside)
        sv.addSubview(retryBtn)

        view.addSubview(sv)
        statusView = sv
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if navigationAction.shouldPerformDownload, url.scheme == "blob" {
            decisionHandler(.download)
        } else if url.scheme == appURL.scheme, url.host == appURL.host {
            decisionHandler(.allow)
        } else {
            if navigationAction.navigationType == .linkActivated, url.scheme == "https" {
                UIApplication.shared.open(url)
            }
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let file = directory.appendingPathComponent(URL(fileURLWithPath: suggestedFilename).lastPathComponent)
            exportedFile = file
            completionHandler(file)
        } catch { completionHandler(nil) }
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = exportedFile else { return }
        exportedFile = nil
        presentShare(file)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let url = message.frameInfo.request.url,
              url.scheme == appURL.scheme, url.host == appURL.host else { return }
        if message.name == "nativeChromeState", let state = message.body as? [String: Any] {
            chromeStateHandler?(state)
            return
        }
        if message.name == "copyDiagnostics", let log = message.body as? String, log.utf8.count <= 128_000 {
            UIPasteboard.general.setItems([["public.utf8-plain-text": log]], options: [.localOnly: true])
            return
        }
        if message.name == "interactionHaptic" {
            switch message.body as? String {
            case "tap": UIImpactFeedbackGenerator(style: .soft).impactOccurred()
            case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
            default: break
            }
            return
        }
        if message.name == "caseReminder" {
            scheduleReminder(message.body)
            return
        }
        if message.name == "findLocation", let token = message.body as? Int {
            findLocation(token)
            return
        }
        // v1.2.0：备份通道改为 {json,name} 对象，文件名由前端给（带日期，避免多次备份互相覆盖）。
        // 同时保留纯字符串分支——老前端/其他调用点仍可能直接传 JSON 字符串。
        if message.name == "caseBackup" {
            if let payload = message.body as? [String: Any], let json = payload["json"] as? String {
                exportCaseBackup(json, name: payload["name"] as? String)
            } else if let json = message.body as? String {
                exportCaseBackup(json, name: nil)
            }
            return
        }
        if message.name == "shareDocument", let payload = message.body as? [String: Any],
           let name = payload["name"] as? String, let text = payload["text"] as? String {
            exportDocument(text: text, name: name)
            return
        }
        if message.name == "exportPdf", let payload = message.body as? [String: Any],
           let name = payload["name"] as? String, let text = payload["text"] as? String {
            exportPdf(html: text, name: name)
            return
        }
        guard message.name == "shareChart", presentedViewController == nil,
              let payload = message.body as? String, payload.count <= 12_000_000,
              payload.hasPrefix("data:image/png;base64,"),
              let bytes = Data(base64Encoded: String(payload.dropFirst("data:image/png;base64,".count))),
              bytes.starts(with: [137, 80, 78, 71, 13, 10, 26, 10]) else { return }
        do {
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let file = folder.appendingPathComponent("FirstLight-chart.png")
            try bytes.write(to: file, options: .atomic)
            presentShare(file)
        } catch {
            let alert = UIAlertController(title: "分享失败", message: "暂时无法写入长图。", preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "好", style: .default))
            present(alert, animated: true)
        }
    }

    func performNativeAction(_ action: [String: String]) {
        guard let data = try? JSONSerialization.data(withJSONObject: action),
              let payload = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.dispatchEvent(new CustomEvent('firstlight:nativeNavigate',{detail:" + payload + "}));")
    }

    private func exportCaseBackup(_ json: String, name: String?) {
        guard presentedViewController == nil, let data = json.data(using: .utf8), data.count <= 5_000_000 else { return }
        // 文件名只留安全字符并强制 .json 后缀；缺省时用「FirstLight-cases-<日期>.json」。
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyyMMdd"
        let fallback = "FirstLight-cases-" + formatter.string(from: Date()) + ".json"
        var safe = (name ?? fallback).replacingOccurrences(of: #"[/\\:*?"<>|\r\n]"#, with: "", options: .regularExpression)
        if safe.isEmpty || !safe.lowercased().hasSuffix(".json") { safe = fallback }
        do {
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let file = folder.appendingPathComponent(safe)
            try data.write(to: file, options: .atomic)
            presentShare(file)
        } catch {
            reportReminder("暂时无法写入案例备份。")
        }
    }

    // 深度报告文档导出：把自包含 HTML 写成临时文件交给系统分享面板。
    // 文件名只保留安全字符并强制 .html 后缀，防止路径穿越；大小上限 8 MB。
    // 成功/失败都通过 window.__FL_EXPORT_DONE__ 回传，避免原生 guard 静默失败而前端误报成功。
    // v0.64.0 PDF 直出：自包含报告 HTML 在屏外 WKWebView 按文档实际高度排版，
    // 用 createPDF 成图后走系统分享面板。主 WebView 只渲染可视区且内容被虚拟化，
    // 直接对主 WebView 截 PDF 会截断/漏章，必须用独立离屏 WebView 完整渲染。
    private var pdfWebView: WKWebView?

    private func exportPdf(html: String, name: String) {
        guard let data = html.data(using: .utf8), data.count <= 8_000_000 else {
            notifyPdfResult(ok: false, reason: "报告文档超过 8 MB，无法导出 PDF")
            return
        }
        guard presentedViewController == nil else {
            notifyPdfResult(ok: false, reason: "请先关闭当前面板，再导出 PDF")
            return
        }
        let safe = name.replacingOccurrences(of: #"[/\\:*?\\"<>|\r\n]"#, with: "", options: .regularExpression)
        let base = safe.isEmpty ? "FirstLight-report" : safe
        let file = base.hasSuffix(".pdf") ? base : base + ".pdf"
        pdfWebView?.removeFromSuperview()
        let config = WKWebViewConfiguration()
        let renderer = WKWebView(frame: CGRect(x: 0, y: 0, width: 768, height: 1024), configuration: config)
        renderer.isHidden = true
        view.addSubview(renderer)
        pdfWebView = renderer
        pdfLoadState = PdfLoadState(name: file, html: data)
        renderer.loadHTMLString(html, baseURL: nil)
    }

    private struct PdfLoadState { let name: String; let html: Data }
    private var pdfLoadState: PdfLoadState?

    private func notifyPdfResult(ok: Bool, reason: String?) {
        DispatchQueue.main.async {
            let reasonJson = String(data: try! JSONEncoder().encode(reason ?? "未知原因"), encoding: .utf8)!
            let payload = ok ? "{ok:true}" : "{ok:false,reason:" + reasonJson + "}"
            self.webView.evaluateJavaScript("window.__FL_PDF_DONE__&&window.__FL_PDF_DONE__(" + payload + ")")
        }
    }

    private func renderOffscreenPdf() {
        guard let renderer = pdfWebView, pdfLoadState != nil else { return }
        renderer.evaluateJavaScript("JSON.stringify({h:document.documentElement.scrollHeight,w:document.documentElement.scrollWidth})") { [weak self] result, _ in
            guard let self = self else { return }
            var width: CGFloat = 768
            var height: CGFloat = 1024
            if let str = result as? String, let data = str.data(using: .utf8),
               let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
               let w = obj["w"] as? Int, let h = obj["h"] as? Int, h > 0 {
                width = min(max(CGFloat(w), 320), 820)
                height = min(CGFloat(h), 60_000)
            }
            let frame = CGRect(x: 0, y: 0, width: width, height: height)
            renderer.frame = frame
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { [weak self] in
                guard let self = self, let renderer = self.pdfWebView else { return }
                let config = WKPDFConfiguration()
                config.rect = CGRect(origin: .zero, size: frame.size)
                renderer.createPDF(configuration: config) { [weak self] result in
                    switch result {
                    case .success(let data): self?.finishPdf(data)
                    case .failure(let error): self?.notifyPdfResult(ok: false, reason: error.localizedDescription)
                    }
                }
            }
        }
    }

    private func finishPdf(_ data: Data) {
        guard let state = pdfLoadState else { return }
        pdfLoadState = nil
        pdfWebView?.removeFromSuperview()
        pdfWebView = nil
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let url = folder.appendingPathComponent(state.name)
            try data.write(to: url, options: .atomic)
            presentShare(url)
            notifyPdfResult(ok: true, reason: nil)
        } catch {
            notifyPdfResult(ok: false, reason: "暂时无法写入 PDF 文件")
        }
    }

    private func exportDocument(text: String, name: String) {
        guard let data = text.data(using: .utf8), data.count <= 8_000_000 else {
            notifyExportResult(ok: false, reason: "报告文档超过 8 MB，无法导出")
            return
        }
        guard presentedViewController == nil else {
            notifyExportResult(ok: false, reason: "请先关闭当前面板，再导出报告")
            return
        }
        let safe = name.replacingOccurrences(of: #"[/\\:*?"<>|\r\n]"#, with: "", options: .regularExpression)
        let base = safe.isEmpty ? "FirstLight-report" : safe
        let file = base.hasSuffix(".html") ? base : base + ".html"
        do {
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let url = folder.appendingPathComponent(file)
            try data.write(to: url, options: .atomic)
            presentShare(url)
            notifyExportResult(ok: true, reason: nil)
        } catch {
            notifyExportResult(ok: false, reason: "暂时无法写入报告文档")
        }
    }

    private func notifyExportResult(ok: Bool, reason: String?) {
        let reasonJSON: String
        if let reason = reason, let d = try? JSONEncoder().encode(reason),
           let s = String(data: d, encoding: .utf8) { reasonJSON = s } else { reasonJSON = "null" }
        let js = "window.__FL_EXPORT_DONE__?.({ok:\(ok ? "true" : "false"),reason:\(reasonJSON)})"
        DispatchQueue.main.async { [weak self] in
            self?.webView.evaluateJavaScript(js)
        }
    }

    private func findLocation(_ token: Int) {
        locationToken = token
        if locationManager == nil {
            let manager = CLLocationManager()
            manager.desiredAccuracy = kCLLocationAccuracyKilometer
            manager.delegate = self
            locationManager = manager
        }
        guard let manager = locationManager else { return }
        if manager.authorizationStatus == .notDetermined {
            manager.requestWhenInUseAuthorization()
        } else {
            locationManagerDidChangeAuthorization(manager)
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard locationToken != nil else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse:
            if !requestingLocation {
                requestingLocation = true
                manager.requestLocation()
            }
        case .denied, .restricted:
            finishLocation(nil)
        default: break
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        finishLocation(locations.last?.coordinate)
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        finishLocation(nil)
    }

    private func finishLocation(_ coordinates: CLLocationCoordinate2D?) {
        requestingLocation = false
        guard let token = locationToken else { return }
        locationToken = nil
        let pair = coordinates.map { "\($0.latitude),\($0.longitude)" } ?? "null,null"
        webView.evaluateJavaScript("window.firstlightLocation?.(\(token),\(pair))")
    }

    private func scheduleReminder(_ body: Any) {
        guard let request = body as? [String: Any], let id = request["id"] as? String,
              !id.isEmpty, id.count <= 64,
              id.range(of: #"^[A-Za-z0-9-]+$"#, options: .regularExpression) != nil else { return }
        let center = UNUserNotificationCenter.current()
        if request["cancel"] as? Bool == true {
            center.removePendingNotificationRequests(withIdentifiers: [id])
            return
        }
        guard let seconds = request["seconds"] as? Double, seconds.isFinite, seconds > 0,
              let text = request["message"] as? String, !text.isEmpty, text.count <= 80 else { return }
        center.requestAuthorization(options: [.alert, .sound]) { [weak self] allowed, _ in
            guard allowed else {
                self?.reportReminder("未获得通知权限，提醒仅保存在案例里。")
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "星谕 · 案例提醒"
            content.body = text
            content.sound = .default
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, seconds), repeats: false)
            center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger)) { error in
                self?.reportReminder(error == nil ? "系统提醒已安排。" : "系统提醒未能安排。")
            }
        }
    }

    private func reportReminder(_ text: String) {
        guard let data = try? JSONEncoder().encode(text),
              let encoded = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView.evaluateJavaScript("window.firstlightReminderStatus?.(" + encoded + ")")
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound])
    }

    private func presentShare(_ file: URL) {
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        share.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        present(share, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        let alert = UIAlertController(title: "导出失败", message: error.localizedDescription, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "好", style: .default))
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: "星谕", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "好", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: "星谕", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let alert = UIAlertController(title: "星谕", message: prompt, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "保存", style: .default) { _ in completionHandler(alert.textFields?.first?.text) })
        present(alert, animated: true)
    }

    @objc private func retryTapped() {
        statusView?.removeFromSuperview()
        loadContent()
    }
}

