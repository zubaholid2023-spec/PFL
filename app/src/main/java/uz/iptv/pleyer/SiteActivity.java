package uz.iptv.pleyer;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.Gravity;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Rasmiy efirni dastur ichida ko'rsatadi: manba telekanalning o'z pleyeri, sayt ko'rinishi esa yopib turiladi. */
public class SiteActivity extends Activity {
    static String list;
    static String labels = "{}";
    private final List<String> names = new ArrayList<>();
    private final List<String> urls = new ArrayList<>();
    private final List<List<String>> spare = new ArrayList<>();
    private String current = "";
    private int attempt;
    private int index;
    private WebView web;
    private FrameLayout root;
    private View full;
    private WebChromeClient.CustomViewCallback fullCallback;

    private LinearLayout cover, actions, bar;
    private ProgressBar busy;
    private TextView coverName, coverText, barName;
    private Button retry;
    private final Runnable slow = this::showFail;
    private final Runnable hideBar = () -> bar.setVisibility(View.GONE);

    private static String label(String key, String fallback) {
        try { return new JSONObject(labels).optString(key, fallback); } catch (Exception e) { return fallback; }
    }

    private Button button(String text, Runnable act) {
        Button b = new Button(this);
        b.setText(text);
        b.setOnClickListener(v -> act.run());
        return b;
    }

    private TextView text(int size, int color) {
        TextView t = new TextView(this);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        return t;
    }

    private void step(int d) { open((index + d + urls.size()) % urls.size()); }

    private void buildUi() {
        int p = (int) (12 * getResources().getDisplayMetrics().density);
        cover = new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setGravity(Gravity.CENTER);
        cover.setPadding(p * 2, p, p * 2, p);
        cover.setBackgroundColor(0xFF0A1830);
        cover.setClickable(true);
        coverName = text(26, 0xFFFFB938);
        cover.addView(coverName);
        busy = new ProgressBar(this);
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(-2, -2);
        bp.setMargins(0, p, 0, p);
        cover.addView(busy, bp);
        coverText = text(17, 0xFFC3D3E8);
        cover.addView(coverText);
        actions = new LinearLayout(this);
        actions.setPadding(0, p, 0, 0);
        retry = button(label("retry", "Qayta urinish"), () -> open(index));
        actions.addView(button(label("prev", "Oldingi"), () -> step(-1)));
        actions.addView(retry);
        actions.addView(button(label("page", "Sahifasini ochish"), () -> { cover.setVisibility(View.GONE); web.requestFocus(); }));
        actions.addView(button(label("next", "Keyingi"), () -> step(1)));
        actions.addView(button(label("back", "Orqaga"), this::finish));
        cover.addView(actions, new LinearLayout.LayoutParams(-2, -2));
        root.addView(cover, new FrameLayout.LayoutParams(-1, -1));

        bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(p, p / 2, p, p / 2);
        bar.setBackgroundColor(0xCC0A1830);
        bar.addView(button("\u2039 " + label("back", "Orqaga"), this::finish));
        barName = text(18, 0xFFFFFFFF);
        bar.addView(barName, new LinearLayout.LayoutParams(0, -2, 1));
        bar.addView(button(label("prev", "Oldingi"), () -> step(-1)));
        bar.addView(button(label("next", "Keyingi"), () -> step(1)));
        bar.setVisibility(View.GONE);
        root.addView(bar, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        web.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_DOWN && !youtube()) showBar(); return false; });
    }

    private void showBar() {
        bar.setVisibility(View.VISIBLE);
        bar.removeCallbacks(hideBar);
        bar.postDelayed(hideBar, 4000);
    }

    private void showFail() {
        // Zaxira manzil bo'lsa, avval o'shani sinaymiz
        if (attempt < spare.get(index).size()) { load(spare.get(index).get(attempt++)); return; }
        cover.setVisibility(View.VISIBLE);
        busy.setVisibility(View.GONE);
        String msg = label("siteFail", "Efir ochilmadi. Internetni tekshiring yoki birozdan keyin qayta urining.");
        coverText.setText(msg);
        web.evaluateJavascript(STATE, r -> coverText.setText(msg + "\n\n" + "Kod: " + String.valueOf(r).replace("\"", "") + " p" + web.getProgress() + (problem.isEmpty() ? "" : " | " + problem)));
        actions.setVisibility(View.VISIBLE);
        retry.requestFocus();
    }

    // Video rostdan boshlangandan keyingina butun ekranga yoyiladi; ungacha dasturning yuklanish oynasi turadi
    private static final String EXPAND = "(function(){if(window.__uz)return;window.__uz=1;var n=0,done=null;setInterval(function(){"
            + "var L=document.querySelectorAll('video'),v=null,i;for(i=0;i<L.length;i++)if(!v||L[i].videoWidth>v.videoWidth)v=L[i];"
            + "if(!v||v===done)return;var on=v.videoWidth>0&&v.currentTime>0&&!v.paused;"
            + "if(!on){n++;if(n==12||n==24){var q=v.getBoundingClientRect();if(q.width>0)UzSite.tap((q.left+q.width/2)/innerWidth,(q.top+q.height/2)/innerHeight);}if(n<60&&v.paused){var r=v.play();if(r&&r.catch)r.catch(function(){});}return;}"
            + "done=v;UzSite.playing();"
            + "for(var p=v.parentElement;p&&p!==document.documentElement;p=p.parentElement){['transform','filter','backdrop-filter','perspective','contain','will-change','clip-path'].forEach(function(k){p.style.setProperty(k,'none','important')});p.style.setProperty('overflow','visible','important');p.style.setProperty('z-index','2147483647','important');}"
            + "v.style.cssText+=';position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:contain!important;background:#000!important;z-index:2147483647!important;border-radius:0!important';"
            + "},500)})()";

    private static final String STATE = "(function(){var L=document.querySelectorAll('video'),v=L[0];return 'v'+L.length+(v?' r'+v.readyState+' n'+v.networkState+' e'+(v.error?v.error.code:0)+(v.paused?' paused':' run')+' '+(v.currentSrc||v.src||'nosrc').split(':')[0]:'')+' '+document.readyState})()";
    private String problem = "";

    private void note(Uri u, String what) {
        String path = u.getPath() == null ? "" : u.getPath();
        boolean media = path.contains(".m3u8") || path.contains(".ts") || path.contains(".m4s") || path.contains(".mpd") || path.contains(".mp4");
        // Birinchi muhim xato saqlanadi; havolaning maxfiy qismi ko'rsatilmaydi
        if (media && !problem.startsWith("oqim")) problem = "oqim " + u.getHost() + " " + what;
        else if (problem.isEmpty()) problem = u.getHost() + " " + what;
    }

    // YouTube'ning rasmiy o'rnatma pleyeri: ustiga hech narsa qo'yilmaydi va o'zgartirilmaydi
    private static final String APP_ORIGIN = "https://uz.iptv.pleyer";

    private boolean youtube() { return current.startsWith("https://www.youtube.com/embed/"); }

    private static String youtubePage(String url) {
        return "<!DOCTYPE html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'><meta name='referrer' content='strict-origin-when-cross-origin'>"
                + "<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{width:100%;height:100%;border:0}</style></head><body>"
                + "<iframe id='p' onload='UzSite.playing()' referrerpolicy='strict-origin-when-cross-origin' allow='autoplay; encrypted-media; fullscreen' allowfullscreen src='" + url + "&autoplay=1&playsinline=1&enablejsapi=1&origin=" + APP_ORIGIN + "'></iframe>"
                + "<script src='https://www.youtube.com/iframe_api'></script><script>function onYouTubeIframeAPIReady(){new YT.Player('p',{events:{"
                + "onReady:function(e){e.target.playVideo()},onError:function(e){UzSite.failed('youtube '+e.data)}}})}</script></body></html>";
    }

    private class Bridge {
        @JavascriptInterface public void failed(String why) { runOnUiThread(() -> { problem = why; root.removeCallbacks(slow); showFail(); }); }
        // Ba'zi pleyerlar faqat bosilgandan keyin boshlanadi
        @JavascriptInterface public void tap(double fx, double fy) {
            runOnUiThread(() -> {
                if (cover.getVisibility() != View.VISIBLE || fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
                float x = (float) (fx * web.getWidth()), y = (float) (fy * web.getHeight());
                long t = SystemClock.uptimeMillis();
                MotionEvent down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x, y, 0), up = MotionEvent.obtain(t, t + 60, MotionEvent.ACTION_UP, x, y, 0);
                web.onTouchEvent(down);
                web.onTouchEvent(up);
                down.recycle();
                up.recycle();
            });
        }
        @JavascriptInterface public void playing() { runOnUiThread(() -> { root.removeCallbacks(slow); cover.setVisibility(View.GONE); web.requestFocus(); if (!youtube()) showBar(); }); }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            JSONArray a = new JSONArray(list);
            for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); names.add(o.getString("n")); urls.add(o.getString("u"));
                List<String> more = new ArrayList<>();
                JSONArray m = o.optJSONArray("a");
                for (int k = 0; m != null && k < m.length(); k++) more.add(m.getString(k));
                spare.add(more);
            }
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
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.addJavascriptInterface(new Bridge(), "UzSite");
        web.setWebViewClient(new WebViewClient() {
            // Faqat shu telekanal sayti ichida qolamiz
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return r.isForMainFrame() && (youtube() || !sameSite(r.getUrl()));
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { note(r.getUrl(), String.valueOf(e.getDescription())); }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { note(r.getUrl(), "HTTP " + e.getStatusCode()); }
            // Sahifaning rasmlari yuklanib bo'lishini kutmaymiz
            @Override public void onPageCommitVisible(WebView v, String url) { onPageFinished(v, url); }
            @Override public void onPageFinished(WebView v, String url) {
                // YouTube'ning o'z sahifasi: pleyeri borligicha ko'rsatiladi
                if (current.startsWith("https://m.youtube.com/")) { root.removeCallbacks(slow); cover.setVisibility(View.GONE); return; }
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
        buildUi();
        setContentView(root);
        open(index);
    }

    private boolean sameSite(Uri u) {
        String a = Uri.parse(current).getHost(), h = u.getHost();
        return "https".equals(u.getScheme()) && a != null && h != null && (h.equals(a) || h.endsWith("." + a));
    }

    private void open(int i) {
        index = i;
        leaveFull();
        attempt = 0;
        problem = "";
        coverName.setText(names.get(i));
        barName.setText(names.get(i));
        load(urls.get(i));
        getSharedPreferences("p", MODE_PRIVATE).edit().putString("last", urls.get(i)).apply();
    }

    private void load(String url) {
        current = url;
        coverText.setText(label("load", "Yuklanmoqda…"));
        actions.setVisibility(View.GONE);
        busy.setVisibility(View.VISIBLE);
        cover.setVisibility(View.VISIBLE);
        bar.setVisibility(View.GONE);
        root.removeCallbacks(slow);
        root.postDelayed(slow, 20000);
        if (youtube()) web.loadDataWithBaseURL(APP_ORIGIN + "/", youtubePage(url), "text/html", "utf-8", null);
        else web.loadUrl(url);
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
        boolean live = true;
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
