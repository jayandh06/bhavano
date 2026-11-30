package expo.modules.playalternativebilling

import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicBoolean

private const val CANCELED = "ERR_BILLING_CANCELED"
private const val UNAVAILABLE = "ERR_BILLING_UNAVAILABLE"

/**
 * What Google requires before an app takes a payment with its own processor under the alternative billing programme (US):
 * check that the programme is available to this person, show Google's information screen, and get a transaction token that the
 * server sends back to Google with the sale. See docs/plans/us-android-payments.md and
 * https://developer.android.com/google/play/billing/alternative/alternative-billing-without-user-choice-in-app
 */
class PlayAlternativeBillingModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PlayAlternativeBilling")

    // Called once per purchase: Google asks for the screen and a new token each time.
    AsyncFunction("prepare") { promise: Promise ->
      prepare(promise)
    }
  }

  private fun prepare(promise: Promise) {
    val context = appContext.reactContext
    if (context == null) {
      promise.reject(UNAVAILABLE, "The app is not ready", null)
      return
    }

    val client = BillingClient.newBuilder(context)
      .enableAlternativeBillingOnly()
      .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
      .build()
    // Google may call back more than once (a disconnect after an answer): the first answer counts.
    val settled = AtomicBoolean(false)

    fun fail(code: String, step: String, result: BillingResult?) {
      if (!settled.compareAndSet(false, true)) return
      promise.reject(code, "$step: ${result?.responseCode} ${result?.debugMessage.orEmpty()}", null)
      client.endConnection()
    }

    fun succeed(token: String) {
      if (!settled.compareAndSet(false, true)) return
      promise.resolve(token)
      client.endConnection()
    }

    fun ok(result: BillingResult) = result.responseCode == BillingClient.BillingResponseCode.OK

    fun requestToken() {
      client.createAlternativeBillingOnlyReportingDetailsAsync { result, details ->
        val token = details?.externalTransactionToken
        if (ok(result) && !token.isNullOrEmpty()) succeed(token) else fail(UNAVAILABLE, "token", result)
      }
    }

    fun showInformation() {
      val activity = appContext.currentActivity
      if (activity == null) {
        fail(UNAVAILABLE, "no screen to show Google's notice on", null)
        return
      }
      activity.runOnUiThread {
        val launched = client.showAlternativeBillingOnlyInformationDialog(activity) { result ->
          when {
            ok(result) -> requestToken()
            result.responseCode == BillingClient.BillingResponseCode.USER_CANCELED -> fail(CANCELED, "notice", result)
            else -> fail(UNAVAILABLE, "notice", result)
          }
        }
        if (!ok(launched)) fail(UNAVAILABLE, "notice", launched)
      }
    }

    client.startConnection(object : BillingClientStateListener {
      override fun onBillingSetupFinished(billingResult: BillingResult) {
        if (!ok(billingResult)) {
          fail(UNAVAILABLE, "connection", billingResult)
          return
        }
        client.isAlternativeBillingOnlyAvailableAsync { result ->
          if (ok(result)) showInformation() else fail(UNAVAILABLE, "availability", result)
        }
      }

      override fun onBillingServiceDisconnected() {
        fail(UNAVAILABLE, "disconnected", null)
      }
    })
  }
}
