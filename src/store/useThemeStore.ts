import { create } from 'zustand';

const STORAGE_KEY = 'toolbox_theme';

function getInitialDark(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

interface ThemeStore {
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  toggleDarkMode: () => void;
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  darkMode: getInitialDark(),
  setDarkMode: (dark) => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    set({ darkMode: dark });
  },
  toggleDarkMode: () => {
    get().setDarkMode(!get().darkMode);
  }
}));
