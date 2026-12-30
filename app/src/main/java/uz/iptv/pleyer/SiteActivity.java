package uz.iptv.pleyer;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Telekanalning o'z rasmiy sahifasini ochadi; oqim saytning o'z pleyerida ko'rsatiladi. */
public class SiteActivity extends Activity {
    static String list;
    private final List<String> names = new ArrayList<>();
    private final List<String> urls = new ArrayList<>();
    private int index;
    private WebView web;
    private FrameLayout root;
    private View full;
    private WebChromeClient.CustomViewCallback fullCallback;

    private ProgressBar busy;
    private final Runnable slow = () -> Toast.makeText(this, "Efir boshlanmadi. Saytdagi \u25B6 tugmasini bosing yoki boshqa kanalni tanlang.", Toast.LENGTH_LONG).show();

    // Video rostdan boshlangandan keyingina butun ekranga yoyiladi; ungacha sayt sahifasi, uning tugma va xabarlari ko'rinib turadi
    private static final String EXPAND = "(function(){if(window.__uz)return;window.__uz=1;var n=0,done=null;setInterval(function(){"
            + "var L=document.querySelectorAll('video'),v=null,i;for(i=0;i<L.length;i++)if(!v||L[i].videoWidth>v.videoWidth)v=L[i];"
            + "if(!v||v===done)return;var on=v.videoWidth>0&&v.currentTime>0&&!v.paused;"
            + "if(!on){if(++n<40&&v.paused&&v.readyState>1){var r=v.play();if(r&&r.catch)r.catch(function(){});}return;}"
            + "done=v;UzSite.playing();"
            + "for(var p=v.parentElement;p&&p!==document.documentElement;p=p.parentElement){['transform','filter','backdrop-filter','perspective','contain','will-change','clip-path'].forEach(function(k){p.style.setProperty(k,'none','important')});p.style.setProperty('overflow','visible','important');p.style.setProperty('z-index','2147483647','important');}"
            + "v.style.cssText+=';position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:contain!important;background:#000!important;z-index:2147483647!important;border-radius:0!important';"
            + "},500)})()";

    private class Bridge {
        @JavascriptInterface public void playing() { runOnUiThread(() -> { root.removeCallbacks(slow); busy.setVisibility(View.GONE); }); }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            JSONArray a = new JSONArray(list);
            for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); names.add(o.getString("n")); urls.add(o.getString("u")); }
        } catch (Exception e) { finish(); return; }
        index = b != null ? b.getInt("index") : getIntent().getIntExtra("index", 0);
        if (index < 0 || index >= urls.size()) { finish(); return; }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF000000);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.addJavascriptInterface(new Bridge(), "UzSite");
        web.setWebViewClient(new WebViewClient() {
            // Faqat shu telekanal sayti ichida qolamiz
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return r.isForMainFrame() && !sameSite(r.getUrl());
            }
            @Override public void onPageFinished(WebView v, String url) {
                busy.setVisibility(View.GONE);
                String p = Uri.parse(url).getPath();
                if (p != null && p.contains("/live/")) v.evaluateJavascript(EXPAND, null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View view, CustomViewCallback cb) {
                if (full != null) { cb.onCustomViewHidden(); return; }
                full = view;
                fullCallback = cb;
                root.addView(view, new FrameLayout.LayoutParams(-1, -1));
            }
            @Override public void onHideCustomView() { leaveFull(); }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        busy = new ProgressBar(this);
        root.addView(busy, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        setContentView(root);
        open(index);
    }

    private boolean sameSite(Uri u) {
        String a = Uri.parse(urls.get(index)).getHost(), h = u.getHost();
        return "https".equals(u.getScheme()) && a != null && h != null && (h.equals(a) || h.endsWith("." + a));
    }

    private void open(int i) {
        index = i;
        leaveFull();
        busy.setVisibility(View.VISIBLE);
        root.removeCallbacks(slow);
        if (urls.get(i).contains("/live/")) root.postDelayed(slow, 20000);
        web.loadUrl(urls.get(i));
        Toast.makeText(this, names.get(i), Toast.LENGTH_SHORT).show();
        getSharedPreferences("p", MODE_PRIVATE).edit().putString("last", urls.get(i)).apply();
    }

    private void leaveFull() {
        if (full == null) return;
        root.removeView(full);
        full = null;
        if (fullCallback != null) fullCallback.onCustomViewHidden();
        fullCallback = null;
    }

    @Override protected void onStart() {
        super.onStart();
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        boolean live = web != null && urls.get(index).contains("/live/");
        int d = k == KeyEvent.KEYCODE_CHANNEL_UP || (live && k == KeyEvent.KEYCODE_DPAD_UP) ? 1
                : k == KeyEvent.KEYCODE_CHANNEL_DOWN || (live && k == KeyEvent.KEYCODE_DPAD_DOWN) ? -1 : 0;
        if (d != 0 && web != null) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) open((index + d + urls.size()) % urls.size());
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { if (full != null) leaveFull(); else super.onBackPressed(); }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putInt("index", index); }
    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (web != null) { root.removeCallbacks(slow); root.removeAllViews(); web.destroy(); } super.onDestroy(); }
}
