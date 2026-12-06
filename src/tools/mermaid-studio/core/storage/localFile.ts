import { downloadBlob } from '../../../../shared/utils/downloadFile';
interface FilePickerWindow extends Window {
  showOpenFilePicker?: (opts?: unknown) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (opts?: unknown) => Promise<FileSystemFileHandle>;
}

let activeFileHandle: FileSystemFileHandle | null = null;

export function clearActiveFileHandle(): void {
  activeFileHandle = null;
}

export async function openLocalMmdFile(): Promise<{ name: string; content: string } | null> {
  const win = window as FilePickerWindow;
  if (typeof win.showOpenFilePicker === 'function') {
    try {
      const [handle] = await win.showOpenFilePicker({
        types: [
          {
            description: 'Mermaid Diagram',
            accept: { 'text/plain': ['.mmd', '.mermaid', '.txt'] }
          }
        ]
      });
      activeFileHandle = handle;
      const file = await handle.getFile();
      return {
        name: file.name.replace(/\.(mmd|mermaid|txt)$/i, ''),
        content: await file.text()
      };
    } catch {
      return null;
    }
  }

  // Fallback for browsers without File System Access API
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mmd,.mermaid,.txt';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      resolve({
        name: file.name.replace(/\.(mmd|mermaid|txt)$/i, ''),
        content: await file.text()
      });
    };
    input.click();
  });
}

export async function saveLocalMmdFile(content: string, suggestedName: string): Promise<boolean> {
  const win = window as FilePickerWindow;
  const safeName = (suggestedName || 'diagram').replace(/[\\/:*?"<>|]/g, '_').trim() || 'diagram';

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      if (!activeFileHandle) {
        activeFileHandle = await win.showSaveFilePicker({
          suggestedName: `${safeName}.mmd`,
          types: [
            {
              description: 'Mermaid Diagram',
              accept: { 'text/plain': ['.mmd'] }
            }
          ]
        });
      }
      const writable = await activeFileHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return true;
    } catch {
      return false;
    }
  }

  // Fallback download
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `${safeName}.mmd`);
  return true;
}
