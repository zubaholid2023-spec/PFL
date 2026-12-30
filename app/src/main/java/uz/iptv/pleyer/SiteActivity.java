package uz.iptv.pleyer;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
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

    // Sahifadagi videoni butun ekranga yoyadi (saytning to'liq ekran tugmasi kabi)
    private static final String EXPAND = "(function(){if(window.__uz)return;window.__uz=1;var n=0,t=setInterval(function(){"
            + "var v=document.querySelector('video');if(++n>60)clearInterval(t);if(!v)return;clearInterval(t);"
            + "for(var p=v.parentElement;p&&p!==document.documentElement;p=p.parentElement){['transform','filter','backdrop-filter','perspective','contain','will-change','clip-path'].forEach(function(k){p.style.setProperty(k,'none','important')});p.style.setProperty('overflow','visible','important');p.style.setProperty('z-index','2147483647','important');}"
            + "v.style.cssText+=';position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:contain!important;background:#000!important;z-index:2147483647!important;border-radius:0!important';"
            + "var r=v.play();if(r&&r.catch)r.catch(function(){});},500)})()";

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
        web.setBackgroundColor(0xFF000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.setWebViewClient(new WebViewClient() {
            // Faqat shu telekanal sayti ichida qolamiz
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return r.isForMainFrame() && !sameSite(r.getUrl());
            }
            @Override public void onPageFinished(WebView v, String url) {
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
    @Override protected void onDestroy() { if (web != null) { root.removeAllViews(); web.destroy(); } super.onDestroy(); }
}
