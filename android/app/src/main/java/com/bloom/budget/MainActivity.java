package com.bloom.budget;

import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private int lastTop = -1;
    private int lastBottom = -1;
    private int lastLeft = -1;
    private int lastRight = -1;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.addJavascriptInterface(new BloomNative(), "BloomNative");
        }

        View decor = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decor, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            float density = getResources().getDisplayMetrics().density;
            lastTop = Math.round(bars.top / density);
            lastBottom = Math.round(bars.bottom / density);
            lastLeft = Math.round(bars.left / density);
            lastRight = Math.round(bars.right / density);
            pushInsetsToWebView(lastTop, lastBottom, lastLeft, lastRight);
            return windowInsets;
        });
        ViewCompat.requestApplyInsets(decor);

        // The web bundle may still be booting when the first insets arrive.
        if (webView != null) {
            webView.postDelayed(this::reapplyInsets, 250);
            webView.postDelayed(this::reapplyInsets, 900);
        }
    }

    private void reapplyInsets() {
        if (lastTop >= 0) {
            pushInsetsToWebView(lastTop, lastBottom, lastLeft, lastRight);
        } else if (getBridge() != null && getBridge().getWebView() != null) {
            View decor = getWindow().getDecorView();
            ViewCompat.requestApplyInsets(decor);
        }
    }

    private void pushInsetsToWebView(int top, int bottom, int left, int right) {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) return;
        String js =
            "window.__bloomApplyInsets&&window.__bloomApplyInsets(" +
            top + "," + bottom + "," + left + "," + right + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    @Override
    public void onResume() {
        super.onResume();
        reapplyInsets();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) reapplyInsets();
    }

    /** Lets the web layer keep system bar icons readable in light/dark themes. */
    private final class BloomNative {

        @JavascriptInterface
        public void setLightStatusBars(final boolean light) {
            runOnUiThread(() -> {
                WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(
                    getWindow(),
                    getWindow().getDecorView()
                );
                controller.setAppearanceLightStatusBars(light);
                controller.setAppearanceLightNavigationBars(light);
            });
        }
    }
}
