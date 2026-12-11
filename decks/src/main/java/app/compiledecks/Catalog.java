package app.compiledecks;

import java.util.HashSet;
import java.util.Set;

/** Alle bekannten Compile-Boxen mit ihren Protokollen (Decks). */
final class Catalog {

    static final class ProtocolSet {
        final String id;
        final String name;
        final boolean expansion;
        final int color;
        final String[] protocols;

        ProtocolSet(String id, String name, boolean expansion, int color, String... protocols) {
            this.id = id;
            this.name = name;
            this.expansion = expansion;
            this.color = color;
            this.protocols = protocols;
        }
    }

    static final class Protocol {
        final String name;
        final ProtocolSet set;

        Protocol(String name, ProtocolSet set) {
            this.name = name;
            this.set = set;
        }

        String key() {
            return Catalog.key(set, name);
        }
    }

    static String key(ProtocolSet set, String name) {
        return set.id + "/" + name;
    }

    static final ProtocolSet[] SETS = {
            new ProtocolSet("main1", "Main 1", false, 0xFF40C4FF,
                    "Darkness", "Death", "Fire", "Gravity", "Life", "Light",
                    "Metal", "Plague", "Psychic", "Speed", "Spirit", "Water"),
            new ProtocolSet("main2", "Main 2", false, 0xFFFFB300,
                    "Chaos", "Clarity", "Corruption", "Courage", "Fear", "Ice",
                    "Luck", "Mirror", "Peace", "Smoke", "Time", "War"),
            new ProtocolSet("main3", "Main 3", false, 0xFFE040FB,
                    "Ambush", "Envy", "Fulcrum", "Gluttony", "Greed", "Lust",
                    "Momentum", "Nova", "Overwhelm", "Pride", "Sloth", "Wrath"),
            new ProtocolSet("aux1", "Aux 1", true, 0xFFFF5252,
                    "Apathy", "Hate", "Love"),
            new ProtocolSet("aux2", "Aux 2", true, 0xFF69F0AE,
                    "Assimilation", "Diversity", "Unity"),
            new ProtocolSet("aux3", "Aux 3", true, 0xFF18FFFF,
                    "Flexible", "Inert", "Rigid"),
    };

    /** Beim ersten Start aktiv: Main 1, Main 2 und Aux 1. */
    static Set<String> defaultSets() {
        Set<String> s = new HashSet<String>();
        s.add("main1");
        s.add("main2");
        s.add("aux1");
        return s;
    }

    private Catalog() {
    }
}
