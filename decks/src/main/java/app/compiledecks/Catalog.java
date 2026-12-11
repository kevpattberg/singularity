package app.compiledecks;

/**
 * Die deutschen Compile-Boxen (Pegasus Spiele) mit ihren Protokollen (Decks).
 * Compile 1 = Purple Edition, Compile 2 = Gold Edition, dazu je eine Erweiterung.
 */
final class Catalog {

    static final class ProtocolSet {
        final String id;
        final String name;
        final String subtitle;
        final int color;
        final String[] protocols;

        ProtocolSet(String id, String name, String subtitle, int color, String... protocols) {
            this.id = id;
            this.name = name;
            this.subtitle = subtitle;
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
            new ProtocolSet("purple", "Compile 1", "Purple Edition · 12 Decks", 0xFFB388FF,
                    "Dunkelheit", "Feuer", "Geist", "Geschwindigkeit", "Hellseher", "Leben",
                    "Licht", "Metall", "Pest", "Schwerkraft", "Tod", "Wasser"),
            new ProtocolSet("gold", "Compile 2", "Gold Edition · 12 Decks", 0xFFFFC400,
                    "Chaos", "Eis", "Frieden", "Furcht", "Glück", "Klarheit",
                    "Korruption", "Krieg", "Mut", "Rauch", "Spiegel", "Zeit"),
            new ProtocolSet("purple_x", "Erweiterung Purple", "Erweiterung zu Compile 1 · 3 Decks", 0xFFFF5252,
                    "Gleichgültigkeit", "Hass", "Liebe"),
            new ProtocolSet("gold_x", "Erweiterung Gold", "Erweiterung zu Compile 2 · 3 Decks", 0xFF69F0AE,
                    "Assimilation", "Einheit", "Vielfalt"),
    };

    private Catalog() {
    }
}
