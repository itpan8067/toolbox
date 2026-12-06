import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { LayoutEngine, ThemeKey } from '../constants';

export interface SavedDiagram {
  id: string;
  title: string;
  code: string;
  updatedAt: number;
}

export interface DraftState {
  currentId: string;
  title: string;
  code: string;
  autoUpdate: boolean;
  darkMode: boolean;
  theme: ThemeKey;
  layout: LayoutEngine;
}

interface MermaidStudioDB extends DBSchema {
  draft: {
    key: string;
    value: DraftState;
  };
  diagrams: {
    key: string;
    value: SavedDiagram;
    indexes: { 'by-updated': number };
  };
}

const DB_NAME = 'mermaid_studio_db';
const DB_VERSION = 1;
const DRAFT_KEY = 'active_draft';

let dbPromise: Promise<IDBPDatabase<MermaidStudioDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<MermaidStudioDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('draft')) {
          db.createObjectStore('draft');
        }
        if (!db.objectStoreNames.contains('diagrams')) {
          const store = db.createObjectStore('diagrams', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
      }
    });
  }
  return dbPromise;
}

export async function loadDraft(): Promise<DraftState | undefined> {
  try {
    const db = await getDb();
    return await db.get('draft', DRAFT_KEY);
  } catch {
    return undefined;
  }
}

export async function saveDraft(draft: DraftState): Promise<void> {
  try {
    const db = await getDb();
    await db.put('draft', draft, DRAFT_KEY);
  } catch {
    // ignore quota errors silently on draft; explicit saves alert user
  }
}

export async function listDiagrams(): Promise<SavedDiagram[]> {
  try {
    const db = await getDb();
    const all = await db.getAllFromIndex('diagrams', 'by-updated');
    return all.reverse();
  } catch {
    return [];
  }
}

export async function putDiagram(diagram: SavedDiagram): Promise<void> {
  const db = await getDb();
  await db.put('diagrams', diagram);
}

export async function removeDiagram(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('diagrams', id);
}

export async function clearAllDiagrams(): Promise<void> {
  const db = await getDb();
  await db.clear('diagrams');
}
