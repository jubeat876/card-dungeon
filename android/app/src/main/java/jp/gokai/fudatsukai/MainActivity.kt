// 五界の札使い — Android app shell.
// Shows the HTML game (assets/index.html, copied in by android/sync.sh) full screen, portrait only,
// and bridges Google Play Billing to the game:
//   JS -> native: AndroidIAP.buy(productId) / AndroidIAP.owned()
//   native -> JS: IAP.done(productId, ok) / IAP.owned([productIds])
package jp.gokai.fudatsukai

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : AppCompatActivity(), PurchasesUpdatedListener {
    private lateinit var web: WebView
    private lateinit var billing: BillingClient
    private var pendingPid: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }

        // Serve assets from a real https origin so localStorage (save data) works normally.
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this).apply {
            setBackgroundColor(0xFF000000.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            overScrollMode = View.OVER_SCROLL_NEVER
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)
            }
            addJavascriptInterface(Bridge(), "AndroidIAP")
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        setContentView(web)
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")

        billing = BillingClient.newBuilder(this)
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build()
        connect {}
    }

    private fun connect(then: () -> Unit) {
        if (billing.isReady) { then(); return }
        billing.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) then()
                else pendingPid?.let { done(it, false) }
            }
            override fun onBillingServiceDisconnected() {}
        })
    }

    inner class Bridge {
        @JavascriptInterface
        fun buy(pid: String) = runOnUiThread { startPurchase(pid) }

        @JavascriptInterface
        fun owned() = runOnUiThread { connect { sendOwned() } }
    }

    private fun startPurchase(pid: String) {
        pendingPid = pid
        connect {
            val query = QueryProductDetailsParams.newBuilder().setProductList(listOf(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(pid)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            )).build()
            billing.queryProductDetailsAsync(query) { result, details ->
                val product = details.productDetailsList.firstOrNull()
                if (result.responseCode != BillingClient.BillingResponseCode.OK || product == null) {
                    done(pid, false); return@queryProductDetailsAsync
                }
                val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).build()
                )).build()
                runOnUiThread { billing.launchBillingFlow(this, flow) }
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        val pid = pendingPid
        if (result.responseCode == BillingClient.BillingResponseCode.OK && purchases != null) {
            purchases.forEach { p ->
                if (p.purchaseState == Purchase.PurchaseState.PURCHASED) {
                    if (!p.isAcknowledged) {
                        billing.acknowledgePurchase(
                            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()
                        ) {}
                    }
                    p.products.forEach { done(it, true) }
                }
            }
            sendOwned()
        } else if (result.responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED && pid != null) {
            done(pid, true); sendOwned()
        } else if (pid != null) {
            done(pid, false)
        }
        pendingPid = null
    }

    private fun sendOwned() {
        val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        billing.queryPurchasesAsync(params) { _, purchases ->
            val ids = JSONArray()
            purchases.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
                .forEach { p -> p.products.forEach { ids.put(it) } }
            js("window.IAP&&IAP.owned($ids)")
        }
    }

    private fun done(pid: String, ok: Boolean) =
        js("window.IAP&&IAP.done(${JSONObject.quote(pid)},$ok)")

    private fun js(src: String) = runOnUiThread { web.evaluateJavascript(src, null) }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
