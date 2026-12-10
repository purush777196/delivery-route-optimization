import { useEffect, useRef, useState } from 'react';
import { Plus, RotateCcw, Trash2, X, User, Phone, Truck, Clock, Settings } from 'lucide-react';
import { VEHICLE_PROFILES } from '../utils/vehicleProfiles';

export default function DriverRosterModal({
  drivers,
  onUpdateDriver,
  onAddDriver,
  onRemoveDriver,
  onResetRoster,
  isOpen,
  onClose,
}) {
  const modalRef = useRef(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleEditClick = (driver) => {
    setEditingId(driver.id);
    setEditForm({
      name: driver.name,
      phone: driver.phone,
      vehicleProfileId: driver.vehicleProfileId,
      shiftStart: driver.shiftStart,
      shiftEnd: driver.shiftEnd,
    });
  };

  const handleSave = (driver) => {
    onUpdateDriver(driver.id, editForm);
    setEditingId(null);
    setEditForm({});
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleInputChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const renderDriverRow = (driver, index) => {
    const isEditing = editingId === driver.id;
    const vehicle = VEHICLE_PROFILES.find((p) => p.id === driver.vehicleProfileId) || VEHICLE_PROFILES[1];

    if (isEditing) {
      return (
        <div key={driver.id} className="space-y-2 p-3 rounded-lg bg-slate-900/50 border border-slate-700 animate-slide-down">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-slate-400">Name</span>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                placeholder="Driver name"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400">Phone</span>
              <input
                type="tel"
                value={editForm.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                placeholder="+1 555-0000"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-slate-400">Vehicle Profile</span>
              <select
                value={editForm.vehicleProfileId}
                onChange={(e) => handleInputChange('vehicleProfileId', e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none cursor-pointer"
              >
                {VEHICLE_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.maxCapacityKg} kg)
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400">Shift</span>
              <div className="flex items-center gap-1">
                <input
                  type="time"
                  value={editForm.shiftStart}
                  onChange={(e) => handleInputChange('shiftStart', e.target.value)}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none w-20"
                />
                <span className="text-slate-500">–</span>
                <input
                  type="time"
                  value={editForm.shiftEnd}
                  onChange={(e) => handleInputChange('shiftEnd', e.target.value)}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none w-20"
                />
              </div>
            </label>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave(driver)}
              className="rounded-md bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      );
    }

    return (
      <div key={driver.id} className="p-3 rounded-lg border border-slate-800 bg-slate-950/50 flex items-center gap-3">
        <div className="shrink-0 w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center">
          <User className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="flex-1 min-w-0 grid grid-cols-2 gap-1 text-xs">
          <div>
            <span className="text-slate-500">Name</span>
            <p className="font-medium text-slate-100 truncate">{driver.name || `Driver ${index + 1}`}</p>
          </div>
          <div>
            <span className="text-slate-500">Phone</span>
            <p className="font-medium text-slate-100 truncate">{driver.phone || '—'}</p>
          </div>
          <div>
            <span className="text-slate-500">Vehicle</span>
            <p className="font-medium text-slate-100 truncate flex items-center gap-1">
              <Truck className="w-3 h-3 text-sky-400" />
              {vehicle.name} ({vehicle.maxCapacityKg} kg)
            </p>
          </div>
          <div>
            <span className="text-slate-500">Shift</span>
            <p className="font-medium text-slate-100 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" />
              {driver.shiftStart} – {driver.shiftEnd}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleEditClick(driver)}
            className="p-1.5 rounded text-slate-400 hover:text-sky-400 hover:bg-sky-500/15 transition-colors cursor-pointer"
            aria-label={`Edit ${driver.name}`}
          >
            <Settings className="w-4 h-4" />
          </button>
          {drivers.length > 1 && (
            <button
              type="button"
              onClick={() => onRemoveDriver(driver.id)}
              className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
              aria-label={`Remove ${driver.name}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="driver-roster-title">
      <div ref={modalRef} className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur-sm rounded-t-2xl">
          <h2 id="driver-roster-title" className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <User className="w-5 h-5 text-emerald-400" />
            Driver Roster
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close driver roster"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">{drivers.length} driver{drivers.length !== 1 ? 's' : ''} in roster</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetRoster}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={onAddDriver}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Driver
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-[55vh] overflow-y-auto">
            {drivers.map(renderDriverRow)}
          </div>
        </div>
      </div>
    </div>
  );
}