package com.erick.fiin;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new FiinNativeBridge(), "FiinNative");
        }
    }

    public class FiinNativeBridge {
        @JavascriptInterface
        public boolean isNotificationAccessGranted() {
            try {
                String enabled = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
                return enabled != null && enabled.contains(getPackageName());
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean isBatteryUnrestricted() {
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            openNotificationAccessDirect();
        }

        @JavascriptInterface
        public void openNotificationAccessDirect() {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    ComponentName component = new ComponentName(MainActivity.this, BankNotificationListener.class);
                    Intent detail = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
                    detail.putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, component.flattenToString());
                    detail.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(detail);
                    return;
                }
            } catch (Exception ignored) {
            }
            try {
                Intent fallback = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void requestUnrestrictedBattery() {
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null && pm.isIgnoringBatteryOptimizations(getPackageName())) return;
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        try {
            android.service.notification.NotificationListenerService.requestRebind(
                    new ComponentName(this, BankNotificationListener.class));
        } catch (Exception ignored) {
        }
        handleQuickType(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleQuickType(intent);
    }

    private void handleQuickType(Intent intent) {
        if (intent == null) return;
        String quickType = intent.getStringExtra("quick_type");
        if (quickType != null && ("expense".equals(quickType) || "income".equals(quickType))) {
            intent.removeExtra("quick_type");
            if (bridge != null && bridge.getWebView() != null) {
                String js = String.format(
                        "window.__FIIN_QUICK_ACTION__ = '%s'; window.dispatchEvent(new CustomEvent('fiin_quick_action', { detail: '%s' }));",
                        quickType, quickType
                );
                bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(js, null));
            }
        }
    }
}
