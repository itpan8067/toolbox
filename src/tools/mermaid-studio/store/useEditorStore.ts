import { create } from 'zustand';
import { DEFAULT_CODE, DEFAULT_TITLE, type LayoutEngine, type ThemeKey } from '../core/constants';
import {
  clearAllDiagrams,
  listDiagrams,
  loadDraft,
  putDiagram,
  removeDiagram,
  saveDraft,
  type SavedDiagram
} from '../core/storage/db';
import { clearActiveFileHandle } from '../core/storage/localFile';
import { useThemeStore } from '../../../store/useThemeStore';

export type SelectedItem =
  | { type: 'node'; id: string; el: Element }
  | { type: 'cluster'; id: string; el: Element }
  | { type: 'edge'; edgeIndex: number; src: string | null; tgt: string | null; el: SVGPathElement };

interface EditorStore {
  hydrated: boolean;
  currentId: string;
  title: string;
  code: string;
  autoUpdate: boolean;
  darkMode: boolean;
  theme: ThemeKey;
  layout: LayoutEngine;
  panMode: boolean;
  editorVisible: boolean;
  diagrams: SavedDiagram[];
  selectedItem: SelectedItem | null;
  selectedItems: SelectedItem[];
  error: string | null;
  toast: string | null;
  modal: 'history' | 'shortcuts' | null;
  renderRequestSeq: number;
  fitRequestSeq: number;
  codeHistoryPast: string[];
  codeHistoryFuture: string[];
  lastCodeEditAt: number;

  hydrate: () => Promise<void>;
  setTitle: (title: string) => void;
  setCode: (code: string) => void;
  toggleAutoUpdate: () => void;
  toggleDarkMode: () => void;
  setTheme: (theme: ThemeKey) => void;
  setLayout: (layout: LayoutEngine) => void;
  togglePanMode: () => void;
  toggleEditorVisible: () => void;
  setSelectedItem: (item: SelectedItem | null) => void;
  setSelectedItems: (items: SelectedItem[]) => void;
  setError: (err: string | null) => void;
  showToast: (msg: string) => void;
  setModal: (modal: 'history' | 'shortcuts' | null) => void;
  triggerManualRender: (shouldFit?: boolean) => void;
  undoCodeChange: () => void;
  redoCodeChange: () => void;

  newDiagram: () => void;
  duplicateDiagram: () => Promise<void>;
  saveCurrentDiagram: (customMsg?: string) => Promise<void>;
  openSavedDiagram: (id: string) => void;
  deleteSavedDiagram: (id: string) => Promise<void>;
  clearSavedDiagrams: () => Promise<void>;
  loadExternalDiagram: (title: string, code: string) => void;
}

let draftTimer: number | null = null;
let toastTimer: number | null = null;

const MAX_CODE_HISTORY = 50;
const MAX_CODE_HISTORY_CHARS = 2_000_000;
const CODE_HISTORY_GROUP_MS = 650;

function trimHistory(entries: string[], removeFromStart: boolean): string[] {
  const next = [...entries];
  let totalChars = next.reduce((total, entry) => total + entry.length, 0);
  while (next.length > MAX_CODE_HISTORY || totalChars > MAX_CODE_HISTORY_CHARS) {
    const removed = removeFromStart ? next.shift() : next.pop();
    if (removed === undefined) break;
    totalChars -= removed.length;
  }
  return next;
}

function pushPast(history: string[], code: string): string[] {
  return trimHistory([...history, code], true);
}

function pushFuture(history: string[], code: string): string[] {
  // The next redo step is at index 0, so discard the furthest future item first.
  return trimHistory([code, ...history], false);
}

function resetCodeHistory() {
  return { codeHistoryPast: [] as string[], codeHistoryFuture: [] as string[], lastCodeEditAt: 0 };
}

function schedulePersistDraft(get: () => EditorStore) {
  if (draftTimer !== null) window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(() => {
    const s = get();
    void saveDraft({
      currentId: s.currentId,
      title: s.title,
      code: s.code,
      autoUpdate: s.autoUpdate,
      darkMode: s.darkMode,
      theme: s.theme,
      layout: s.layout
    });
  }, 600);
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  hydrated: false,
  currentId: 'prog_default',
  title: DEFAULT_TITLE,
  code: DEFAULT_CODE,
  autoUpdate: true,
  darkMode: false,
  theme: 'redux',
  layout: 'elk',
  panMode: true,
  editorVisible: true,
  diagrams: [],
  selectedItem: null,
  selectedItems: [],
  error: null,
  toast: null,
  modal: null,
  renderRequestSeq: 0,
  fitRequestSeq: 0,
  ...resetCodeHistory(),

  hydrate: async () => {
    const [draft, savedList] = await Promise.all([loadDraft(), listDiagrams()]);
    let diagrams = savedList;
    const nextState = {
      currentId: draft?.currentId || 'prog_default',
      title: draft?.title || DEFAULT_TITLE,
      code: draft?.code ?? DEFAULT_CODE,
      autoUpdate: draft?.autoUpdate ?? true,
      darkMode: useThemeStore.getState().darkMode,
      theme: draft?.theme || 'redux',
      layout: draft?.layout || 'elk'
    };

    if (diagrams.length === 0) {
      const initialRecord: SavedDiagram = {
        id: nextState.currentId,
        title: nextState.title,
        code: nextState.code,
        updatedAt: Date.now()
      };
      await putDiagram(initialRecord);
      diagrams = [initialRecord];
    }

    useThemeStore.getState().setDarkMode(nextState.darkMode);
    set({ ...nextState, ...resetCodeHistory(), diagrams, hydrated: true });
  },

  setTitle: (title) => {
    set({ title });
    schedulePersistDraft(get);
  },

  setCode: (code) => {
    const current = get();
    if (code === current.code) return;

    const now = Date.now();
    const isSameTypingBurst = current.lastCodeEditAt > 0 &&
      now - current.lastCodeEditAt <= CODE_HISTORY_GROUP_MS;
    const codeHistoryPast = isSameTypingBurst
      ? current.codeHistoryPast
      : pushPast(current.codeHistoryPast, current.code);

    set({
      code,
      codeHistoryPast,
      codeHistoryFuture: [],
      lastCodeEditAt: now
    });
    schedulePersistDraft(get);
  },

  toggleAutoUpdate: () => {
    const next = !get().autoUpdate;
    set({ autoUpdate: next });
    schedulePersistDraft(get);
    if (next) set((s) => ({ renderRequestSeq: s.renderRequestSeq + 1 }));
  },

  toggleDarkMode: () => {
    const next = !get().darkMode;
    useThemeStore.getState().setDarkMode(next);
    set({ darkMode: next });
    schedulePersistDraft(get);
  },

  setTheme: (theme) => {
    set({ theme });
    schedulePersistDraft(get);
  },

  setLayout: (layout) => {
    set({ layout });
    schedulePersistDraft(get);
    get().showToast(layout === 'elk' ? '已切换至 ELK 正交布局' : '已切换至 Dagre 快速布局');
  },

  togglePanMode: () => {
    const next = !get().panMode;
    if (next) set({ panMode: next, selectedItem: null, selectedItems: [] });
    else set({ panMode: next });
  },

  toggleEditorVisible: () => {
    set((s) => ({ editorVisible: !s.editorVisible, fitRequestSeq: s.fitRequestSeq + 1 }));
  },

  setSelectedItem: (selectedItem) => set({ selectedItem, selectedItems: selectedItem ? [selectedItem] : [] }),
  setSelectedItems: (selectedItems) => set({ selectedItems, selectedItem: selectedItems[0] || null }),
  setError: (error) => set({ error }),

  showToast: (msg) => {
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = window.setTimeout(() => set({ toast: null }), 2200);
  },

  setModal: (modal) => set({ modal }),

  triggerManualRender: (shouldFit = false) => {
    set((s) => ({
      renderRequestSeq: s.renderRequestSeq + 1,
      fitRequestSeq: shouldFit ? s.fitRequestSeq + 1 : s.fitRequestSeq
    }));
  },

  undoCodeChange: () => {
    const current = get();
    if (current.codeHistoryPast.length === 0) return;
    const previousCode = current.codeHistoryPast[current.codeHistoryPast.length - 1];
    set({
      code: previousCode,
      codeHistoryPast: current.codeHistoryPast.slice(0, -1),
      codeHistoryFuture: pushFuture(current.codeHistoryFuture, current.code),
      lastCodeEditAt: 0,
      selectedItem: null,
      selectedItems: []
    });
    schedulePersistDraft(get);
  },

  redoCodeChange: () => {
    const current = get();
    if (current.codeHistoryFuture.length === 0) return;
    const nextCode = current.codeHistoryFuture[0];
    set({
      code: nextCode,
      codeHistoryPast: pushPast(current.codeHistoryPast, current.code),
      codeHistoryFuture: current.codeHistoryFuture.slice(1),
      lastCodeEditAt: 0,
      selectedItem: null,
      selectedItems: []
    });
    schedulePersistDraft(get);
  },

  newDiagram: () => {
    clearActiveFileHandle();
    const id = `prog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const code = `flowchart TD\n  A["Start"] --> B["Process"]\n  B --> C["End"]`;
    set((s) => ({
      currentId: id,
      title: 'Untitled Diagram',
      code,
      ...resetCodeHistory(),
      selectedItem: null,
      selectedItems: [],
      fitRequestSeq: s.fitRequestSeq + 1
    }));
    schedulePersistDraft(get);
    get().showToast('已新建图表（点击「保存」可加入历史列表）');
  },

  duplicateDiagram: async () => {
    clearActiveFileHandle();
    const id = `prog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const title = `${get().title || 'Diagram'} (Copy)`;
    set({ currentId: id, title, ...resetCodeHistory(), selectedItem: null, selectedItems: [] });
    await get().saveCurrentDiagram('已创建副本并保存');
  },

  saveCurrentDiagram: async (customMsg = '已保存当前图表') => {
    const s = get();
    const id = s.currentId || `prog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const title = (s.title || '').trim() || 'Untitled Diagram';
    const record: SavedDiagram = {
      id,
      title,
      code: s.code,
      updatedAt: Date.now()
    };
    try {
      await putDiagram(record);
      const diagrams = await listDiagrams();
      set({ currentId: id, title, diagrams });
      schedulePersistDraft(get);
      get().showToast(customMsg);
    } catch {
      get().showToast('保存失败：本地存储空间不足');
    }
  },

  openSavedDiagram: (id) => {
    const item = get().diagrams.find((d) => d.id === id);
    if (!item) return;
    clearActiveFileHandle();
    set((s) => ({
      currentId: item.id,
      title: item.title || 'Untitled Diagram',
      code: item.code,
      ...resetCodeHistory(),
      selectedItem: null,
      selectedItems: [],
      modal: null,
      fitRequestSeq: s.fitRequestSeq + 1
    }));
    schedulePersistDraft(get);
    get().showToast(`已打开「${item.title}」`);
  },

  deleteSavedDiagram: async (id) => {
    await removeDiagram(id);
    const diagrams = await listDiagrams();
    set({ diagrams });
  },

  clearSavedDiagrams: async () => {
    await clearAllDiagrams();
    set({ diagrams: [] });
    get().showToast('已清空历史图表列表');
  },

  loadExternalDiagram: (title, code) => {
    const id = `prog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      currentId: id,
      title: title || 'Imported Diagram',
      code,
      ...resetCodeHistory(),
      selectedItem: null,
      selectedItems: [],
      fitRequestSeq: s.fitRequestSeq + 1
    }));
    schedulePersistDraft(get);
    get().showToast(`已打开本地文件「${title}」`);
  }
}));

export function selectIsDirty(s: EditorStore): boolean {
  const saved = s.diagrams.find((d) => d.id === s.currentId);
  const cleanTitle = (s.title || '').trim() || 'Untitled Diagram';
  return !saved || saved.code !== s.code || saved.title !== cleanTitle;
}
