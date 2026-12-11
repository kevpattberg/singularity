package app.startspieler;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.SystemClock;
import android.view.MotionEvent;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Robolectric-Tests: echte Android-Laufzeit auf der JVM inkl. Zeichnen (Native Graphics).
 * Ausführen: ./gradlew testDebugUnitTest
 */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, qualifiers = "w400dp-h800dp-xhdpi")
public class ChooserViewTest {

    /** Simuliert mehrere Finger und erzeugt passende MotionEvents. */
    static class Touch {
        final ChooserView v;
        final LinkedHashMap<Integer, float[]> p = new LinkedHashMap<>();
        long downTime;

        Touch(ChooserView v) { this.v = v; }

        MotionEvent build(int action, int actionIndex) {
            int n = p.size();
            MotionEvent.PointerProperties[] props = new MotionEvent.PointerProperties[n];
            MotionEvent.PointerCoords[] coords = new MotionEvent.PointerCoords[n];
            int i = 0;
            for (Map.Entry<Integer, float[]> e : p.entrySet()) {
                props[i] = new MotionEvent.PointerProperties();
                props[i].id = e.getKey();
                props[i].toolType = MotionEvent.TOOL_TYPE_FINGER;
                coords[i] = new MotionEvent.PointerCoords();
                coords[i].x = e.getValue()[0];
                coords[i].y = e.getValue()[1];
                coords[i].pressure = 1f;
                coords[i].size = 1f;
                i++;
            }
            int a = action | (actionIndex << MotionEvent.ACTION_POINTER_INDEX_SHIFT);
            return MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), a, n, props, coords,
                    0, 0, 1f, 1f, 0, 0, 0, 0);
        }

        int indexOf(int id) {
            int i = 0;
            for (Integer k : p.keySet()) { if (k == id) return i; i++; }
            return -1;
        }

        void down(int id, float x, float y) {
            boolean first = p.isEmpty();
            if (first) downTime = SystemClock.uptimeMillis();
            // Zeiger nach ID sortiert einfügen (wie Android)
            LinkedHashMap<Integer, float[]> copy = new LinkedHashMap<>(p);
            copy.put(id, new float[]{x, y});
            p.clear();
            copy.keySet().stream().sorted().forEach(k -> p.put(k, copy.get(k)));
            dispatch(build(first ? MotionEvent.ACTION_DOWN : MotionEvent.ACTION_POINTER_DOWN, indexOf(id)));
        }

        void move(int id, float x, float y) {
            p.put(id, new float[]{x, y});
            dispatch(build(MotionEvent.ACTION_MOVE, 0));
        }

        void up(int id) {
            boolean last = p.size() == 1;
            dispatch(build(last ? MotionEvent.ACTION_UP : MotionEvent.ACTION_POINTER_UP, indexOf(id)));
            p.remove(id);
        }

        void upAll() {
            for (Integer id : new ArrayList<>(p.keySet())) up(id);
        }

        void dispatch(MotionEvent e) {
            v.dispatchTouchEvent(e);
            e.recycle();
        }
    }

    private ChooserView launch() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        ChooserView v = (ChooserView) ((android.view.ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0);
        // Vor jedem Test Modus zurücksetzen
        a.getSharedPreferences("startspieler", 0).edit().clear().commit();
        return v;
    }

    private static void advance(long ms) {
        org.robolectric.shadows.ShadowLooper.idleMainLooper(ms, java.util.concurrent.TimeUnit.MILLISECONDS);
    }

    /** Screenshots nur, wenn -Dshots=<ordner> gesetzt ist. */
    private static void shot(ChooserView v, String name) throws Exception {
        String dir = System.getProperty("shots");
        if (dir == null) return;
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(b));
        File f = new File(dir, name + ".png");
        try (FileOutputStream out = new FileOutputStream(f)) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
    }

    private static void tapChip(Touch t) {
        // Modus-Knopf oben mittig (bei xhdpi: y ~ 40dp..86dp -> 80..172 px)
        t.down(0, t.v.getWidth() / 2f, 125);
        t.up(0);
    }

    @Test
    public void screenshotsAllModes() throws Exception {
        ChooserView v = launch();
        assertTrue(v.getWidth() > 0);
        System.out.println("View size " + v.getWidth() + "x" + v.getHeight());
        Touch t = new Touch(v);
        advance(1000);
        draw(v);
        shot(v, "01_idle");

        // Startspieler
        t.down(0, 200, 1300);
        advance(150);
        t.down(1, 650, 1250);
        advance(150);
        t.down(2, 420, 350);
        advance(120);
        t.down(3, 90, 800);
        advance(1400);
        assertEquals(ChooserView.STATE_WAITING, v.getState());
        draw(v);
        shot(v, "02_waiting_countdown");
        advance(1200);
        assertEquals(ChooserView.STATE_RESULT, v.getState());
        advance(900);
        draw(v);
        shot(v, "03_result_start");
        int winners = 0;
        for (ChooserView.Finger f : v.getFingers()) if (f.winner) winners++;
        assertEquals(1, winners);
        t.upAll();
        advance(ChooserView.RESULT_HOLD_MS + 100);
        assertEquals(ChooserView.STATE_IDLE, v.getState());

        // Reihenfolge
        advance(600);
        draw(v);
        tapChip(t);
        assertEquals(ChooserView.MODE_ORDER, v.getMode());
        advance(600);
        draw(v);
        shot(v, "04_idle_mode_order");
        t.down(0, 180, 1350);
        t.down(1, 640, 1300);
        t.down(2, 400, 420);
        t.down(3, 90, 820);
        t.down(4, 720, 760);
        advance(ChooserView.COUNTDOWN_MS + 50);
        assertEquals(ChooserView.STATE_RESULT, v.getState());
        advance(2000);
        draw(v);
        shot(v, "05_result_order");
        t.upAll();
        advance(ChooserView.RESULT_HOLD_MS + 600);

        // 2 Teams
        draw(v);
        tapChip(t);
        assertEquals(ChooserView.MODE_TEAMS2, v.getMode());
        advance(600);
        t.down(0, 180, 1350);
        t.down(1, 640, 1300);
        t.down(2, 400, 420);
        t.down(3, 90, 820);
        t.down(4, 720, 760);
        advance(ChooserView.COUNTDOWN_MS + 1200);
        draw(v);
        shot(v, "06_result_teams2");
        int[] teams = new int[2];
        for (ChooserView.Finger f : v.getFingers()) teams[f.team]++;
        assertTrue(Math.abs(teams[0] - teams[1]) <= 1);
        // Neuer Finger im Ergebnis wird ignoriert
        t.down(7, 400, 1000);
        assertEquals(5, v.getFingers().size());
        t.upAll();
        advance(ChooserView.RESULT_HOLD_MS - 300);
        draw(v);
        shot(v, "07_result_fading");
        advance(400);
        assertEquals(ChooserView.STATE_IDLE, v.getState());
    }

    @Test
    public void teams3Screenshot() throws Exception {
        ChooserView v = launch();
        Touch t = new Touch(v);
        advance(800);
        draw(v);
        tapChip(t); tapChip(t); tapChip(t);
        assertEquals(ChooserView.MODE_TEAMS3, v.getMode());
        float[][] pos = {{150,300},{650,280},{400,700},{120,1000},{680,1050},{300,1400},{560,1420}};
        for (int i = 0; i < pos.length; i++) t.down(i, pos[i][0], pos[i][1]);
        advance(ChooserView.COUNTDOWN_MS + 1500);
        draw(v);
        shot(v, "08_result_teams3");
        int[] teams = new int[3];
        for (ChooserView.Finger f : v.getFingers()) teams[f.team]++;
        java.util.Arrays.sort(teams);
        assertTrue(teams[2] - teams[0] <= 1);
    }

    @Test
    public void liftingFingerResetsCountdown() {
        ChooserView v = launch();
        Touch t = new Touch(v);
        t.down(0, 100, 100);
        t.down(1, 500, 500);
        advance(2000);
        t.down(2, 300, 900); // Änderung -> Countdown neu
        advance(2000);
        assertEquals(ChooserView.STATE_WAITING, v.getState());
        t.up(2);
        advance(2000);
        assertEquals(ChooserView.STATE_WAITING, v.getState());
        advance(600);
        assertEquals(ChooserView.STATE_RESULT, v.getState());
        assertEquals(2, v.getFingers().size());
    }

    @Test
    public void singleFingerNeverDecides() {
        ChooserView v = launch();
        Touch t = new Touch(v);
        t.down(0, 100, 100);
        advance(10000);
        assertEquals(ChooserView.STATE_WAITING, v.getState());
        t.up(0);
        assertEquals(ChooserView.STATE_IDLE, v.getState());
    }

    @Test
    public void winnerIsUniform() {
        ChooserView v = launch();
        Touch t = new Touch(v);
        int n = 4, rounds = 4000;
        int[] count = new int[n];
        for (int r = 0; r < rounds; r++) {
            for (int i = 0; i < n; i++) t.down(i, 100 + i * 150, 300 + i * 200);
            advance(ChooserView.COUNTDOWN_MS + 10);
            assertEquals(ChooserView.STATE_RESULT, v.getState());
            for (ChooserView.Finger f : v.getFingers()) if (f.winner) count[f.pointerId]++;
            t.upAll();
            advance(ChooserView.RESULT_HOLD_MS + 10);
        }
        double expected = rounds / (double) n, chi = 0;
        for (int c : count) chi += (c - expected) * (c - expected) / expected;
        System.out.println("Gewinner-Verteilung " + java.util.Arrays.toString(count) + " chi2=" + chi);
        // df=3, p=0.001 -> 16.27
        assertTrue("chi2 zu hoch: " + chi, chi < 16.27);
    }

    @Test
    public void randomTouchFuzz() {
        ChooserView v = launch();
        Touch t = new Touch(v);
        Random r = new Random(42);
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        int results = 0;
        for (int step = 0; step < 6000; step++) {
            int op = r.nextInt(10);
            List<Integer> ids = new ArrayList<>(t.p.keySet());
            if (op < 3 && t.p.size() < 10) {
                int id = 0;
                while (t.p.containsKey(id)) id++;
                t.down(id, r.nextFloat() * v.getWidth(), r.nextFloat() * v.getHeight());
            } else if (op < 5 && !ids.isEmpty()) {
                t.up(ids.get(r.nextInt(ids.size())));
            } else if (op < 7 && !ids.isEmpty()) {
                t.move(ids.get(r.nextInt(ids.size())), r.nextFloat() * v.getWidth(), r.nextFloat() * v.getHeight());
            } else if (op == 7 && !t.p.isEmpty()) {
                t.dispatch(t.build(MotionEvent.ACTION_CANCEL, 0));
                t.p.clear();
            } else {
                advance(r.nextInt(1500));
            }
            if (v.getState() == ChooserView.STATE_RESULT) results++;
            if (step % 7 == 0) v.draw(c);
        }
        System.out.println("Fuzz ok, Schritte im Ergebnis: " + results);
        assertTrue(results > 0);
    }

    private static void draw(ChooserView v) {
        // nur damit Layout-abhängige Werte (Modus-Knopf) gesetzt sind
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(b));
    }
}
