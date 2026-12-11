package app.compiledecks;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.Vibrator;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Compile Decks: Auswahl, mit welchen Protokollen (Decks) gespielt wird, und
 * zufällige Zuteilung an die Spieler.
 */
public class MainActivity extends Activity {

    static final int BG = 0xFF0B0B10;
    static final int CARD = 0xFF16161F;
    static final int CARD_LINE = 0xFF262734;
    static final int INNER = 0xFF1E1F2A;
    static final int TEXT = 0xFFF2F2F5;
    static final int DIM = 0xFF8A8B99;
    static final int FAINT = 0xFF5A5B68;
    static final int ACCENT = 0xFFFFB300;
    static final int WARN = 0xFFFF6E6E;
    static final int[] PLAYER_COLORS = {0xFF40C4FF, 0xFFFF5252, 0xFF69F0AE, 0xFFE040FB};

    static final int MIN_PLAYERS = 1;
    static final int MAX_PLAYERS = 4;
    static final int MIN_PER_PLAYER = 1;
    static final int MAX_PER_PLAYER = 4;

    private static final String PREFS = "compile_decks";

    private final SecureRandom rng = new SecureRandom();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private Vibrator vibrator;
    private float density;

    private Set<String> enabled;
    private final ArrayList<String> custom = new ArrayList<String>();
    private int players;
    private int perPlayer;
    private final String[] names = new String[MAX_PLAYERS];

    // Seiten
    private View setupPage;
    private View resultPage;
    private ScrollView resultScroll;

    // Auswahl
    TextView drawButton;
    private TextView poolInfo;
    private TextView playersValue;
    private TextView perPlayerValue;
    private LinearLayout nameFields;
    private FlowLayout customFlow;
    private final Map<String, SetViews> setViews = new LinkedHashMap<String, SetViews>();

    // Ergebnis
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
        TextView count;
        ToggleView toggle;
        final ArrayList<TextView> chips = new ArrayList<TextView>();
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
        loadState();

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
        refreshAll();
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

    private void loadState() {
        Set<String> stored = prefs.getStringSet("enabled", null);
        enabled = stored == null ? Catalog.defaultEnabled() : new HashSet<String>(stored);
        custom.clear();
        Set<String> c = prefs.getStringSet("custom", null);
        if (c != null) custom.addAll(c);
        Collections.sort(custom, String.CASE_INSENSITIVE_ORDER);
        players = clamp(prefs.getInt("players", 2), MIN_PLAYERS, MAX_PLAYERS);
        perPlayer = clamp(prefs.getInt("perPlayer", 3), MIN_PER_PLAYER, MAX_PER_PLAYER);
        for (int i = 0; i < MAX_PLAYERS; i++) {
            names[i] = prefs.getString("name" + i, "");
        }
    }

    private void saveState() {
        SharedPreferences.Editor e = prefs.edit();
        e.putStringSet("enabled", new HashSet<String>(enabled));
        e.putStringSet("custom", new HashSet<String>(custom));
        e.putInt("players", players);
        e.putInt("perPlayer", perPlayer);
        for (int i = 0; i < MAX_PLAYERS; i++) e.putString("name" + i, names[i]);
        e.apply();
    }

    String playerName(int i) {
        String n = names[i] == null ? "" : names[i].trim();
        return n.isEmpty() ? "Spieler " + (i + 1) : n;
    }

    /** Alle aktuell ausgewählten Decks. */
    List<Catalog.Protocol> currentPool() {
        ArrayList<Catalog.Protocol> pool = new ArrayList<Catalog.Protocol>();
        for (Catalog.ProtocolSet set : Catalog.SETS) {
            for (String p : set.protocols) {
                if (enabled.contains(Catalog.key(set, p))) pool.add(new Catalog.Protocol(p, set));
            }
        }
        for (String p : custom) {
            if (enabled.contains(Catalog.key(Catalog.CUSTOM, p))) {
                pool.add(new Catalog.Protocol(p, Catalog.CUSTOM));
            }
        }
        return pool;
    }

    int needed() {
        return players * perPlayer;
    }

    // ================================================================ Seite 1: Auswahl

    private View buildSetupPage() {
        LinearLayout page = vertical();
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout content = vertical();
        content.setPadding(dp(16), dp(24), dp(16), dp(24));
        // Den ersten Fokus bekommt der Inhalt, nicht das Namensfeld (kein Cursor/keine Tastatur beim Start).
        content.setFocusable(true);
        content.setFocusableInTouchMode(true);
        scroll.addView(content);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        content.addView(text("Compile Decks", 30, TEXT, true));
        TextView sub = text("Wählt aus, mit welchen Decks ihr spielt. Dann lost die App aus, "
                + "wer welche Protokolle bekommt.", 15, DIM, false);
        sub.setPadding(0, dp(6), 0, dp(8));
        content.addView(sub);

        // Spieler
        LinearLayout pc = card();
        pc.addView(cardTitle("Spieler"));
        playersValue = new TextView(this);
        pc.addView(stepperRow("Anzahl Spieler", playersValue, new Step() {
            @Override
            public void change(int d) {
                players = clamp(players + d, MIN_PLAYERS, MAX_PLAYERS);
                rebuildNameFields();
                changed();
            }
        }));
        perPlayerValue = new TextView(this);
        pc.addView(stepperRow("Decks pro Spieler", perPlayerValue, new Step() {
            @Override
            public void change(int d) {
                perPlayer = clamp(perPlayer + d, MIN_PER_PLAYER, MAX_PER_PLAYER);
                changed();
            }
        }));
        nameFields = vertical();
        nameFields.setPadding(0, dp(6), 0, 0);
        pc.addView(nameFields);
        rebuildNameFields();
        content.addView(pc);

        content.addView(sectionLabel("Eure Decks"));
        for (Catalog.ProtocolSet set : Catalog.SETS) content.addView(buildSetCard(set));
        content.addView(buildCustomCard());

        TextView note = text("Inoffizielles Hilfsmittel für das Kartenspiel Compile von Michael Yang. "
                + "Tippe ein Deck an, um es aus- oder abzuwählen.", 12, FAINT, false);
        note.setPadding(dp(4), dp(8), dp(4), 0);
        content.addView(note);

        // Leiste unten
        LinearLayout bar = vertical();
        bar.setPadding(dp(16), dp(10), dp(16), dp(14));
        bar.setBackgroundColor(BG);
        page.addView(divider(), new LinearLayout.LayoutParams(-1, dp(1)));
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

    private interface Step {
        void change(int delta);
    }

    private View stepperRow(String label, TextView value, final Step step) {
        LinearLayout row = horizontal();
        row.setPadding(0, dp(6), 0, dp(6));
        TextView l = text(label, 16, TEXT, false);
        row.addView(l, new LinearLayout.LayoutParams(0, -2, 1f));
        TextView minus = roundButton("–");
        minus.setContentDescription(label + " verringern");
        minus.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                step.change(-1);
            }
        });
        row.addView(minus);
        value.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        value.setTextColor(TEXT);
        value.setTypeface(Typeface.DEFAULT_BOLD);
        value.setGravity(Gravity.CENTER);
        row.addView(value, new LinearLayout.LayoutParams(dp(48), -2));
        TextView plus = roundButton("+");
        plus.setContentDescription(label + " erhöhen");
        plus.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                step.change(1);
            }
        });
        row.addView(plus);
        return row;
    }

    private void rebuildNameFields() {
        nameFields.removeAllViews();
        for (int i = 0; i < players; i++) {
            final int idx = i;
            LinearLayout row = horizontal();
            row.setPadding(0, dp(4), 0, dp(4));
            row.addView(dot(PLAYER_COLORS[i], 12), margins(dp(12), dp(12), 0, 0, dp(12), 0));
            EditText et = new EditText(this);
            et.setSingleLine(true);
            et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
            et.setImeOptions(EditorInfo.IME_ACTION_DONE);
            et.setHint("Spieler " + (i + 1));
            et.setText(names[i]);
            et.setTextColor(TEXT);
            et.setHintTextColor(FAINT);
            et.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            et.setBackground(rounded(INNER, CARD_LINE, 12, 1));
            et.setPadding(dp(14), dp(10), dp(14), dp(10));
            et.addTextChangedListener(new TextWatcher() {
                @Override
                public void beforeTextChanged(CharSequence s, int a, int b, int c) {
                }

                @Override
                public void onTextChanged(CharSequence s, int a, int b, int c) {
                }

                @Override
                public void afterTextChanged(Editable s) {
                    names[idx] = s.toString();
                    saveState();
                }
            });
            row.addView(et, new LinearLayout.LayoutParams(0, -2, 1f));
            nameFields.addView(row);
        }
    }

    private View buildSetCard(final Catalog.ProtocolSet set) {
        final SetViews sv = new SetViews();
        LinearLayout card = card();
        LinearLayout header = horizontal();
        header.addView(dot(set.color, 14), margins(dp(14), dp(14), 0, 0, dp(12), 0));
        LinearLayout titles = vertical();
        titles.addView(text(set.name, 19, TEXT, true));
        titles.addView(text((set.expansion ? "Erweiterung" : "Grundspiel") + " · "
                + set.protocols.length + " Decks", 13, DIM, false));
        header.addView(titles, new LinearLayout.LayoutParams(0, -2, 1f));
        sv.count = text("", 15, DIM, true);
        sv.count.setPadding(0, 0, dp(12), 0);
        header.addView(sv.count);
        sv.toggle = new ToggleView(this, set.color);
        sv.toggle.setContentDescription(set.name + " verwenden");
        sv.toggle.setListener(new ToggleView.Listener() {
            @Override
            public void onToggle(ToggleView v, boolean checked) {
                for (String p : set.protocols) {
                    if (checked) enabled.add(Catalog.key(set, p));
                    else enabled.remove(Catalog.key(set, p));
                }
                changed();
            }
        });
        header.addView(sv.toggle);
        header.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                sv.toggle.performClick();
            }
        });
        card.addView(header);

        FlowLayout flow = new FlowLayout(this, dp(8), dp(8));
        flow.setPadding(0, dp(14), 0, dp(2));
        for (final String p : set.protocols) {
            final TextView chip = chip(p);
            chip.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    String k = Catalog.key(set, p);
                    if (!enabled.remove(k)) enabled.add(k);
                    changed();
                }
            });
            chip.setTag(Catalog.key(set, p));
            sv.chips.add(chip);
            flow.addView(chip);
        }
        card.addView(flow);
        setViews.put(set.id, sv);
        return card;
    }

    private View buildCustomCard() {
        LinearLayout card = card();
        LinearLayout header = horizontal();
        header.addView(dot(Catalog.CUSTOM.color, 14), margins(dp(14), dp(14), 0, 0, dp(12), 0));
        LinearLayout titles = vertical();
        titles.addView(text("Eigene Decks", 19, TEXT, true));
        titles.addView(text("Für neue Boxen oder Promo-Karten. Lange drücken zum Löschen.",
                13, DIM, false));
        header.addView(titles, new LinearLayout.LayoutParams(0, -2, 1f));
        card.addView(header);
        customFlow = new FlowLayout(this, dp(8), dp(8));
        customFlow.setPadding(0, dp(14), 0, dp(2));
        card.addView(customFlow);
        rebuildCustomChips();
        return card;
    }

    private void rebuildCustomChips() {
        customFlow.removeAllViews();
        for (final String p : custom) {
            final String k = Catalog.key(Catalog.CUSTOM, p);
            TextView chip = chip(p);
            chip.setTag(k);
            chip.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    if (!enabled.remove(k)) enabled.add(k);
                    changed();
                }
            });
            chip.setOnLongClickListener(new View.OnLongClickListener() {
                @Override
                public boolean onLongClick(View v) {
                    confirmDeleteCustom(p);
                    return true;
                }
            });
            customFlow.addView(chip);
        }
        TextView add = chip("+ Deck hinzufügen");
        add.setTextColor(ACCENT);
        add.setBackground(rounded(0, withAlpha(ACCENT, 0.6f), 18, 1.5f));
        add.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showAddCustomDialog();
            }
        });
        customFlow.addView(add);
    }

    private void showAddCustomDialog() {
        final EditText et = new EditText(this);
        et.setSingleLine(true);
        et.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        et.setHint("Name des Protokolls");
        FrameLayout box = new FrameLayout(this);
        box.setPadding(dp(20), dp(8), dp(20), 0);
        box.addView(et);
        new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle("Eigenes Deck")
                .setView(box)
                .setNegativeButton("Abbrechen", null)
                .setPositiveButton("Hinzufügen", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int which) {
                        addCustom(et.getText().toString());
                    }
                })
                .show();
    }

    void addCustom(String raw) {
        String name = raw == null ? "" : raw.trim();
        if (name.isEmpty()) return;
        for (String c : custom) if (c.equalsIgnoreCase(name)) return;
        custom.add(name);
        Collections.sort(custom, String.CASE_INSENSITIVE_ORDER);
        enabled.add(Catalog.key(Catalog.CUSTOM, name));
        rebuildCustomChips();
        changed();
    }

    private void confirmDeleteCustom(final String name) {
        new AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
                .setTitle("„" + name + "“ löschen?")
                .setNegativeButton("Abbrechen", null)
                .setPositiveButton("Löschen", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int which) {
                        custom.remove(name);
                        enabled.remove(Catalog.key(Catalog.CUSTOM, name));
                        rebuildCustomChips();
                        changed();
                    }
                })
                .show();
    }

    private void changed() {
        saveState();
        refreshAll();
    }

    private void refreshAll() {
        playersValue.setText(String.valueOf(players));
        perPlayerValue.setText(String.valueOf(perPlayer));
        for (Catalog.ProtocolSet set : Catalog.SETS) {
            SetViews sv = setViews.get(set.id);
            int on = 0;
            for (TextView chip : sv.chips) {
                boolean e = enabled.contains((String) chip.getTag());
                if (e) on++;
                styleChip(chip, e, set.color);
            }
            sv.count.setText(on + "/" + set.protocols.length);
            sv.count.setTextColor(on > 0 ? set.color : FAINT);
            if (sv.toggle.isChecked() != (on > 0)) sv.toggle.setChecked(on > 0, sv.toggle.isAttachedToWindow());
        }
        for (int i = 0; i < customFlow.getChildCount() - 1; i++) {
            TextView chip = (TextView) customFlow.getChildAt(i);
            styleChip(chip, enabled.contains((String) chip.getTag()), Catalog.CUSTOM.color);
        }
        int pool = currentPool().size();
        boolean ok = pool >= needed();
        if (ok) {
            poolInfo.setText(pool + " Decks ausgewählt · " + players + " × " + perPlayer + " werden gezogen");
            poolInfo.setTextColor(DIM);
        } else {
            poolInfo.setText("Zu wenige Decks: " + needed() + " nötig, " + pool + " ausgewählt");
            poolInfo.setTextColor(WARN);
        }
        drawButton.setEnabled(ok);
        drawButton.setAlpha(ok ? 1f : 0.35f);
    }

    private void styleChip(TextView chip, boolean on, int color) {
        chip.setBackground(rounded(on ? withAlpha(color, 0.2f) : 0, on ? color : 0xFF33343F, 18, 1.5f));
        chip.setTextColor(on ? TEXT : 0xFF6B6C78);
        int flags = chip.getPaintFlags();
        chip.setPaintFlags(on ? flags & ~Paint.STRIKE_THRU_TEXT_FLAG : flags | Paint.STRIKE_THRU_TEXT_FLAG);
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
        resultSubtitle.setPadding(0, dp(6), 0, dp(8));
        content.addView(resultSubtitle);
        resultList = vertical();
        content.addView(resultList);

        LinearLayout bar = horizontal();
        bar.setPadding(dp(16), dp(12), dp(16), dp(14));
        bar.setBackgroundColor(BG);
        page.addView(divider(), new LinearLayout.LayoutParams(-1, dp(1)));
        backButton = button("Decks ändern", false);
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
        lastResult = Draw.draw(pool, players, perPlayer, rng);
        buildResultViews();
        hideKeyboard();
        setupPage.setVisibility(View.GONE);
        resultPage.setVisibility(View.VISIBLE);
        resultScroll.scrollTo(0, 0);
        spinStart = SystemClock.uptimeMillis();
        spinning = true;
        handler.removeCallbacks(spinTick);
        handler.post(spinTick);
    }

    private void buildResultViews() {
        resultSubtitle.setText(players + " Spieler · je " + perPlayer
                + (perPlayer == 1 ? " Deck" : " Decks") + " · aus " + lastPool.size() + " Decks");
        resultList.removeAllViews();
        slots.clear();
        starterBadges.clear();
        int total = players * perPlayer;
        long step = Math.max(140, Math.min(300, 2400 / total));
        for (int p = 0; p < players; p++) {
            LinearLayout card = card();
            card.setBackground(rounded(CARD, withAlpha(PLAYER_COLORS[p], 0.55f), 18, 1.5f));
            LinearLayout header = horizontal();
            header.addView(dot(PLAYER_COLORS[p], 12), margins(dp(12), dp(12), 0, 0, dp(10), 0));
            header.addView(text(playerName(p), 20, PLAYER_COLORS[p], true),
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
                // Aufdecken abwechselnd wie bei einem Draft: Spieler 1, Spieler 2, ...
                s.stopAt = 450 + (j * players + p) * step;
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
                s.dot = dot(0xFF000000, 10);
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
                    s.name.setScaleX(1.18f);
                    s.name.setScaleY(1.18f);
                    s.name.setPivotX(0);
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

    private TextView cardTitle(String s) {
        TextView t = text(s, 19, TEXT, true);
        t.setPadding(0, 0, 0, dp(4));
        return t;
    }

    private TextView sectionLabel(String s) {
        TextView t = text(s.toUpperCase(), 12, DIM, true);
        t.setLetterSpacing(0.08f);
        t.setPadding(dp(4), dp(22), 0, 0);
        return t;
    }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private TextView chip(String s) {
        TextView c = text(s, 15, TEXT, false);
        c.setPadding(dp(14), dp(8), dp(14), dp(8));
        c.setGravity(Gravity.CENTER);
        c.setMinHeight(dp(38));
        return c;
    }

    private TextView button(String s, boolean primary) {
        TextView b = text(s, 17, primary ? BG : TEXT, true);
        b.setGravity(Gravity.CENTER);
        b.setBackground(primary ? rounded(ACCENT, 0, 28, 0) : rounded(0, 0xFF44455A, 28, 1.5f));
        b.setClickable(true);
        b.setFocusable(true);
        return b;
    }

    private TextView roundButton(String s) {
        TextView b = text(s, 22, TEXT, true);
        b.setGravity(Gravity.CENTER);
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.OVAL);
        d.setColor(INNER);
        d.setStroke(dp(1.5f), 0xFF44455A);
        b.setBackground(d);
        b.setLayoutParams(new LinearLayout.LayoutParams(dp(42), dp(42)));
        b.setClickable(true);
        return b;
    }

    private View dot(int color, int sizeDp) {
        View v = new View(this);
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.OVAL);
        d.setColor(color);
        v.setBackground(d);
        v.setMinimumWidth(dp(sizeDp));
        v.setMinimumHeight(dp(sizeDp));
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

    private View divider() {
        View v = new View(this);
        v.setBackgroundColor(CARD_LINE);
        return v;
    }

    private void hideKeyboard() {
        View f = getCurrentFocus();
        if (f != null) {
            f.clearFocus();
            android.view.inputmethod.InputMethodManager imm =
                    (android.view.inputmethod.InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.hideSoftInputFromWindow(f.getWindowToken(), 0);
        }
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

    private static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    static int withAlpha(int color, float a) {
        return (color & 0x00FFFFFF) | (Math.round(255 * a) << 24);
    }
}
