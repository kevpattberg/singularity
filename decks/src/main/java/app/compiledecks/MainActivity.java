package app.compiledecks;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.Vibrator;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Compile Decks: Antippen, mit welchen Sets gespielt wird – dann bekommen
 * zwei Spieler je drei zufällige Decks (Protokolle).
 */
public class MainActivity extends Activity {

    static final int PLAYERS = 2;
    static final int DECKS_PER_PLAYER = 3;

    static final int BG = 0xFF0B0B10;
    static final int CARD = 0xFF16161F;
    static final int CARD_LINE = 0xFF262734;
    static final int INNER = 0xFF1E1F2A;
    static final int TEXT = 0xFFF2F2F5;
    static final int DIM = 0xFF8A8B99;
    static final int FAINT = 0xFF5A5B68;
    static final int ACCENT = 0xFFFFB300;
    static final int WARN = 0xFFFF6E6E;
    static final int[] PLAYER_COLORS = {0xFF40C4FF, 0xFFFF5252};

    private static final String PREFS = "compile_decks";

    private final SecureRandom rng = new SecureRandom();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private Vibrator vibrator;
    private float density;

    /** IDs der ausgewählten Sets. */
    private Set<String> sets;

    private View setupPage;
    private View resultPage;
    private ScrollView resultScroll;

    TextView drawButton;
    private TextView poolInfo;
    private final Map<String, SetViews> setViews = new LinkedHashMap<String, SetViews>();

    TextView rerollButton;
    TextView backButton;
    private LinearLayout resultList;
    private TextView resultSubtitle;
    private final ArrayList<TextView> starterBadges = new ArrayList<TextView>();
    Draw.Result lastResult;
    private List<Catalog.Protocol> lastPool;
    private final ArrayList<Slot> slots = new ArrayList<Slot>();
    private long spinStart;
    private boolean spinning;

    private static final class SetViews {
        LinearLayout card;
        ToggleView toggle;
        TextView title;
        TextView decks;
    }

    private static final class Slot {
        TextView name;
        TextView set;
        View dot;
        Catalog.Protocol target;
        long stopAt;
        boolean stopped;
    }

    // ================================================================ Lebenszyklus

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        setTheme(android.R.style.Theme_Material_NoActionBar);
        super.onCreate(savedInstanceState);
        density = getResources().getDisplayMetrics().density;
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        getWindow().setBackgroundDrawable(new ColorDrawable(BG));
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);

        Set<String> stored = prefs.getStringSet("sets", null);
        sets = stored == null ? Catalog.defaultSets() : new HashSet<String>(stored);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        setupPage = buildSetupPage();
        resultPage = buildResultPage();
        resultPage.setVisibility(View.GONE);
        root.addView(setupPage, new FrameLayout.LayoutParams(-1, -1));
        root.addView(resultPage, new FrameLayout.LayoutParams(-1, -1));
        // Ab Android 15 zeichnet die App hinter die Systemleisten: Abstand selbst einhalten.
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            @SuppressWarnings("deprecation")
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(),
                        in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
                return in.consumeSystemWindowInsets();
            }
        });
        setContentView(root);
        refresh();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (resultPage.getVisibility() == View.VISIBLE) {
            showSetup();
        } else {
            super.onBackPressed();
        }
    }

    // ================================================================ Zustand

    /** Alle Decks der ausgewählten Sets. */
    List<Catalog.Protocol> currentPool() {
        ArrayList<Catalog.Protocol> pool = new ArrayList<Catalog.Protocol>();
        for (Catalog.ProtocolSet set : Catalog.SETS) {
            if (!sets.contains(set.id)) continue;
            for (String p : set.protocols) pool.add(new Catalog.Protocol(p, set));
        }
        return pool;
    }

    static int needed() {
        return PLAYERS * DECKS_PER_PLAYER;
    }

    private void toggleSet(Catalog.ProtocolSet set, boolean on) {
        if (on) sets.add(set.id);
        else sets.remove(set.id);
        prefs.edit().putStringSet("sets", new HashSet<String>(sets)).apply();
        refresh();
    }

    private String selectedSetNames() {
        StringBuilder sb = new StringBuilder();
        for (Catalog.ProtocolSet set : Catalog.SETS) {
            if (!sets.contains(set.id)) continue;
            if (sb.length() > 0) sb.append(", ");
            sb.append(set.name);
        }
        return sb.toString();
    }

    // ================================================================ Seite 1: Sets wählen

    private View buildSetupPage() {
        LinearLayout page = vertical();
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout content = vertical();
        content.setPadding(dp(16), dp(24), dp(16), dp(24));
        scroll.addView(content);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        content.addView(text("Compile Decks", 30, TEXT, true));
        TextView sub = text("Tippt an, mit welchen Sets ihr spielt. Dann bekommt jeder von euch "
                + "3 zufällige Decks.", 15, DIM, false);
        sub.setPadding(0, dp(6), 0, dp(4));
        content.addView(sub);

        for (Catalog.ProtocolSet set : Catalog.SETS) content.addView(buildSetCard(set));

        TextView note = text("Inoffizielles Hilfsmittel für das Kartenspiel Compile von Michael Yang.",
                12, FAINT, false);
        note.setPadding(dp(4), dp(14), dp(4), 0);
        content.addView(note);

        page.addView(divider(), new LinearLayout.LayoutParams(-1, dp(1)));
        LinearLayout bar = vertical();
        bar.setPadding(dp(16), dp(10), dp(16), dp(14));
        poolInfo = text("", 14, DIM, false);
        poolInfo.setGravity(Gravity.CENTER);
        poolInfo.setPadding(0, 0, 0, dp(8));
        bar.addView(poolInfo);
        drawButton = button("Auslosen", true);
        drawButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startDraw();
            }
        });
        bar.addView(drawButton, new LinearLayout.LayoutParams(-1, dp(56)));
        page.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        return page;
    }

    private View buildSetCard(final Catalog.ProtocolSet set) {
        final SetViews sv = new SetViews();
        sv.card = card();
        LinearLayout header = horizontal();
        header.addView(dot(set.color), margins(dp(14), dp(14), 0, 0, dp(12), 0));
        LinearLayout titles = vertical();
        sv.title = text(set.name, 20, TEXT, true);
        titles.addView(sv.title);
        titles.addView(text((set.expansion ? "Erweiterung" : "Grundspiel") + " · "
                + set.protocols.length + " Decks", 13, DIM, false));
        header.addView(titles, new LinearLayout.LayoutParams(0, -2, 1f));
        sv.toggle = new ToggleView(this, set.color);
        sv.toggle.setContentDescription(set.name + " verwenden");
        sv.toggle.setListener(new ToggleView.Listener() {
            @Override
            public void onToggle(ToggleView v, boolean checked) {
                toggleSet(set, checked);
            }
        });
        header.addView(sv.toggle);
        sv.card.addView(header);

        StringBuilder sb = new StringBuilder();
        for (String p : set.protocols) {
            if (sb.length() > 0) sb.append("\u00A0· "); // Punkt bleibt am vorherigen Wort
            sb.append(p);
        }
        sv.decks = text(sb.toString(), 14, DIM, false);
        sv.decks.setLineSpacing(dp(3), 1f);
        sv.decks.setPadding(dp(26), dp(8), 0, 0);
        sv.card.addView(sv.decks);

        // Die ganze Karte ist antippbar.
        sv.card.setClickable(true);
        sv.card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                sv.toggle.performClick();
            }
        });
        setViews.put(set.id, sv);
        return sv.card;
    }

    private void refresh() {
        for (Catalog.ProtocolSet set : Catalog.SETS) {
            SetViews sv = setViews.get(set.id);
            boolean on = sets.contains(set.id);
            if (sv.toggle.isChecked() != on) sv.toggle.setChecked(on, sv.toggle.isAttachedToWindow());
            sv.card.setBackground(on ? rounded(mix(CARD, set.color, 0.10f), set.color, 18, 1.5f)
                    : rounded(CARD, CARD_LINE, 18, 1));
            sv.title.setTextColor(on ? TEXT : DIM);
            sv.decks.setTextColor(on ? 0xFFB9BAC6 : FAINT);
        }
        int pool = currentPool().size();
        boolean ok = pool >= needed();
        if (ok) {
            poolInfo.setText(pool + " Decks im Spiel · 2 Spieler × 3 Decks");
            poolInfo.setTextColor(DIM);
        } else {
            poolInfo.setText(pool == 0 ? "Bitte mindestens ein Set wählen"
                    : "Zu wenige Decks: " + needed() + " nötig, " + pool + " ausgewählt");
            poolInfo.setTextColor(WARN);
        }
        drawButton.setEnabled(ok);
        drawButton.setAlpha(ok ? 1f : 0.35f);
    }

    // ================================================================ Seite 2: Ergebnis

    private View buildResultPage() {
        LinearLayout page = vertical();
        resultScroll = new ScrollView(this);
        resultScroll.setFillViewport(true);
        LinearLayout content = vertical();
        content.setPadding(dp(16), dp(24), dp(16), dp(24));
        resultScroll.addView(content);
        page.addView(resultScroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        content.addView(text("Auslosung", 30, TEXT, true));
        resultSubtitle = text("", 15, DIM, false);
        resultSubtitle.setPadding(0, dp(6), 0, dp(4));
        content.addView(resultSubtitle);
        resultList = vertical();
        content.addView(resultList);

        page.addView(divider(), new LinearLayout.LayoutParams(-1, dp(1)));
        LinearLayout bar = horizontal();
        bar.setPadding(dp(16), dp(12), dp(16), dp(14));
        backButton = button("Sets ändern", false);
        backButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showSetup();
            }
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(56), 1f);
        lp.rightMargin = dp(10);
        bar.addView(backButton, lp);
        rerollButton = button("Neu auslosen", true);
        rerollButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startDraw();
            }
        });
        bar.addView(rerollButton, new LinearLayout.LayoutParams(0, dp(56), 1.3f));
        page.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        return page;
    }

    private void showSetup() {
        handler.removeCallbacks(spinTick);
        spinning = false;
        resultPage.setVisibility(View.GONE);
        setupPage.setVisibility(View.VISIBLE);
    }

    void startDraw() {
        List<Catalog.Protocol> pool = currentPool();
        if (pool.size() < needed()) return;
        lastPool = pool;
        lastResult = Draw.draw(pool, PLAYERS, DECKS_PER_PLAYER, rng);
        buildResultViews();
        setupPage.setVisibility(View.GONE);
        resultPage.setVisibility(View.VISIBLE);
        resultScroll.scrollTo(0, 0);
        spinStart = SystemClock.uptimeMillis();
        spinning = true;
        handler.removeCallbacks(spinTick);
        handler.post(spinTick);
    }

    private void buildResultViews() {
        resultSubtitle.setText("Aus " + lastPool.size() + " Decks · " + selectedSetNames());
        resultList.removeAllViews();
        slots.clear();
        starterBadges.clear();
        for (int p = 0; p < PLAYERS; p++) {
            LinearLayout card = card();
            card.setBackground(rounded(CARD, withAlpha(PLAYER_COLORS[p], 0.55f), 18, 1.5f));
            LinearLayout header = horizontal();
            header.addView(dot(PLAYER_COLORS[p]), margins(dp(12), dp(12), 0, 0, dp(10), 0));
            header.addView(text("Spieler " + (p + 1), 20, PLAYER_COLORS[p], true),
                    new LinearLayout.LayoutParams(0, -2, 1f));
            TextView badge = text("BEGINNT", 12, BG, true);
            badge.setLetterSpacing(0.08f);
            badge.setPadding(dp(10), dp(4), dp(10), dp(4));
            badge.setBackground(rounded(PLAYER_COLORS[p], 0, 12, 0));
            badge.setVisibility(View.INVISIBLE);
            header.addView(badge);
            starterBadges.add(badge);
            card.addView(header);
            List<Catalog.Protocol> hand = lastResult.hands.get(p);
            for (int j = 0; j < hand.size(); j++) {
                Slot s = new Slot();
                s.target = hand.get(j);
                // Abwechselnd aufdecken: Spieler 1, Spieler 2, Spieler 1, ...
                s.stopAt = 450 + (j * PLAYERS + p) * 300L;
                LinearLayout row = horizontal();
                row.setBackground(rounded(INNER, 0, 12, 0));
                row.setPadding(dp(14), dp(10), dp(14), dp(10));
                LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(-1, -2);
                rp.topMargin = dp(10);
                LinearLayout texts = vertical();
                s.name = text("", 24, TEXT, true);
                s.set = text("", 13, DIM, false);
                texts.addView(s.name);
                texts.addView(s.set);
                row.addView(texts, new LinearLayout.LayoutParams(0, -2, 1f));
                s.dot = dot(0xFF000000);
                row.addView(s.dot, margins(dp(10), dp(10), dp(10), 0, 0, 0));
                card.addView(row, rp);
                slots.add(s);
                showInSlot(s, randomFromPool(), false);
            }
            resultList.addView(card);
        }
        rerollButton.setEnabled(false);
        rerollButton.setAlpha(0.5f);
    }

    private Catalog.Protocol randomFromPool() {
        return lastPool.get(rng.nextInt(lastPool.size()));
    }

    private void showInSlot(Slot s, Catalog.Protocol p, boolean fin) {
        s.name.setText(p.name);
        s.name.setTextColor(fin ? TEXT : FAINT);
        s.set.setText(p.set.name);
        s.set.setTextColor(fin ? p.set.color : FAINT);
        ((GradientDrawable) s.dot.getBackground()).setColor(fin ? p.set.color : FAINT);
    }

    private final Runnable spinTick = new Runnable() {
        @Override
        public void run() {
            if (!spinning) return;
            long t = SystemClock.uptimeMillis() - spinStart;
            boolean all = true;
            for (Slot s : slots) {
                if (s.stopped) continue;
                if (t >= s.stopAt) {
                    s.stopped = true;
                    showInSlot(s, s.target, true);
                    s.name.setPivotX(0);
                    s.name.setScaleX(1.18f);
                    s.name.setScaleY(1.18f);
                    s.name.animate().scaleX(1f).scaleY(1f).setDuration(220).start();
                    vibrate(new long[]{0, 12});
                } else {
                    all = false;
                    showInSlot(s, randomFromPool(), false);
                }
            }
            if (all) {
                spinning = false;
                TextView badge = starterBadges.get(lastResult.starter);
                badge.setAlpha(0f);
                badge.setScaleX(0.6f);
                badge.setScaleY(0.6f);
                badge.setVisibility(View.VISIBLE);
                badge.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(260).start();
                rerollButton.setEnabled(true);
                rerollButton.setAlpha(1f);
                vibrate(new long[]{0, 40, 60, 90});
            } else {
                handler.postDelayed(this, 60);
            }
        }
    };

    boolean isSpinning() {
        return spinning;
    }

    // ================================================================ Bausteine

    private LinearLayout vertical() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private LinearLayout horizontal() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }

    private LinearLayout card() {
        LinearLayout c = vertical();
        c.setBackground(rounded(CARD, CARD_LINE, 18, 1));
        c.setPadding(dp(16), dp(14), dp(16), dp(16));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(12);
        c.setLayoutParams(lp);
        return c;
    }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private TextView button(String s, boolean primary) {
        TextView b = text(s, 17, primary ? BG : TEXT, true);
        b.setGravity(Gravity.CENTER);
        b.setBackground(primary ? rounded(ACCENT, 0, 28, 0) : rounded(0, 0xFF44455A, 28, 1.5f));
        b.setClickable(true);
        b.setFocusable(true);
        return b;
    }

    /** Farbiger Punkt; die Größe kommt aus den LayoutParams. */
    private View dot(int color) {
        View v = new View(this);
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.OVAL);
        d.setColor(color);
        v.setBackground(d);
        return v;
    }

    private View divider() {
        View v = new View(this);
        v.setBackgroundColor(CARD_LINE);
        return v;
    }

    private static LinearLayout.LayoutParams margins(int w, int h, int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, h);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private GradientDrawable rounded(int fill, int stroke, float radiusDp, float strokeDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) d.setStroke(dp(strokeDp), stroke);
        return d;
    }

    @SuppressWarnings("deprecation")
    private void vibrate(long[] pattern) {
        try {
            if (vibrator != null && vibrator.hasVibrator()) vibrator.vibrate(pattern, -1);
        } catch (RuntimeException ignored) {
            // nur Zusatz
        }
    }

    private int dp(float v) {
        return Math.round(v * density);
    }

    static int withAlpha(int color, float a) {
        return (color & 0x00FFFFFF) | (Math.round(255 * a) << 24);
    }

    private static int mix(int a, int b, float t) {
        int r = Math.round(((a >> 16) & 0xFF) + ((((b >> 16) & 0xFF) - ((a >> 16) & 0xFF)) * t));
        int g = Math.round(((a >> 8) & 0xFF) + ((((b >> 8) & 0xFF) - ((a >> 8) & 0xFF)) * t));
        int bl = Math.round((a & 0xFF) + (((b & 0xFF) - (a & 0xFF)) * t));
        return 0xFF000000 | (r << 16) | (g << 8) | bl;
    }
}
