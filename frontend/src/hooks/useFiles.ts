import { useState, useCallback } from 'react';
import { FileInfo, GanttProject, Toast } from '../types/gantt';
import { v4 as uuidv4 } from 'uuid';

const PREFIX = 'gantt:';

function key(filename: string): string {
  return PREFIX + filename;
}

function readAll(): FileInfo[] {
  const results: FileInfo[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(PREFIX)) continue;
    const filename = k.slice(PREFIX.length);
    if (!filename.endsWith('.gantt')) continue;
    const raw = localStorage.getItem(k);
    if (!raw) continue;
    let modified = new Date().toISOString();
    try {
      const parsed = JSON.parse(raw) as GanttProject;
      modified = parsed.updatedAt ?? modified;
    } catch { /* ignore */ }
    results.push({ filename, size: raw.length, modified });
  }
  return results.sort((a, b) => b.modified.localeCompare(a.modified));
}

export function useFiles(addToast: (msg: string, type: Toast['type']) => void) {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const listFiles = useCallback(async (): Promise<FileInfo[]> => {
    setLoading(true);
    try {
      const data = readAll();
      setFiles(data);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFile = useCallback(async (filename: string): Promise<GanttProject | null> => {
    try {
      const raw = localStorage.getItem(key(filename));
      if (!raw) throw new Error('Not found');
      return JSON.parse(raw) as GanttProject;
    } catch {
      addToast(`Impossible d'ouvrir "${filename}"`, 'error');
      return null;
    }
  }, [addToast]);

  const saveFile = useCallback(async (filename: string, data: GanttProject): Promise<boolean> => {
    try {
      localStorage.setItem(key(filename), JSON.stringify(data));
      setFiles(readAll());
      return true;
    } catch (e) {
      // localStorage can throw if storage quota is exceeded
      addToast(`Impossible de sauvegarder "${filename}" (stockage plein ?)`, 'error');
      return false;
    }
  }, [addToast]);

  const deleteFile = useCallback(async (filename: string): Promise<boolean> => {
    try {
      localStorage.removeItem(key(filename));
      setFiles(f => f.filter(x => x.filename !== filename));
      addToast(`Supprimé "${filename}"`, 'success');
      return true;
    } catch {
      addToast(`Impossible de supprimer "${filename}"`, 'error');
      return false;
    }
  }, [addToast]);

  return { files, loading, listFiles, loadFile, saveFile, deleteFile };
}

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = uuidv4();
    setToasts(tk => [...tk, { id, message, type }]);
    setTimeout(() => {
      setToasts(tk => tk.filter(x => x.id !== id));
    }, 3500);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(tk => tk.filter(x => x.id !== id));
  }, []);

  return { toasts, addToast, removeToast };
}
