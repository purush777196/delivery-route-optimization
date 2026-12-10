import { useEffect } from 'react';
import { Undo2, Redo2 } from 'lucide-react';

export default function UndoRedoControls({ canUndo, canRedo, onUndo, onRedo }) {
  useEffect(() => {
    function handleKeyDown(e) {
      const target = e.target;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if (isTyping) return;

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modifier = isMac ? e.metaKey : e.ctrlKey;

      if (!modifier) return;

      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) onUndo();
      } else if ((e.key.toLowerCase() === 'y') || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        e.preventDefault();
        if (canRedo) onRedo();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, onUndo, onRedo]);

  return (
    <div className="flex items-center gap-1" role="group" aria-label="Undo Redo controls">
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo (Ctrl+Z)"
        className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer ${
          canUndo
            ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:border-slate-600'
            : 'border-slate-800 bg-slate-950 text-slate-600 cursor-not-allowed'
        }`}
        aria-label="Undo"
        aria-disabled={!canUndo}
      >
        <Undo2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo (Ctrl+Y)"
        className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer ${
          canRedo
            ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:border-slate-600'
            : 'border-slate-800 bg-slate-950 text-slate-600 cursor-not-allowed'
        }`}
        aria-label="Redo"
        aria-disabled={!canRedo}
      >
        <Redo2 className="w-4 h-4" />
      </button>
    </div>
  );
}