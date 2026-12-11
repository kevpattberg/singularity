package app.compiledecks;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/** Zufällige Zuteilung der Decks an die Spieler. */
final class Draw {

    static final class Result {
        /** hands.get(spieler) = gezogene Decks dieses Spielers. */
        final List<List<Catalog.Protocol>> hands;
        final int starter;

        Result(List<List<Catalog.Protocol>> hands, int starter) {
            this.hands = hands;
            this.starter = starter;
        }
    }

    /**
     * Mischt den Pool gleichverteilt (Fisher-Yates) und gibt jedem Spieler
     * {@code perPlayer} verschiedene Decks. Kein Deck wird doppelt vergeben.
     */
    static Result draw(List<Catalog.Protocol> pool, int players, int perPlayer, Random rng) {
        if (players < 1 || perPlayer < 1) throw new IllegalArgumentException("players/perPlayer < 1");
        if (pool.size() < players * perPlayer) {
            throw new IllegalArgumentException("Pool zu klein: " + pool.size() + " < " + players * perPlayer);
        }
        ArrayList<Catalog.Protocol> deck = new ArrayList<Catalog.Protocol>(pool);
        Collections.shuffle(deck, rng);
        List<List<Catalog.Protocol>> hands = new ArrayList<List<Catalog.Protocol>>(players);
        for (int p = 0; p < players; p++) {
            hands.add(new ArrayList<Catalog.Protocol>(deck.subList(p * perPlayer, (p + 1) * perPlayer)));
        }
        return new Result(hands, rng.nextInt(players));
    }

    private Draw() {
    }
}
