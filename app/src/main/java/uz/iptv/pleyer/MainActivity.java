package uz.iptv.pleyer;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.zip.GZIPInputStream;

public class MainActivity extends Activity {
    private static final int MAX = 60 * 1024 * 1024;
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private final Map<String, String> results = new ConcurrentHashMap<>();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(0xFF10161D);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // Televizorda sahifa 1920px maketda ochiladi (viewport meta)
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            // Ilova ichida faqat o'z sahifamiz ochiladi
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // Tizimning kulrang "play" rasmi o'rniga bo'sh fon
            @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, 1); } catch (Exception e) { chooser = null; return false; }
                return true;
            }
        });
        FrameLayout root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 1 && chooser != null) {
            chooser.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
            chooser = null;
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.appBack && appBack()", r -> { if (!"true".equals(r)) finish(); });
    }

    @Override protected void onDestroy() { if (phone != null) phone.close(); web.destroy(); super.onDestroy(); }

    private volatile PhoneServer phone;

    // Ko'p TV Box'larda leanback belgisi yo'q, shuning uchun bir nechta belgi tekshiriladi
    private boolean tv() {
        PackageManager m = getPackageManager();
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        return m.hasSystemFeature(PackageManager.FEATURE_LEANBACK) || m.hasSystemFeature("android.hardware.type.television")
                || (ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) || !m.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
    }

    private class Bridge {
        @JavascriptInterface public boolean isTv() { return tv(); }

        // Uy tarmog'idagi vaqtinchalik sahifa: telefon havola yoki faylni shu yerga yuboradi
        @JavascriptInterface public String share(String labels) {
            unshare();
            try {
                phone = new PhoneServer(labels, body -> {
                    String id = "phone" + System.nanoTime();
                    results.put(id, body);
                    runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("phoneData('" + id + "')", null); });
                });
                return phone.address();
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void unshare() { if (phone != null) { phone.close(); phone = null; } }

        @JavascriptInterface public void play(String list, int index, String labels) {
            PlayerActivity.list = list;
            PlayerActivity.labels = labels;
            startActivity(new Intent(MainActivity.this, PlayerActivity.class).putExtra("index", index));
        }

        // Kanalning rasmiy saytidagi jonli efir
        @JavascriptInterface public void web(String list, int index, String labels) {
            SiteActivity.list = list;
            SiteActivity.labels = labels;
            startActivity(new Intent(MainActivity.this, SiteActivity.class).putExtra("index", index));
        }

        @JavascriptInterface public void setAll(String json) { PlayerActivity.all = json; }

        // To'liq ekranda ko'rilgan vaqt: {havola: {soat: soniya}}; o'qilgach tozalanadi
        @JavascriptInterface public String watched() {
            String s = getSharedPreferences("p", MODE_PRIVATE).getString("watch", "{}");
            getSharedPreferences("p", MODE_PRIVATE).edit().remove("watch").apply();
            return s;
        }

        // To'liq ekranda ko'rilgan kanallar (eskisidan yangisiga); o'qilgach tozalanadi
        @JavascriptInterface public String seen() {
            String s = getSharedPreferences("p", MODE_PRIVATE).getString("seen", "[]");
            getSharedPreferences("p", MODE_PRIVATE).edit().remove("seen").apply();
            return s;
        }

        @JavascriptInterface public String last() { return getSharedPreferences("p", MODE_PRIVATE).getString("last", ""); }

        @JavascriptInterface public String take(String id) { String s = results.remove(id); return s == null ? "" : s; }

        @JavascriptInterface public void fetch(String url, String id) {
            new Thread(() -> {
                boolean ok = false;
                try { results.put(id, download(url)); ok = true; }
                catch (OutOfMemoryError e) { results.put(id, "fayl juda katta"); }
                catch (Exception e) { results.put(id, String.valueOf(e.getMessage())); }
                final String js = "nativeDone('" + id + "'," + ok + ")";
                runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript(js, null); });
            }).start();
        }
    }

    private static String download(String address) throws Exception {
        URL url = new URL(address);
        for (int hop = 0; hop < 6; hop++) {
            if (!url.getProtocol().startsWith("http")) throw new Exception("havola noto'g'ri");
            HttpURLConnection c = (HttpURLConnection) url.openConnection();
            try {
                c.setConnectTimeout(20000);
                c.setReadTimeout(40000);
                c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent", "IPTV-Pleyer/1.0");
                int code = c.getResponseCode();
                if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) { url = new URL(url, c.getHeaderField("Location")); continue; }
                if (code >= 400) throw new Exception("HTTP " + code);
                InputStream in = new BufferedInputStream(c.getInputStream());
                in.mark(2);
                int a = in.read(), b = in.read();
                in.reset();
                if (a == 0x1f && b == 0x8b) in = new GZIPInputStream(in);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[32768];
                for (int n; (n = in.read(buf)) > 0; ) {
                    out.write(buf, 0, n);
                    if (out.size() > MAX) throw new Exception("fayl juda katta");
                }
                return out.toString("UTF-8");
            } finally { c.disconnect(); }
        }
        throw new Exception("juda ko'p yo'naltirish");
    }
}
