package app.compiledecks;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ScrollView;
import android.widget.TextView;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import org.robolectric.shadows.ShadowLooper;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Robolectric-Tests für Compile Decks.
 * Ausführen: ./gradlew :decks:testDebugUnitTest  (Screenshots mit -Dshots=<ordner>)
 */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, qualifiers = "w400dp-h800dp-xhdpi")
public class DecksTest {

    // ------------------------------------------------------------ reine Logik

    private static List<Catalog.Protocol> allProtocols() {
        List<Catalog.Protocol> all = new ArrayList<Catalog.Protocol>();
        for (Catalog.ProtocolSet s : Catalog.SETS) for (String p : s.protocols) all.add(new Catalog.Protocol(p, s));
        return all;
    }

    @Test
    public void catalogHasUniqueNames() {
        Set<String> names = new HashSet<String>();
        for (Catalog.Protocol p : allProtocols()) assertTrue("doppelt: " + p.name, names.add(p.name));
        assertEquals(12 + 12 + 3 + 3, names.size());
    }

    @Test
    public void drawGivesDistinctDecks() {
        List<Catalog.Protocol> pool = allProtocols();
        Random r = new Random(1);
        for (int i = 0; i < 2000; i++) {
            int players = 1 + r.nextInt(4);
            int per = 1 + r.nextInt(4);
            Draw.Result res = Draw.draw(pool, players, per, r);
            assertEquals(players, res.hands.size());
            Set<String> seen = new HashSet<String>();
            for (List<Catalog.Protocol> h : res.hands) {
                assertEquals(per, h.size());
                for (Catalog.Protocol p : h) assertTrue(seen.add(p.key()));
            }
            assertTrue(res.starter >= 0 && res.starter < players);
        }
    }

    @Test
    public void drawRejectsTooSmallPool() {
        try {
            Draw.draw(allProtocols().subList(0, 5), 2, 3, new Random());
            fail();
        } catch (IllegalArgumentException expected) {
            // ok
        }
    }

    @Test
    public void drawIsUniform() {
        List<Catalog.Protocol> pool = allProtocols().subList(0, 8);
        int rounds = 16000;
        Map<String, Integer> count = new HashMap<String, Integer>();
        int[] starter = new int[2];
        Random r = new java.security.SecureRandom();
        for (int i = 0; i < rounds; i++) {
            Draw.Result res = Draw.draw(pool, 2, 3, r);
            for (Catalog.Protocol p : res.hands.get(0)) {
                Integer c = count.get(p.name);
                count.put(p.name, c == null ? 1 : c + 1);
            }
            starter[res.starter]++;
        }
        // Jedes Deck landet mit Wahrscheinlichkeit 3/8 bei Spieler 1.
        double expected = rounds * 3.0 / 8.0;
        double chi = 0;
        for (Catalog.Protocol p : pool) {
            Integer c = count.get(p.name);
            double d = (c == null ? 0 : c) - expected;
            chi += d * d / expected;
        }
        System.out.println("Verteilung Spieler 1: " + count + " chi2=" + chi + " Starter " + starter[0] + "/" + starter[1]);
        assertTrue("chi2 " + chi, chi < 24.3); // df=7, p=0.001
        assertTrue(Math.abs(starter[0] - rounds / 2) < rounds * 0.03);
    }

    // ------------------------------------------------------------ Oberfläche

    private static void advance(long ms) {
        ShadowLooper.idleMainLooper(ms, TimeUnit.MILLISECONDS);
    }

    private static View byDescription(View root, String desc) {
        ArrayList<View> out = new ArrayList<View>();
        root.findViewsWithText(out, desc, View.FIND_VIEWS_WITH_CONTENT_DESCRIPTION);
        assertFalse("nicht gefunden: " + desc, out.isEmpty());
        return out.get(0);
    }

    private static List<ScrollView> scrollViews(View v, List<ScrollView> out) {
        if (v instanceof ScrollView) out.add((ScrollView) v);
        if (v instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) scrollViews(g.getChildAt(i), out);
        }
        return out;
    }

    private static void shot(View v, String name) throws Exception {
        String dir = System.getProperty("shots");
        if (dir == null) return;
        Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(b));
        FileOutputStream out = new FileOutputStream(new File(dir, name + ".png"));
        try {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        } finally {
            out.close();
        }
    }

    private static String text(View v) {
        return ((TextView) v).getText().toString();
    }

    @Test
    public void fullFlow() throws Exception {
        ActivityController<MainActivity> ctl = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity a = ctl.get();
        View root = a.getWindow().getDecorView();
        advance(100);
        // Keine Vorauswahl
        assertEquals(0, a.currentPool().size());
        assertFalse(a.drawButton.isEnabled());
        shot(root, "d00_start_empty");

        // Compile 1 + 2 und Erweiterung Purple antippen (Schalter bzw. ganze Karte)
        byDescription(root, "Compile 1 verwenden").performClick();
        byDescription(root, "Compile 2 verwenden").performClick();
        ((View) byDescription(root, "Erweiterung Purple verwenden").getParent().getParent()).performClick();
        assertEquals(27, a.currentPool().size());
        assertTrue(a.drawButton.isEnabled());
        advance(300);
        shot(root, "d01_setup");
        List<ScrollView> scrolls = scrollViews(root, new ArrayList<ScrollView>());
        shot(scrolls.get(0).getChildAt(0), "d02_setup_full");

        // Auslosen
        a.drawButton.performClick();
        assertTrue(a.isSpinning());
        advance(700);
        shot(root, "d03_spinning");
        advance(3000);
        assertFalse(a.isSpinning());
        Draw.Result res = a.lastResult;
        assertEquals(2, res.hands.size());
        Set<String> seen = new HashSet<String>();
        Set<String> poolKeys = new HashSet<String>();
        for (Catalog.Protocol p : a.currentPool()) poolKeys.add(p.key());
        for (List<Catalog.Protocol> h : res.hands) {
            assertEquals(3, h.size());
            for (Catalog.Protocol p : h) {
                assertTrue(seen.add(p.key()));
                assertTrue(poolKeys.contains(p.key()));
            }
        }
        shot(root, "d04_result");

        // Neu auslosen, zurück zur Auswahl
        a.rerollButton.performClick();
        advance(4000);
        assertFalse(a.isSpinning());
        a.backButton.performClick();

        // Nur die Purple-Erweiterung -> 3 Decks -> gesperrt
        byDescription(root, "Compile 1 verwenden").performClick();
        byDescription(root, "Compile 2 verwenden").performClick();
        assertEquals(3, a.currentPool().size());
        assertFalse(a.drawButton.isEnabled());
        advance(300);
        shot(root, "d05_too_few");
        // + Erweiterung Gold -> 6 Decks -> geht
        byDescription(root, "Erweiterung Gold verwenden").performClick();
        assertEquals(6, a.currentPool().size());
        assertTrue(a.drawButton.isEnabled());
        a.drawButton.performClick();
        advance(4000);
        Set<String> got = new HashSet<String>();
        for (List<Catalog.Protocol> h : a.lastResult.hands) for (Catalog.Protocol p : h) got.add(p.set.id);
        assertTrue(got.contains("purple_x") && got.contains("gold_x") && got.size() == 2);

        // Nach Neustart wieder nichts ausgewählt
        ctl.pause().stop().destroy();
        MainActivity b = Robolectric.buildActivity(MainActivity.class).setup().get();
        assertEquals(0, b.currentPool().size());
    }
}
