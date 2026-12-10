import { useMemo } from 'react';
import { Bike, Truck, Zap } from 'lucide-react';

const ICON_MAP = {
  Bike,
  Truck,
  Zap,
};

export default function VehicleProfileSelector({
  profiles,
  activeProfileId,
  onSelectProfile,
}) {
  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[1],
    [profiles, activeProfileId]
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {profiles.map((profile) => {
          const Icon = ICON_MAP[profile.icon] || Truck;
          const isActive = profile.id === activeProfileId;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => onSelectProfile(profile)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 shadow-lg shadow-emerald-500/10'
                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-slate-100'
              } border`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[120px]">{profile.name}</span>
              <span className="shrink-0 rounded-full bg-slate-800/50 px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
                {profile.maxCapacityKg} kg
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-3 text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          Cost: ~{activeProfile.costPerKm}/km
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          CO₂: ~{activeProfile.co2GramsPerKm}g/km
        </span>
      </div>
    </div>
  );
}