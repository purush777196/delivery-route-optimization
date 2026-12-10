import { useState, useRef, useEffect } from 'react';
import { Check, X, ClipboardCheck, AlertTriangle, Loader2 } from 'lucide-react';

const ITEM_CONFIG = {
  tires: { label: 'Tires & Pressure', icon: '🛞', desc: 'Pressure, tread, damage' },
  brakes: { label: 'Brakes & Lights', icon: '💡', desc: 'Service/parking brake, all lights' },
  fuel_battery: { label: 'Fuel / Battery Level', icon: '⛽', desc: 'Adequate for route + reserve' },
  mirrors: { label: 'Mirrors & Windshield', icon: '🔍', desc: 'Clean, adjusted, no cracks' },
  cargo_securing: { label: 'Cargo Straps & Door Locks', icon: '🔒', desc: 'Load secured, doors locked' },
  safety_kit: { label: 'First-Aid & Emergency Kit', icon: '🩹', desc: 'Kit present, fire extinguisher' },
};

export default function PreTripChecklistModal({
  driverId,
  driverName,
  checklist,
  onToggleItem,
  onSetNotes,
  onReset,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const modalRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (modalRef.current && !modalRef.current.contains(e.target) && buttonRef.current && !buttonRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpen = () => {
    setIsOpen(true);
    if (checklist?.notes) {
      setNotes(checklist.notes);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleNoteChange = (newNotes) => {
    setNotes(newNotes);
    onSetNotes(driverId, newNotes);
  };

  const handleResetClick = () => {
    if (window.confirm('Reset today\'s pre-trip checklist?')) {
      onReset(driverId);
      setNotes('');
    }
  };

  if (!checklist) {
    return (
      <button
        ref={buttonRef}
        type="button"
        disabled
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-xs font-semibold text-slate-500 cursor-not-allowed"
      >
        <ClipboardCheck className="w-3.5 h-3.5" />
        Pre-Trip Check
      </button>
    );
  }

  const { items, checkedCount, cleared, total } = checklist;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpen}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
          cleared
            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200'
        }`}
        title={cleared ? 'Cleared for dispatch' : 'Open pre-trip checklist'}
      >
        <ClipboardCheck className="w-3.5 h-3.5" />
        Pre-Trip Check
        {cleared && <Check className="w-3.5 h-3.5 text-emerald-400" />}
        {!cleared && (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-800 text-[10px] font-bold text-slate-300">
            {checkedCount}/{total}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 animate-fade-in"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900/95 p-4 space-y-4 animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-sky-400" />
                Pre-Trip Safety Check
              </h2>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Driver: <span className="font-medium text-slate-200">{driverName}</span> — Complete all items before dispatch
            </p>

            {cleared && (
              <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 flex items-center gap-2 animate-slide-down">
                <ClipboardCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <p className="font-bold text-emerald-300">Cleared for Dispatch</p>
                  <p className="text-[11px] text-emerald-400/90">All {total} inspection items completed</p>
                </div>
              </div>
            )}

            {!cleared && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 flex items-center justify-between animate-slide-down">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <p className="font-bold text-amber-300">Incomplete — {checkedCount} / {total} Checked</p>
                    <p className="text-[11px] text-amber-400/90">Complete all items to clear for dispatch</p>
                  </div>
                </div>
                <div className="w-16 h-16 rounded-full border-4 border-slate-800 flex items-center justify-center relative">
                  <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-800"
                      fill="none"
                      strokeWidth="2.8"
                      stroke="currentColor"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-amber-400"
                      fill="none"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      stroke="currentColor"
                      strokeDasharray={`${(checkedCount / total) * 100}, 100`}
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <span className="absolute text-[11px] font-bold text-amber-300">
                    {Math.round((checkedCount / total) * 100)}%
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {items.map((item) => {
                const config = ITEM_CONFIG[item.id];
                return (
                  <label
                    key={item.id}
                    className={`flex items-center gap-3 rounded-xl p-3 border transition-colors cursor-pointer ${
                      item.checked
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => onToggleItem(driverId, item.id)}
                      className="w-5 h-5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                    />
                    <span className="text-lg" role="img" aria-label={config.label}>
                      {config.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-100 truncate">{config.label}</p>
                      <p className="text-[11px] text-slate-500 truncate">{config.desc}</p>
                    </div>
                    {item.checked && <Check className="w-5 h-5 text-emerald-400" />}
                  </label>
                );
              })}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-2">
              <label className="block text-xs font-medium text-slate-400">Defect / Issue Notes</label>
              <textarea
                value={notes}
                onChange={(e) => handleNoteChange(e.target.value)}
                placeholder="Record any defects or issues found during inspection..."
                rows={3}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={handleResetClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
              >
                <Loader2 className="w-3.5 h-3.5" />
                Reset Today's Check
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold text-xs py-2 px-3 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}