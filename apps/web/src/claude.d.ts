/** Die Teile der Claude-Laufzeit, die diese Seite nutzt (siehe Runtime contract 0.2.x). */

export interface DbFehler {
  code: string;
  message: string;
}

export interface DokumentSnapshot {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
}

export interface QuerySnapshot {
  docs: DokumentSnapshot[];
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
}

export interface DokumentRef {
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}

export interface SammlungRef {
  doc(id: string): DokumentRef;
  onSnapshot(next: (snap: QuerySnapshot) => void, error?: (e: DbFehler) => void): () => void;
}

export interface Db {
  collection(path: string): SammlungRef;
}

export interface Nutzer {
  id(): Promise<string | null>;
}

export interface Downloads {
  save(req: { filename: string; data: string | Blob }): Promise<{ status: "saved" | "delivered" }>;
}

export interface ClaudeLaufzeit {
  use(name: "db"): Promise<Db | null>;
  use(name: "user"): Promise<Nutzer | null>;
  use(name: "downloads"): Promise<Downloads | null>;
  hot?: {
    data?: unknown;
    ready?: (start: (data: unknown) => void) => void;
    snapshot?: (fn: () => unknown) => void;
  };
}

declare global {
  interface Window {
    claude?: ClaudeLaufzeit;
  }
}
