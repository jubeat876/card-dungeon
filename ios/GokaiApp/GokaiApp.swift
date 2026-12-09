// 五界の札使い — iPhone app shell.
// Shows the HTML game (index.html, copied in by ios/sync.sh) full screen, portrait only,
// and bridges Apple in-app purchases (StoreKit 2) to the game:
//   JS -> native: webkit.messageHandlers.iap.postMessage({buy: productID}) / ({owned: 1})
//   native -> JS: IAP.done(productID, ok) / IAP.owned([productIDs])
import SwiftUI
import WebKit
import StoreKit

@main
struct GokaiApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .background(Color.black)
                .statusBarHidden(true)
        }
    }
}

struct GameView: UIViewRepresentable {
    func makeCoordinator() -> Bridge { Bridge() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.userContentController.add(context.coordinator, name: "iap")
        let web = WKWebView(frame: .zero, configuration: cfg)
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        context.coordinator.web = web
        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

final class Bridge: NSObject, WKScriptMessageHandler {
    weak var web: WKWebView?
    private var updates: Task<Void, Never>?

    override init() {
        super.init()
        // Purchases that finish later (Ask to Buy, interrupted purchases) arrive here.
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let t) = result { await t.finish() }
                await self?.sendOwned()
            }
        }
    }

    deinit { updates?.cancel() }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let pid = body["buy"] as? String {
            Task { await self.buy(pid) }
        } else if body["owned"] != nil {
            Task { await self.sendOwned() }
        }
    }

    private func buy(_ pid: String) async {
        var ok = false
        do {
            if let product = try await Product.products(for: [pid]).first {
                let result = try await product.purchase()
                if case .success(let verification) = result, case .verified(let t) = verification {
                    await t.finish()
                    ok = true
                }
            }
        } catch {
            ok = false
        }
        await js("window.IAP&&IAP.done(\(quote(pid)),\(ok))")
    }

    private func sendOwned() async {
        var ids: [String] = []
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil { ids.append(t.productID) }
        }
        let data = (try? JSONSerialization.data(withJSONObject: ids)) ?? Data("[]".utf8)
        await js("window.IAP&&IAP.owned(\(String(decoding: data, as: UTF8.self)))")
    }

    @MainActor private func js(_ source: String) {
        web?.evaluateJavaScript(source, completionHandler: nil)
    }

    private func quote(_ s: String) -> String {
        let data = (try? JSONSerialization.data(withJSONObject: [s])) ?? Data("[\"\"]".utf8)
        return String(String(decoding: data, as: UTF8.self).dropFirst().dropLast())
    }
}
