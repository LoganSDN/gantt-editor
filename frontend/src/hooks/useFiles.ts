import { useState, useCallback } from 'react';
import { FileInfo, GanttProject, Toast } from '../types/gantt';
import { v4 as uuidv4 } from 'uuid';

const BASE = '/api/projects';

export function useFiles(addToast: (msg: string, type: Toast['type']) => void) {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const listFiles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(BASE);
      if (!res.ok) throw new Error('Failed to list files');
      const data = await res.json();
      setFiles(data);
      return data as FileInfo[];
    } catch {
      addToast('Impossible de charger la liste des projets', 'error');
      return [];
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const loadFile = useCallback(async (filename: string): Promise<GanttProject | null> => {
    try {
      const res = await fetch(`${BASE}/${encodeURIComponent(filename)}`);
      if (!res.ok) throw new Error('File not found');
      return await res.json() as GanttProject;
    } catch {
      addToast(`Impossible d'ouvrir "${filename}"`, 'error');
      return null;
    }
  }, [addToast]);

  const saveFile = useCallback(async (filename: string, data: GanttProject): Promise<boolean> => {
    try {
      const res = await fetch(`${BASE}/${encodeURIComponent(filename)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Save failed');
      addToast(`Sauvegardé "${filename}"`, 'success');
      return true;
    } catch {
      addToast(`Impossible de sauvegarder "${filename}"`, 'error');
      return false;
    }
  }, [addToast]);

  const deleteFile = useCallback(async (filename: string): Promise<boolean> => {
    try {
      const res = await fetch(`${BASE}/${encodeURIComponent(filename)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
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
