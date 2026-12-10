import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Upload } from 'lucide-react';
import { exportRouteToJson, parseImportedRouteJson } from '../utils/jsonRouteIO';

export default function JsonBackupButtons({ stops = [], settings = {}, onImportRoute }) {
  const fileInputRef = useRef(null);
  const timerRef = useRef(null);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text: string }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setFeedback(null);
    }, 3200);
  };

  const handleExport = () => {
    if (!stops || stops.length === 0) {
      showFeedback('error', 'Add stops before exporting.');
      return;
    }
    try {
      exportRouteToJson(stops, settings);
      showFeedback('success', `Exported ${stops.length} stops`);
    } catch (err) {
      showFeedback('error', err.message || 'Export failed.');
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseImportedRouteJson(text);
      if (!result.valid) {
        showFeedback('error', result.error || 'Invalid backup file.');
        return;
      }
      onImportRoute({ stops: result.stops, settings: result.settings });
      showFeedback('success', `Restored ${result.stops.length} stops`);
    } catch {
      showFeedback('error', 'Could not read selected file.');
    }
  };

  return (
    <div className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleExport}
        disabled={stops.length === 0}
        title="Export stops & settings to JSON backup"
        className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:pointer-events-none px-2 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-sky-400" />
        Export JSON
      </button>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        title="Import stops & settings from JSON backup"
        className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900 hover:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5 text-emerald-400" />
        Import JSON
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Import route JSON file"
      />

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`absolute right-0 top-full mt-1.5 z-40 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow-lg ${
            feedback.type === 'error'
              ? 'border-rose-500/50 bg-slate-900 text-rose-300'
              : 'border-emerald-500/50 bg-slate-900 text-emerald-300'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          {feedback.text}
        </div>
      )}
    </div>
  );
}
