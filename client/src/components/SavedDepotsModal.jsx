import { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Loader2,
  MapPin,
  Star,
  Trash2,
  Warehouse,
  X,
} from 'lucide-react';

export default function SavedDepotsModal({
  isOpen,
  onClose,
  depots,
  loading,
  currentDepot,
  onSelectDepot,
  onSaveDepot,
  onSetDefaultDepot,
  onDeleteDepot,
}) {
  const [name, setName] = useState('');
  const [markDefault, setMarkDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(currentDepot?.label || '');
      setMarkDefault(depots.length === 0);
      setJustSaved(false);
      setLocalError('');
    }
  }, [isOpen, currentDepot?.label, depots.length]);

  if (!isOpen) return null;

  const handleSaveCurrent = async (e) => {
    e.preventDefault();
    if (!currentDepot) return;

    const trimmedName = name.trim() || currentDepot.label;
    if (!trimmedName) {
      setLocalError('Depot name is required.');
      return;
    }

    setSaving(true);
    setLocalError('');
    try {
      await onSaveDepot({
        name: trimmedName,
        address: currentDepot.address || '',
        lat: currentDepot.lat,
        lng: currentDepot.lng,
        isDefault: markDefault,
      });
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
    } catch (err) {
      setLocalError(err.message || 'Failed to save depot.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Warehouse className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">Saved Depots Manager</h2>
              <p className="text-[11px] text-slate-400">
                Save, set default, or switch your starting depot
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Saved Depots Manager"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {localError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {localError}
            </div>
          )}

          {/* Save Current Depot Form */}
          {currentDepot && (
            <form
              onSubmit={handleSaveCurrent}
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save Active Depot
                </span>
                <span className="text-[11px] text-slate-400">
                  {Number(currentDepot.lat).toFixed(4)}, {Number(currentDepot.lng).toFixed(4)}
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Depot name..."
                  className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer shrink-0"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : justSaved ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  {justSaved ? 'Saved' : 'Save'}
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={markDefault}
                  onChange={(e) => setMarkDefault(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                />
                Set as default depot for new empty routes
              </label>
            </form>
          )}

          {/* Saved Depots List */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Saved Depots ({depots.length})
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                Loading saved depots...
              </div>
            ) : depots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center">
                <Warehouse className="w-7 h-7 text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-300">No saved depots yet</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Save your current depot above or click &ldquo;Save Current Depot&rdquo; on the
                  active depot card.
                </p>
              </div>
            ) : (
              depots.map((depot) => (
                <div
                  key={depot.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    depot.isDefault
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {depot.name}
                        </span>
                        {depot.isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <Star className="w-2.5 h-2.5 fill-emerald-400 text-emerald-400" />
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {depot.address || `${Number(depot.lat).toFixed(4)}, ${Number(depot.lng).toFixed(4)}`}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {Number(depot.lat).toFixed(5)}, {Number(depot.lng).toFixed(5)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDepot(depot);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
                        title="Load this depot at starting position"
                      >
                        <MapPin className="w-3 h-3" />
                        Use
                      </button>

                      {!depot.isDefault && (
                        <button
                          type="button"
                          onClick={() => onSetDefaultDepot(depot.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer"
                          title="Set as default depot"
                          aria-label={`Set ${depot.name} as default`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteDepot(depot.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                        title="Delete saved depot"
                        aria-label={`Delete ${depot.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
