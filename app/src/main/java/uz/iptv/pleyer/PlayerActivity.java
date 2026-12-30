package uz.iptv.pleyer;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ArrayAdapter;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.TrackSelectionDialogBuilder;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

@OptIn(markerClass = UnstableApi.class)
public class PlayerActivity extends Activity {
    static String list;
    static String labels = "{}";
    static String all = "[]";
    private final List<String> names = new ArrayList<>();
    // Havola bo'yicha kanal raqami va yaqin ko'rsatuvlar [boshlanish, tugash, nom]
    private final Map<String, String> numbers = new HashMap<>();
    private final Map<String, JSONArray> guide = new HashMap<>();
    private String typed = "";
    private TextView number;
    private final List<String> urls = new ArrayList<>();
    private final Set<Integer> retried = new HashSet<>();
    private int index;
    private ExoPlayer player;
    private PlayerView view;
    private TextView title;
    private Button quality;
    private Button peekButton;
    private Button listButton;
    private ListView channels;
    private LinearLayout drawer;
    private Button drawerButton;
    private TextView drawerTitle;
    private ArrayAdapter<String> rows;
    // Ro'yxatda ko'rsatilayotgan bo'lim; ijro etilayotgani names/urls da
    private List<String> shownNames, shownUrls;
    private String shownGroup;
    private boolean groupMode;
    private Map<String, List<String[]>> groups;
    // Ko'rib chiqish oynasi: qo'shni kanallar 3 soniyadan
    private FrameLayout pip;
    private PlayerView pipView;
    private TextView pipTitle;
    private ExoPlayer pipPlayer;
    private int pipIndex = -1, pipDir = 1, pipCount, previous = -1;
    private boolean pipShown, pipRetried;
    private final Runnable pipNext = this::peek;

    private static String label(String key, String fallback) {
        try { return new JSONObject(labels).optString(key, fallback); } catch (Exception e) { return fallback; }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            JSONArray a = new JSONArray(list);
            for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); names.add(o.getString("n")); urls.add(o.getString("u")); numbers.put(o.getString("u"), o.optString("k")); if (o.optJSONArray("e") != null) guide.put(o.getString("u"), o.getJSONArray("e")); }
        } catch (Exception e) { finish(); return; }
        index = b != null ? b.getInt("index") : getIntent().getIntExtra("index", 0);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        view = new PlayerView(this);
        view.setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING);
        view.setControllerShowTimeoutMs(4000);
        view.setShowSubtitleButton(true);
        view.setControllerAutoShow(false);
        root.addView(view, new FrameLayout.LayoutParams(-1, -1));
        int p = (int) (16 * getResources().getDisplayMetrics().density);
        title = new TextView(this);
        title.setTextSize(22);
        title.setTextColor(0xFFFFFFFF);
        title.setPadding(p, p, p, p);
        title.setShadowLayer(6, 0, 1, 0xFF000000);
        root.addView(title, new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START));
        quality = new Button(this);
        quality.setText(label("q", "Sifat"));
        quality.setOnClickListener(v -> new TrackSelectionDialogBuilder(this, label("q", "Sifat"), player, C.TRACK_TYPE_VIDEO).build().show());
        FrameLayout.LayoutParams q = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        q.setMargins(p, p, p, p);
        root.addView(quality, q);
        peekButton = new Button(this);
        peekButton.setText(label("peek", "Ko'rib chiqish"));
        peekButton.setOnClickListener(v -> { view.hideController(); preview(1); });
        FrameLayout.LayoutParams pb = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        pb.setMargins(p, p, p + (int) (110 * getResources().getDisplayMetrics().density), p);
        root.addView(peekButton, pb);
        peekButton.setVisibility(View.GONE);
        listButton = new Button(this);
        listButton.setText(label("chans", "Kanallar"));
        listButton.setOnClickListener(v -> openList());
        FrameLayout.LayoutParams lb = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        lb.setMargins(p, p, p + (int) (260 * getResources().getDisplayMetrics().density), p);
        root.addView(listButton, lb);
        listButton.setVisibility(View.GONE);
        view.setControllerVisibilityListener((PlayerView.ControllerVisibilityListener) v -> { title.setVisibility(v); quality.setVisibility(v); peekButton.setVisibility(v); listButton.setVisibility(v); });

        int w = Math.max(getResources().getDisplayMetrics().widthPixels, getResources().getDisplayMetrics().heightPixels) * 34 / 100;
        pip = new FrameLayout(this);
        pip.setBackgroundColor(0xFFFFC24B);
        pip.setPadding(p / 5, p / 5, p / 5, p / 5);
        pipView = new PlayerView(this);
        pipView.setUseController(false);
        if (pipView.getVideoSurfaceView() instanceof SurfaceView) ((SurfaceView) pipView.getVideoSurfaceView()).setZOrderMediaOverlay(true);
        pip.addView(pipView, new FrameLayout.LayoutParams(-1, w * 9 / 16, Gravity.TOP));
        pipTitle = new TextView(this);
        pipTitle.setTextColor(0xFFFFFFFF);
        pipTitle.setBackgroundColor(0xFF17202A);
        pipTitle.setTextSize(16);
        pipTitle.setSingleLine(true);
        pipTitle.setPadding(p / 2, p / 3, p / 2, p / 3);
        FrameLayout.LayoutParams pt = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        pt.topMargin = w * 9 / 16;
        pip.addView(pipTitle, pt);
        pip.setOnClickListener(v -> accept());
        pip.setVisibility(View.GONE);
        FrameLayout.LayoutParams pp = new FrameLayout.LayoutParams(w, -2, Gravity.TOP | Gravity.END);
        pp.setMargins(p, p, p, p);
        root.addView(pip, pp);
        // To'liq ekranda kanallar ro'yxati
        channels = new ListView(this);
        channels.setBackgroundColor(0xEE0A1830);
        channels.setChoiceMode(ListView.CHOICE_MODE_SINGLE);
        channels.setAdapter(rows = new ArrayAdapter<String>(this, android.R.layout.simple_list_item_activated_1, new ArrayList<String>()) {
            @Override public View getView(int i, View old, ViewGroup parent) {
                TextView t = (TextView) super.getView(i, old, parent);
                t.setTextColor(0xFFEEF4FA);
                t.setTextSize(18);
                t.setSingleLine(true);
                return t;
            }
        });
        channels.setOnItemClickListener((parent, item, i, id) -> choose(i));
        channels.setBackgroundColor(0);
        shownNames = names;
        shownUrls = urls;
        shownGroup = label("cur", "");
        drawer = new LinearLayout(this);
        drawer.setOrientation(LinearLayout.VERTICAL);
        drawer.setBackgroundColor(0xEE0A1830);
        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.setPadding(p / 2, p / 3, p / 2, p / 3);
        drawerButton = new Button(this);
        drawerButton.setOnClickListener(v -> showRows(!groupMode));
        head.addView(drawerButton);
        drawerTitle = new TextView(this);
        drawerTitle.setTextColor(0xFFFFB938);
        drawerTitle.setTextSize(18);
        drawerTitle.setSingleLine(true);
        drawerTitle.setPadding(p, 0, 0, 0);
        head.addView(drawerTitle);
        drawer.addView(head);
        drawer.addView(channels, new LinearLayout.LayoutParams(-1, 0, 1));
        drawer.setVisibility(View.GONE);
        root.addView(drawer, new FrameLayout.LayoutParams(w * 5 / 4, -1, Gravity.START));
        view.setOnTouchListener((v, e) -> {
            if (drawer.getVisibility() != View.VISIBLE) return false;
            if (e.getAction() == MotionEvent.ACTION_UP) closeList();
            return true;
        });
        number = new TextView(this);
        number.setTextSize(48);
        number.setTextColor(0xFFFFB938);
        number.setBackgroundColor(0xEE0A1830);
        number.setPadding(p * 2, p / 2, p * 2, p / 2);
        number.setVisibility(View.GONE);
        FrameLayout.LayoutParams np = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        np.setMargins(p, p, p, p);
        root.addView(number, np);
        quality.setVisibility(View.GONE);
        setContentView(root);
        SharedPreferences prefs = getSharedPreferences("p", MODE_PRIVATE);
        if (getPackageManager().hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN) && !prefs.getBoolean("swiped", false)) {
            prefs.edit().putBoolean("swiped", true).apply();
            Toast.makeText(this, label("swipe", "Kanal almashtirish uchun ekranni suring"), Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onStart() {
        super.onStart();
        if (view == null) return;
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory().setUserAgent("IPTV-Pleyer/1.0").setAllowCrossProtocolRedirects(true);
        player = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http))).build();
        List<MediaItem> items = new ArrayList<>();
        for (String u : urls) items.add(MediaItem.fromUri(u));
        player.addListener(new Player.Listener() {
            @Override public void onMediaItemTransition(MediaItem item, int reason) {
                int i = player.getCurrentMediaItemIndex();
                if (i != index) previous = index;
                index = i;
                remember();
                showTitle();
            }
            @Override public void onPlayerError(PlaybackException e) {
                int i = player.getCurrentMediaItemIndex();
                // Kengaytmasiz HLS havolalar uchun ikkinchi urinish
                if (retried.add(i)) {
                    boolean live = e.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW;
                    if (!live) player.replaceMediaItem(i, new MediaItem.Builder().setUri(urls.get(i)).setMimeType(MimeTypes.APPLICATION_M3U8).build());
                    player.seekToDefaultPosition(i);
                    player.prepare();
                } else {
                    Toast.makeText(PlayerActivity.this, label("fail", "Kanal ochilmadi") + " (" + e.getErrorCodeName() + ")", Toast.LENGTH_LONG).show();
                }
            }
        });
        view.setPlayer(player);
        remember();
        title.removeCallbacks(countTime);
        title.postDelayed(countTime, 10000);
        showTitle();
        player.setMediaItems(items, index, C.TIME_UNSET);
        player.setPlayWhenReady(true);
        player.prepare();
    }

    private final Runnable hideTitle = () -> { if (!view.isControllerFullyVisible()) title.setVisibility(View.GONE); };

    private String heading() {
        String u = urls.get(index), n = numbers.get(u);
        StringBuilder b = new StringBuilder(n == null || n.isEmpty() ? "" : n + ". ").append(names.get(index));
        JSONArray g = guide.get(u);
        SimpleDateFormat f = new SimpleDateFormat("HH:mm", Locale.US);
        long now = System.currentTimeMillis();
        for (int i = 0, shown = 0; g != null && i < g.length() && shown < 2; i++) {
            JSONArray p = g.optJSONArray(i);
            if (p == null || p.optLong(1) <= now) continue;
            b.append("\n").append(f.format(new Date(p.optLong(0)))).append("  ").append(p.optString(2));
            shown++;
        }
        return b.toString();
    }

    private final Runnable goNumber = this::openNumber;

    private void digit(int d) {
        if (typed.length() < 5) typed += d;
        number.setText(typed);
        number.setVisibility(View.VISIBLE);
        number.removeCallbacks(goNumber);
        number.postDelayed(goNumber, 1500);
    }

    private void openNumber() {
        String want = typed.replaceFirst("^0+(?=.)", "");
        typed = "";
        number.setVisibility(View.GONE);
        for (int i = 0; i < urls.size(); i++) if (want.equals(numbers.get(urls.get(i)))) { if (i != index) open(i); return; }
        String name = label("all", "Barchasi");
        List<String[]> every = groups().get(name);
        for (int i = 0; every != null && i < every.size(); i++) {
            if (!want.equals(numbers.get(every.get(i)[1]))) continue;
            shownGroup = name;
            shownNames = new ArrayList<>();
            shownUrls = new ArrayList<>();
            for (String[] c : every) { shownNames.add(c[0]); shownUrls.add(c[1]); }
            groupMode = false;
            choose(i);
            return;
        }
        Toast.makeText(this, label("none", "Kanal topilmadi."), Toast.LENGTH_SHORT).show();
    }

    private void showTitle() {
        title.setText(heading());
        title.setVisibility(View.VISIBLE);
        title.removeCallbacks(hideTitle);
        title.postDelayed(hideTitle, 4000);
    }

    private void openList() {
        closePip();
        view.hideController();
        drawer.setVisibility(View.VISIBLE);
        showRows(false);
    }

    private void closeList() { drawer.setVisibility(View.GONE); view.requestFocus(); }

    private Map<String, List<String[]>> groups() {
        if (groups != null) return groups;
        groups = new LinkedHashMap<>();
        List<String[]> every = new ArrayList<>();
        groups.put(label("all", "Barchasi"), every);
        try {
            JSONArray a = new JSONArray(all);
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                String[] c = {o.getString("n"), o.getString("u")};
                every.add(c);
                numbers.put(c[1], o.optString("k"));
                String g = o.getString("g");
                if (!groups.containsKey(g)) groups.put(g, new ArrayList<>());
                groups.get(g).add(c);
            }
        } catch (Exception e) { /* guruhlarsiz ham ro'yxat ishlaydi */ }
        return groups;
    }

    private void showRows(boolean asGroups) {
        groupMode = asGroups;
        List<String> items = asGroups ? new ArrayList<>(groups().keySet()) : shownNames;
        rows.clear();
        rows.addAll(items);
        drawerButton.setText("\u2039 " + (asGroups ? label("chans", "Kanallar") : label("groups", "Guruhlar")));
        drawerTitle.setText(asGroups ? label("groups", "Guruhlar") : shownGroup);
        int at = asGroups ? items.indexOf(shownGroup) : shownUrls.indexOf(urls.get(index));
        channels.clearChoices();
        if (at >= 0) channels.setItemChecked(at, true);
        final int to = Math.max(0, at);
        channels.requestFocus();
        channels.post(() -> channels.setSelectionFromTop(to, channels.getHeight() / 3));
    }

    private void choose(int i) {
        if (groupMode) {
            shownGroup = rows.getItem(i);
            shownNames = new ArrayList<>();
            shownUrls = new ArrayList<>();
            for (String[] c : groups().get(shownGroup)) { shownNames.add(c[0]); shownUrls.add(c[1]); }
            showRows(false);
            return;
        }
        if (shownUrls == urls) { if (i != index) open(i); closeList(); return; }
        // Boshqa bo'limdan tanlandi: pleyer navbatini shu bo'limga almashtiramiz
        int from = Math.max(0, i - 250), to = Math.min(shownUrls.size(), i + 250);
        List<String> n = new ArrayList<>(shownNames.subList(from, to)), u = new ArrayList<>(shownUrls.subList(from, to));
        names.clear();
        names.addAll(n);
        urls.clear();
        urls.addAll(u);
        shownNames = names;
        shownUrls = urls;
        retried.clear();
        previous = -1;
        index = i - from;
        List<MediaItem> items = new ArrayList<>();
        for (String x : urls) items.add(MediaItem.fromUri(x));
        player.setMediaItems(items, index, C.TIME_UNSET);
        player.prepare();
        player.play();
        remember();
        showTitle();
        closeList();
    }

    private final Runnable markSeen = () -> {
        if (player == null || !player.isPlaying()) return;
        try {
            JSONArray a = new JSONArray(getSharedPreferences("p", MODE_PRIVATE).getString("seen", "[]"));
            a.put(urls.get(index));
            if (a.length() > 30) a.remove(0);
            getSharedPreferences("p", MODE_PRIVATE).edit().putString("seen", a.toString()).apply();
        } catch (Exception e) { /* tarix muhim emas */ }
    };

    // Har 10 soniyada ko'rilgan vaqt yoziladi ("Sevimli bekat" uchun)
    private final Runnable countTime = new Runnable() {
        @Override public void run() {
            if (player == null) return;
            title.postDelayed(this, 10000);
            if (!player.isPlaying()) return;
            try {
                JSONObject all = new JSONObject(getSharedPreferences("p", MODE_PRIVATE).getString("watch", "{}"));
                String u = urls.get(index), hour = String.valueOf(System.currentTimeMillis() / 3600000L);
                JSONObject w = all.optJSONObject(u);
                if (w == null) all.put(u, w = new JSONObject());
                w.put(hour, w.optInt(hour) + 10);
                getSharedPreferences("p", MODE_PRIVATE).edit().putString("watch", all.toString()).apply();
            } catch (Exception e) { /* hisob muhim emas */ }
        }
    };

    private void remember() {
        title.removeCallbacks(markSeen);
        title.postDelayed(markSeen, 8000);
        getSharedPreferences("p", MODE_PRIVATE).edit().putString("last", urls.get(index)).apply(); }

    private void preview(int d) {
        if (urls.size() < 2 || player == null) return;
        if (pipPlayer == null) {
            pipIndex = player.getCurrentMediaItemIndex();
            DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory().setUserAgent("IPTV-Pleyer/1.0").setAllowCrossProtocolRedirects(true);
            pipPlayer = new ExoPlayer.Builder(this)
                    .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http))).build();
            // Kichik oyna uchun ovozsiz va past sifat yetarli
            pipPlayer.setTrackSelectionParameters(pipPlayer.getTrackSelectionParameters().buildUpon()
                    .setMaxVideoSize(854, 480).setTrackTypeDisabled(C.TRACK_TYPE_AUDIO, true).build());
            pipPlayer.addListener(new Player.Listener() {
                @Override public void onRenderedFirstFrame() {
                    if (pipShown) return;
                    pipShown = true;
                    pip.removeCallbacks(pipNext);
                    pip.postDelayed(pipNext, 3000);
                }
                @Override public void onPlayerError(PlaybackException e) {
                    if (pipPlayer == null) return;
                    if (!pipRetried) {
                        pipRetried = true;
                        pipPlayer.setMediaItem(new MediaItem.Builder().setUri(urls.get(pipIndex)).setMimeType(MimeTypes.APPLICATION_M3U8).build());
                        pipPlayer.prepare();
                    } else { pip.removeCallbacks(pipNext); pip.post(pipNext); }
                }
            });
            pipView.setPlayer(pipPlayer);
            pip.setVisibility(View.VISIBLE);
        }
        pipDir = d;
        pipCount = 0;
        peek();
    }

    private void peek() {
        if (pipPlayer == null || player == null) return;
        pip.removeCallbacks(pipNext);
        if (pipCount++ >= 20) { closePip(); return; }
        int n = urls.size();
        pipIndex = (pipIndex + pipDir + n) % n;
        if (pipIndex == player.getCurrentMediaItemIndex()) pipIndex = (pipIndex + pipDir + n) % n;
        pipShown = false;
        pipRetried = false;
        pipTitle.setText(names.get(pipIndex));
        pipPlayer.setMediaItem(MediaItem.fromUri(urls.get(pipIndex)));
        pipPlayer.setPlayWhenReady(true);
        pipPlayer.prepare();
        pip.postDelayed(pipNext, 8000); // ochilmagan kanal o'tkazib yuboriladi
    }

    private void accept() { if (pipPlayer != null) open(pipIndex); }

    private void closePip() {
        if (pipPlayer == null) return;
        pip.removeCallbacks(pipNext);
        pipView.setPlayer(null);
        pipPlayer.release();
        pipPlayer = null;
        pip.setVisibility(View.GONE);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { if (drawer != null && drawer.getVisibility() == View.VISIBLE) { if (groupMode) showRows(false); else closeList(); } else if (pipPlayer != null) closePip(); else super.onBackPressed(); }

    private void step(int d) {
        int n = urls.size();
        open((player.getCurrentMediaItemIndex() + d + n) % n);
    }

    private void open(int i) {
        closePip();
        retried.remove(i);
        player.seekToDefaultPosition(i);
        player.prepare();
        player.play();
    }

    // Svayp: chapga yoki tepaga - keyingi, o'ngga yoki pastga - oldingi kanal
    private float downX, downY;
    private boolean swiping;

    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        float dp = getResources().getDisplayMetrics().density;
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
            downX = e.getX();
            downY = e.getY();
            int w = getWindow().getDecorView().getWidth(), h = getWindow().getDecorView().getHeight();
            boolean edge = downX < 24 * dp || downX > w - 24 * dp || downY < 24 * dp || downY > h - 24 * dp;
            boolean controls = view != null && view.isControllerFullyVisible() && downY > h * 0.72f;
            boolean open = drawer != null && drawer.getVisibility() == View.VISIBLE;
            swiping = player != null && !edge && !controls && !open;
        } else if (e.getActionMasked() == MotionEvent.ACTION_POINTER_DOWN) {
            swiping = false;
        } else if (e.getActionMasked() == MotionEvent.ACTION_UP && swiping) {
            swiping = false;
            float dx = e.getX() - downX, dy = e.getY() - downY, ax = Math.abs(dx), ay = Math.abs(dy);
            int d = ax > 70 * dp && ax > ay * 1.5f ? (dx < 0 ? 1 : -1) : ay > 70 * dp && ay > ax * 1.5f ? (dy < 0 ? 1 : -1) : 0;
            if (d != 0 && e.getEventTime() - e.getDownTime() < 700) {
                MotionEvent cancel = MotionEvent.obtain(e);
                cancel.setAction(MotionEvent.ACTION_CANCEL);
                super.dispatchTouchEvent(cancel);
                cancel.recycle();
                step(d);
                return true;
            }
        }
        return super.dispatchTouchEvent(e);
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        boolean free = view != null && !view.isControllerFullyVisible();
        boolean first = e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0;
        boolean listOpen = drawer != null && drawer.getVisibility() == View.VISIBLE;
        if (listOpen && channels.hasFocus() && (k == KeyEvent.KEYCODE_DPAD_LEFT || k == KeyEvent.KEYCODE_DPAD_RIGHT)) {
            if (first) { if (k == KeyEvent.KEYCODE_DPAD_LEFT && !groupMode) showRows(true); else if (k == KeyEvent.KEYCODE_DPAD_RIGHT && groupMode) showRows(false); else closeList(); }
            return true;
        }
        int n = k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9 ? k - KeyEvent.KEYCODE_0 : k >= KeyEvent.KEYCODE_NUMPAD_0 && k <= KeyEvent.KEYCODE_NUMPAD_9 ? k - KeyEvent.KEYCODE_NUMPAD_0 : -1;
        if (n >= 0 && player != null && !listOpen) {
            if (first) digit(n);
            return true;
        }
        if (player != null && !listOpen) {
            Runnable act = null;
            if (k == KeyEvent.KEYCODE_CHANNEL_UP) act = () -> step(1);
            else if (k == KeyEvent.KEYCODE_CHANNEL_DOWN) act = () -> step(-1);
            else if (free && k == KeyEvent.KEYCODE_DPAD_UP) act = () -> preview(1);
            else if (free && k == KeyEvent.KEYCODE_DPAD_DOWN) act = () -> preview(-1);
            else if (free && k == KeyEvent.KEYCODE_DPAD_LEFT) act = () -> { if (pipPlayer == null && previous >= 0) open(previous); };
            else if (pipPlayer != null && (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER)) act = this::accept;
            else if (free && (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER || k == KeyEvent.KEYCODE_MENU)) act = this::openList;
            if (act != null) {
                if (first) act.run();
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putInt("index", index); }

    @Override protected void onStop() {
        super.onStop();
        if (number != null) number.removeCallbacks(goNumber);
        if (title != null) { title.removeCallbacks(markSeen); title.removeCallbacks(countTime); }
        closePip();
        if (player != null) { view.setPlayer(null); player.release(); player = null; }
    }
}
