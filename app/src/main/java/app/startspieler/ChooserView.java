package app.startspieler;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.Vibrator;
import android.util.SparseArray;
import android.view.MotionEvent;
import android.view.View;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Vollbild-Ansicht: Jeder legt einen Finger auf den Bildschirm. Sobald sich die
 * Finger kurz nicht mehr ändern, wird zufällig ausgelost – je nach Modus ein
 * Startspieler, eine Reihenfolge oder Teams.
 */
public class ChooserView extends View {

    static final int MODE_START = 0;
    static final int MODE_ORDER = 1;
    static final int MODE_TEAMS2 = 2;
    static final int MODE_TEAMS3 = 3;
    static final int MODE_COUNT = 4;

    private static final String[] MODE_NAMES = {
            "Startspieler", "Reihenfolge", "2 Teams", "3 Teams"};
    private static final String[] MODE_DESC = {
            "Einer wird ausgelost und fängt an",
            "Alle bekommen eine zufällige Reihenfolge",
            "Alle werden zufällig auf 2 Teams verteilt",
            "Alle werden zufällig auf 3 Teams verteilt"};

    /** Zeit ohne Fingeränderung, bis ausgelost wird. */
    static final long COUNTDOWN_MS = 2500;
    private static final long APPEAR_MS = 280;
    private static final long VANISH_MS = 220;
    private static final long REVEAL_MS = 700;
    /** So lange bleibt das Ergebnis stehen, nachdem alle losgelassen haben. */
    static final long RESULT_HOLD_MS = 1800;
    private static final long FADE_MS = 450;
    private static final long IDLE_FADE_IN_MS = 400;

    static final int STATE_IDLE = 0;
    static final int STATE_WAITING = 1;
    static final int STATE_RESULT = 2;

    private static final int BACKGROUND = 0xFF0B0B10;
    private static final int[] PALETTE = {
            0xFFFF5252, // rot
            0xFFFFB300, // bernstein
            0xFF40C4FF, // hellblau
            0xFF69F0AE, // grün
            0xFFE040FB, // lila
            0xFFFF6E40, // orange
            0xFFFFEA00, // gelb
            0xFF18FFFF, // türkis
            0xFFFF80AB, // rosa
            0xFFB2FF59, // limette
    };
    private static final int[] TEAM_COLORS = {0xFFFF5252, 0xFF448AFF, 0xFF69F0AE};
    private static final String[] TEAM_LETTERS = {"A", "B", "C"};

    static final class Finger {
        final int pointerId;
        float x;
        float y;
        int color;
        final long bornAt;
        long goneAt = -1;
        boolean down = true;
        boolean winner;
        int rank = -1;
        int team = -1;
        /** Drehung der Beschriftung, damit sie vom nächsten Bildschirmrand aus lesbar ist. */
        float labelRotation;

        Finger(int pointerId, float x, float y, int color, long bornAt) {
            this.pointerId = pointerId;
            this.x = x;
            this.y = y;
            this.color = color;
            this.bornAt = bornAt;
        }
    }

    private final SecureRandom rng = new SecureRandom();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final SharedPreferences prefs;
    private final Vibrator vibrator;

    /** Alle gezeichneten Finger (auch ausblendende und Ergebnis-Teilnehmer). */
    private final ArrayList<Finger> fingers = new ArrayList<Finger>();
    /** Zeiger-ID -> Finger, nur für aktuell aufliegende, teilnehmende Finger. */
    private final SparseArray<Finger> downById = new SparseArray<Finger>();
    private final int[] roundColors = PALETTE.clone();

    private int mode;
    private int state = STATE_IDLE;
    private long lastChangeAt;
    private long resultAt;
    private long allUpAt = -1;
    private long idleSince;

    private int chipPointerId = -1;
    private final RectF chipRect = new RectF();

    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint badgeText = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF oval = new RectF();
    private final float density;
    private final float scaledDensity;

    private final Runnable decideRunnable = new Runnable() {
        @Override
        public void run() {
            decide(SystemClock.uptimeMillis());
        }
    };
    private final Runnable resetRunnable = new Runnable() {
        @Override
        public void run() {
            resetToIdle(SystemClock.uptimeMillis());
        }
    };

    public ChooserView(Context context) {
        super(context);
        density = getResources().getDisplayMetrics().density;
        scaledDensity = getResources().getDisplayMetrics().scaledDensity;
        prefs = context.getSharedPreferences("startspieler", Context.MODE_PRIVATE);
        mode = clampMode(prefs.getInt("mode", MODE_START));
        vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);

        fill.setStyle(Paint.Style.FILL);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeCap(Paint.Cap.ROUND);
        text.setTextAlign(Paint.Align.CENTER);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        badgeText.setTextAlign(Paint.Align.CENTER);
        badgeText.setTypeface(Typeface.DEFAULT_BOLD);

        setKeepScreenOn(true);
        setHapticFeedbackEnabled(true);
        setContentDescription("Startspieler-Auswahl: Alle legen einen Finger auf den Bildschirm.");
        idleSince = SystemClock.uptimeMillis();
    }

    // ------------------------------------------------------------------ Zustand

    int getMode() {
        return mode;
    }

    int getState() {
        return state;
    }

    List<Finger> getFingers() {
        return Collections.unmodifiableList(fingers);
    }

    private static int clampMode(int m) {
        return (m < 0 || m >= MODE_COUNT) ? MODE_START : m;
    }

    private int minFingers() {
        return mode == MODE_TEAMS3 ? 3 : 2;
    }

    private void cycleMode(long now) {
        mode = (mode + 1) % MODE_COUNT;
        prefs.edit().putInt("mode", mode).apply();
        tick(15);
        invalidate();
    }

    private void startRound(long now) {
        handler.removeCallbacks(decideRunnable);
        handler.removeCallbacks(resetRunnable);
        fingers.clear();
        downById.clear();
        allUpAt = -1;
        state = STATE_WAITING;
        // Farben pro Runde mischen, damit nicht immer dieselbe Farbe zuerst kommt.
        for (int i = roundColors.length - 1; i > 0; i--) {
            int j = rng.nextInt(i + 1);
            int t = roundColors[i];
            roundColors[i] = roundColors[j];
            roundColors[j] = t;
        }
    }

    private int nextColor() {
        for (int c : roundColors) {
            boolean used = false;
            for (Finger f : fingers) {
                if (f.color == c) {
                    used = true;
                    break;
                }
            }
            if (!used) return c;
        }
        return roundColors[fingers.size() % roundColors.length];
    }

    private void addFinger(int pointerId, float x, float y, long now) {
        Finger f = new Finger(pointerId, x, y, nextColor(), now);
        fingers.add(f);
        downById.put(pointerId, f);
        tick(12);
        fingersChanged(now);
    }

    private void fingersChanged(long now) {
        lastChangeAt = now;
        handler.removeCallbacks(decideRunnable);
        if (state == STATE_WAITING && downById.size() >= minFingers()) {
            handler.postDelayed(decideRunnable, COUNTDOWN_MS);
        }
    }

    private void decide(long now) {
        if (state != STATE_WAITING || downById.size() < minFingers()) return;
        ArrayList<Finger> players = new ArrayList<Finger>(downById.size());
        for (int i = 0; i < downById.size(); i++) players.add(downById.valueAt(i));
        fingers.clear();
        fingers.addAll(players);

        // Gleichverteilte Zufallsreihenfolge (Fisher-Yates mit SecureRandom).
        Collections.shuffle(players, rng);
        int teams = mode == MODE_TEAMS2 ? 2 : (mode == MODE_TEAMS3 ? 3 : 0);
        for (int i = 0; i < players.size(); i++) {
            Finger f = players.get(i);
            f.rank = i;
            f.winner = (i == 0) && (mode == MODE_START || mode == MODE_ORDER);
            f.team = teams > 0 ? i % teams : -1;
            f.labelRotation = rotationFromCenter(f.x, f.y);
        }
        state = STATE_RESULT;
        resultAt = now;
        allUpAt = -1;
        vibrate(new long[]{0, 70, 80, 200});
        invalidate();
    }

    private void resetToIdle(long now) {
        handler.removeCallbacks(decideRunnable);
        handler.removeCallbacks(resetRunnable);
        fingers.clear();
        downById.clear();
        chipPointerId = -1;
        allUpAt = -1;
        state = STATE_IDLE;
        idleSince = now;
        invalidate();
    }

    /** Wird aufgerufen, wenn die App in den Hintergrund geht. */
    void onHostPaused() {
        resetToIdle(SystemClock.uptimeMillis());
    }

    @Override
    protected void onDetachedFromWindow() {
        handler.removeCallbacks(decideRunnable);
        handler.removeCallbacks(resetRunnable);
        super.onDetachedFromWindow();
    }

    /**
     * Wer seinen Finger z.B. links von der Mitte hat, sitzt vermutlich links:
     * Badges werden so gedreht, dass sie von dieser Seite aus lesbar sind und zur Mitte zeigen.
     */
    private float rotationFromCenter(float x, float y) {
        float w = getWidth();
        float h = getHeight();
        if (w <= 0f || h <= 0f) return 0f;
        float dx = (x - w / 2f) / (w / 2f);
        float dy = (y - h / 2f) / (h / 2f);
        if (Math.abs(dy) >= Math.abs(dx)) return dy >= 0f ? 0f : 180f;
        return dx < 0f ? 90f : -90f;
    }

    // ------------------------------------------------------------------ Touch

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        long now = SystemClock.uptimeMillis();
        int action = e.getActionMasked();
        int index = e.getActionIndex();
        int pid = e.getPointerId(index);

        switch (action) {
            case MotionEvent.ACTION_DOWN: {
                float x = e.getX(index);
                float y = e.getY(index);
                if (state == STATE_IDLE && idleUiAlpha(now) > 0.5f && chipRect.contains(x, y)) {
                    chipPointerId = pid;
                    break;
                }
                startRound(now);
                addFinger(pid, x, y, now);
                break;
            }
            case MotionEvent.ACTION_POINTER_DOWN: {
                if (chipPointerId != -1) {
                    // Mehrere Finger: der Modus-Knopf zählt dann als normaler Finger.
                    int ci = e.findPointerIndex(chipPointerId);
                    chipPointerId = -1;
                    startRound(now);
                    if (ci >= 0 && ci != index) addFinger(e.getPointerId(ci), e.getX(ci), e.getY(ci), now);
                    addFinger(pid, e.getX(index), e.getY(index), now);
                } else if (state == STATE_WAITING) {
                    addFinger(pid, e.getX(index), e.getY(index), now);
                } else if (state == STATE_IDLE) {
                    startRound(now);
                    addFinger(pid, e.getX(index), e.getY(index), now);
                }
                // Im Ergebnis werden neue Finger ignoriert.
                break;
            }
            case MotionEvent.ACTION_MOVE: {
                for (int i = 0; i < e.getPointerCount(); i++) {
                    Finger f = downById.get(e.getPointerId(i));
                    if (f != null) {
                        f.x = e.getX(i);
                        f.y = e.getY(i);
                    }
                }
                break;
            }
            case MotionEvent.ACTION_POINTER_UP:
            case MotionEvent.ACTION_UP: {
                boolean last = action == MotionEvent.ACTION_UP;
                if (pid == chipPointerId) {
                    chipPointerId = -1;
                    if (last && chipRect.contains(e.getX(index), e.getY(index))) cycleMode(now);
                    break;
                }
                Finger f = downById.get(pid);
                downById.remove(pid);
                if (state == STATE_WAITING) {
                    if (f != null) {
                        f.down = false;
                        f.goneAt = now;
                    }
                    if (downById.size() == 0) {
                        handler.removeCallbacks(decideRunnable);
                        state = STATE_IDLE;
                        idleSince = now;
                    } else {
                        fingersChanged(now);
                    }
                } else if (state == STATE_RESULT) {
                    if (f != null) f.down = false;
                    if (last) {
                        allUpAt = now;
                        handler.removeCallbacks(resetRunnable);
                        handler.postDelayed(resetRunnable, RESULT_HOLD_MS);
                    }
                }
                break;
            }
            case MotionEvent.ACTION_CANCEL: {
                chipPointerId = -1;
                downById.clear();
                handler.removeCallbacks(decideRunnable);
                if (state == STATE_RESULT) {
                    for (Finger f : fingers) f.down = false;
                    allUpAt = now;
                    handler.removeCallbacks(resetRunnable);
                    handler.postDelayed(resetRunnable, RESULT_HOLD_MS);
                } else {
                    resetToIdle(now);
                }
                break;
            }
            default:
                break;
        }
        invalidate();
        return true;
    }

    // ------------------------------------------------------------------ Zeichnen

    @Override
    protected void onDraw(Canvas c) {
        long now = SystemClock.uptimeMillis();
        canvasClear(c);

        // Ausgeblendete Finger entfernen.
        for (int i = fingers.size() - 1; i >= 0; i--) {
            Finger f = fingers.get(i);
            if (!f.down && state != STATE_RESULT && now - f.goneAt >= VANISH_MS) fingers.remove(i);
        }

        if (state == STATE_RESULT) {
            drawResult(c, now);
        } else {
            for (Finger f : fingers) drawWaitingFinger(c, f, now);
            if (state == STATE_IDLE) drawIdle(c, now);
            else drawWaitingHud(c, now);
        }

        if (state == STATE_IDLE && fingers.isEmpty()) {
            postInvalidateDelayed(33);
        } else {
            postInvalidateOnAnimation();
        }
    }

    private void canvasClear(Canvas c) {
        c.drawColor(BACKGROUND);
    }

    private float fingerRadius() {
        return dp(46);
    }

    private float countdownProgress(long now) {
        if (state != STATE_WAITING || downById.size() < minFingers()) return 0f;
        return clamp01((now - lastChangeAt) / (float) COUNTDOWN_MS);
    }

    private void drawWaitingFinger(Canvas c, Finger f, long now) {
        float s = easeOutBack(clamp01((now - f.bornAt) / (float) APPEAR_MS));
        if (!f.down) s *= 1f - clamp01((now - f.goneAt) / (float) VANISH_MS);
        if (s <= 0f) return;
        float breathe = 1f + 0.06f * (float) Math.sin(2 * Math.PI * (now - f.bornAt) / 1100.0);
        float r = fingerRadius() * s * breathe;
        drawBlob(c, f.x, f.y, r, f.color, 1f);
        if (f.down) {
            float p = countdownProgress(now);
            if (p > 0f) {
                float rr = fingerRadius() * 1.45f + dp(12);
                stroke.setStrokeWidth(dp(5));
                stroke.setColor(withAlpha(f.color, 0.22f));
                c.drawCircle(f.x, f.y, rr, stroke);
                stroke.setColor(f.color);
                oval.set(f.x - rr, f.y - rr, f.x + rr, f.y + rr);
                c.drawArc(oval, -90f, 360f * p, false, stroke);
            }
        }
    }

    private void drawBlob(Canvas c, float x, float y, float r, int color, float alpha) {
        fill.setColor(withAlpha(color, 0.16f * alpha));
        c.drawCircle(x, y, r * 1.45f, fill);
        fill.setColor(withAlpha(color, 0.30f * alpha));
        c.drawCircle(x, y, r * 1.18f, fill);
        fill.setColor(withAlpha(color, alpha));
        c.drawCircle(x, y, r, fill);
        fill.setColor(withAlpha(0xFFFFFFFF, 0.25f * alpha));
        c.drawCircle(x, y, r * 0.5f, fill);
    }

    private void drawWaitingHud(Canvas c, long now) {
        int count = downById.size();
        String line;
        if (count < minFingers()) {
            line = mode == MODE_TEAMS3 ? "Mindestens 3 Finger …" : "Warte auf weitere Finger …";
        } else {
            line = "Liegen lassen …";
        }
        text.setTextSize(sp(18));
        text.setColor(withAlpha(0xFFFFFFFF, 0.55f));
        text.setShadowLayer(0, 0, 0, 0);
        c.drawText(line, getWidth() / 2f, dp(56), text);
        text.setTextSize(sp(13));
        text.setColor(withAlpha(0xFFFFFFFF, 0.35f));
        c.drawText(MODE_NAMES[mode] + " · " + count + " Finger",
                getWidth() / 2f, dp(80), text);
    }

    private float idleUiAlpha(long now) {
        return clamp01((now - idleSince) / (float) IDLE_FADE_IN_MS);
    }

    private void drawIdle(Canvas c, long now) {
        float a = idleUiAlpha(now);
        float w = getWidth();
        float h = getHeight();
        float cx = w / 2f;
        float cy = h / 2f - dp(30);

        // Farbwechselnder, pulsierender Kreis in der Mitte.
        long period = 1600;
        int idx = (int) ((now / period) % PALETTE.length);
        float t = (now % period) / (float) period;
        int color = lerpColor(PALETTE[idx], PALETTE[(idx + 1) % PALETTE.length], smooth(t));
        float cycle = (now % 2400) / 2400f;
        stroke.setStrokeWidth(dp(3));
        for (int k = 0; k < 3; k++) {
            float phase = (cycle + k / 3f) % 1f;
            stroke.setColor(withAlpha(color, (1f - phase) * 0.45f * a));
            c.drawCircle(cx, cy, dp(44) + phase * dp(100), stroke);
        }
        drawBlob(c, cx, cy, dp(38) * (1f + 0.05f * (float) Math.sin(2 * Math.PI * cycle)), color, a);

        text.setShadowLayer(0, 0, 0, 0);
        text.setColor(withAlpha(0xFFFFFFFF, 0.92f * a));
        text.setTextSize(sp(24));
        c.drawText("Alle legen einen Finger", cx, cy + dp(185), text);
        c.drawText("auf den Bildschirm", cx, cy + dp(185) + sp(32), text);
        text.setTextSize(sp(15));
        text.setColor(withAlpha(0xFFFFFFFF, 0.5f * a));
        c.drawText(MODE_DESC[mode], cx, cy + dp(185) + sp(32) + sp(34), text);

        // Modus-Knopf oben.
        String label = "Modus: " + MODE_NAMES[mode];
        text.setTextSize(sp(17));
        float tw = text.measureText(label);
        float chipH = dp(46);
        float chipW = tw + dp(56);
        float top = dp(40);
        chipRect.set(cx - chipW / 2f, top, cx + chipW / 2f, top + chipH);
        boolean pressed = chipPointerId != -1;
        fill.setColor(withAlpha(0xFFFFFFFF, (pressed ? 0.22f : 0.08f) * a));
        c.drawRoundRect(chipRect, chipH / 2f, chipH / 2f, fill);
        stroke.setStrokeWidth(dp(1.5f));
        stroke.setColor(withAlpha(0xFFFFFFFF, 0.35f * a));
        c.drawRoundRect(chipRect, chipH / 2f, chipH / 2f, stroke);
        text.setColor(withAlpha(0xFFFFFFFF, 0.95f * a));
        float baseline = chipRect.centerY() - (text.descent() + text.ascent()) / 2f;
        c.drawText(label, cx, baseline, text);
        text.setTextSize(sp(12));
        text.setColor(withAlpha(0xFFFFFFFF, 0.4f * a));
        c.drawText("Tippen zum Wechseln", cx, chipRect.bottom + dp(22), text);
    }

    private void drawResult(Canvas c, long now) {
        long t = now - resultAt;
        float master = 1f;
        if (allUpAt >= 0) {
            long fadeStart = allUpAt + RESULT_HOLD_MS - FADE_MS;
            master = 1f - clamp01((now - fadeStart) / (float) FADE_MS);
        }
        float reveal = easeOutCubic(clamp01(t / (float) REVEAL_MS));
        float pulse = 1f + 0.05f * (float) Math.sin(2 * Math.PI * t / 1000.0);
        float R = fingerRadius();

        if (mode == MODE_START) {
            Finger win = null;
            for (Finger f : fingers) if (f.winner) win = f;
            if (win == null) return;
            // Hintergrund flutet in der Farbe des Gewinners.
            float maxDist = maxCornerDistance(win.x, win.y);
            fill.setColor(withAlpha(darken(win.color, 0.42f), master));
            c.drawCircle(win.x, win.y, R + reveal * maxDist, fill);
            // Die anderen verschwinden.
            float loserA = 1f - clamp01(t / 320f);
            for (Finger f : fingers) {
                if (f.winner || loserA <= 0f) continue;
                drawBlob(c, f.x, f.y, R * (0.6f + 0.4f * loserA), f.color, loserA * master);
            }
            float rw = R * (1f + 0.45f * easeOutBack(clamp01(t / (float) REVEAL_MS))) * pulse;
            drawRipples(c, win, rw, t, master);
            drawBlob(c, win.x, win.y, rw, win.color, master);
            // Großer Text in der freien Bildschirmhälfte.
            float la = clamp01((t - 250) / 300f) * master;
            float y = win.y > getHeight() / 2f ? getHeight() * 0.27f : getHeight() * 0.73f;
            drawHeadline(c, "Fängt an!", y,
                    sp(44) * (0.85f + 0.15f * easeOutBack(clamp01((t - 250) / 400f))), la);
        } else if (mode == MODE_ORDER) {
            for (Finger f : fingers) {
                float r = f.winner ? R * (1f + 0.3f * reveal) * pulse : R;
                if (f.winner) drawRipples(c, f, r, t, master);
                drawBlob(c, f.x, f.y, r, f.color, master);
            }
            for (Finger f : fingers) {
                float p = clamp01((t - (200 + f.rank * 260L)) / 260f);
                if (p <= 0f) continue;
                float r = f.winner ? R * (1f + 0.3f * reveal) * pulse : R;
                drawBadge(c, f, String.valueOf(f.rank + 1), r + dp(26), f.color, f.winner,
                        p * master, 0.4f + 0.6f * easeOutBack(p));
            }
            float ha = clamp01((t - 400) / 300f) * master;
            drawHeadline(c, "Nr. 1 fängt an", dp(64), sp(20), ha * 0.8f);
        } else {
            int teams = mode == MODE_TEAMS3 ? 3 : 2;
            int[] size = new int[teams];
            float p = clamp01((t - 150) / 450f);
            float la = clamp01((t - 450) / 300f);
            for (Finger f : fingers) {
                size[f.team]++;
                int col = lerpColor(f.color, TEAM_COLORS[f.team], smooth(p));
                float r = R * (1f + 0.12f * (float) Math.sin(Math.PI * p));
                drawBlob(c, f.x, f.y, r, col, master);
                if (la > 0f) {
                    drawBadge(c, f, TEAM_LETTERS[f.team], r + dp(26), TEAM_COLORS[f.team], false,
                            la * master, 0.6f + 0.4f * easeOutBack(la));
                }
            }
            if (la > 0f) drawTeamLegend(c, size, la * master);
        }

        if (allUpAt < 0 && t > 2500) {
            text.setShadowLayer(0, 0, 0, 0);
            text.setTextSize(sp(13));
            text.setColor(withAlpha(0xFFFFFFFF, 0.45f * clamp01((t - 2500) / 500f)));
            c.drawText("Loslassen für eine neue Runde", getWidth() / 2f, getHeight() - dp(28), text);
        }
    }

    private void drawRipples(Canvas c, Finger f, float r, long t, float master) {
        stroke.setStrokeWidth(dp(4));
        for (int k = 0; k < 2; k++) {
            float phase = ((t + k * 600) % 1200) / 1200f;
            stroke.setColor(withAlpha(0xFFFFFFFF, (1f - phase) * 0.6f * master));
            c.drawCircle(f.x, f.y, r * 1.2f + phase * dp(90), stroke);
        }
    }

    /** Kleines rundes Schild neben dem Finger, zur Bildschirmmitte hin. */
    private void drawBadge(Canvas c, Finger f, String label, float distance, int color,
                           boolean highlight, float alpha, float scale) {
        if (alpha <= 0f) return;
        badgeText.setTextSize(sp(22));
        float br = Math.max(dp(21), badgeText.measureText(label) / 2f + dp(9));
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.labelRotation);
        c.translate(0f, -distance);
        c.scale(scale, scale);
        fill.setColor(withAlpha(0xFF000000, 0.45f * alpha));
        c.drawCircle(0f, dp(2), br + dp(3), fill);
        fill.setColor(withAlpha(color, alpha));
        c.drawCircle(0f, 0f, br, fill);
        if (highlight) {
            stroke.setStrokeWidth(dp(3));
            stroke.setColor(withAlpha(0xFFFFFFFF, alpha));
            c.drawCircle(0f, 0f, br + dp(3), stroke);
        }
        badgeText.setColor(withAlpha(BACKGROUND, alpha));
        c.drawText(label, 0f, -(badgeText.descent() + badgeText.ascent()) / 2f, badgeText);
        c.restore();
    }

    private void drawHeadline(Canvas c, String s, float y, float size, float alpha) {
        if (alpha <= 0f) return;
        badgeText.setTextSize(size);
        badgeText.setColor(withAlpha(0xFFFFFFFF, alpha));
        badgeText.setShadowLayer(dp(10), 0, 0, withAlpha(0xFF000000, 0.7f * alpha));
        c.drawText(s, getWidth() / 2f, y, badgeText);
        badgeText.setShadowLayer(0, 0, 0, 0);
    }

    private void drawTeamLegend(Canvas c, int[] size, float alpha) {
        text.setShadowLayer(0, 0, 0, 0);
        text.setTextSize(sp(18));
        float dot = dp(7);
        float gap = dp(22);
        String[] parts = new String[size.length];
        float total = 0f;
        for (int i = 0; i < size.length; i++) {
            parts[i] = "Team " + TEAM_LETTERS[i] + " · " + size[i];
            total += dot * 2 + dp(8) + text.measureText(parts[i]);
        }
        total += gap * (size.length - 1);
        float x = (getWidth() - total) / 2f;
        float y = dp(64);
        text.setTextAlign(Paint.Align.LEFT);
        for (int i = 0; i < size.length; i++) {
            fill.setColor(withAlpha(TEAM_COLORS[i], alpha));
            c.drawCircle(x + dot, y - text.getTextSize() * 0.35f, dot, fill);
            x += dot * 2 + dp(8);
            text.setColor(withAlpha(0xFFFFFFFF, 0.9f * alpha));
            c.drawText(parts[i], x, y, text);
            x += text.measureText(parts[i]) + gap;
        }
        text.setTextAlign(Paint.Align.CENTER);
    }

    private float maxCornerDistance(float x, float y) {
        float w = getWidth();
        float h = getHeight();
        float dx = Math.max(x, w - x);
        float dy = Math.max(y, h - y);
        return (float) Math.sqrt(dx * dx + dy * dy);
    }

    // ------------------------------------------------------------------ Haptik

    private void tick(long ms) {
        vibrate(new long[]{0, ms});
    }

    @SuppressWarnings("deprecation")
    private void vibrate(long[] pattern) {
        try {
            if (vibrator != null && vibrator.hasVibrator()) vibrator.vibrate(pattern, -1);
        } catch (RuntimeException ignored) {
            // Vibration ist nur Zusatz.
        }
    }

    // ------------------------------------------------------------------ Helfer

    private float dp(float v) {
        return v * density;
    }

    private float sp(float v) {
        return v * scaledDensity;
    }

    private static float clamp01(float v) {
        return v < 0f ? 0f : (v > 1f ? 1f : v);
    }

    private static float easeOutCubic(float t) {
        float u = 1f - t;
        return 1f - u * u * u;
    }

    private static float easeOutBack(float t) {
        float c1 = 1.70158f;
        float c3 = c1 + 1f;
        float u = t - 1f;
        return 1f + c3 * u * u * u + c1 * u * u;
    }

    private static float smooth(float t) {
        return t * t * (3f - 2f * t);
    }

    private static int withAlpha(int color, float a) {
        int alpha = Math.round(Color.alpha(color) * clamp01(a));
        return (color & 0x00FFFFFF) | (alpha << 24);
    }

    private static int lerpColor(int a, int b, float t) {
        int r = Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * t);
        int g = Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * t);
        int bl = Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t);
        return Color.argb(255, r, g, bl);
    }

    private static int darken(int c, float f) {
        return Color.argb(255, Math.round(Color.red(c) * f), Math.round(Color.green(c) * f),
                Math.round(Color.blue(c) * f));
    }
}
