export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  versions: {
    electron: string;
    chrome: string;
    node: string;
  };
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
