import { useEffect, useRef, useState } from 'react';
import { X, Tag, Plus } from 'lucide-react';
import { STOP_TAGS, STOP_TAG_IDS, getTagMeta, toggleStopTag } from '../utils/stopTags';

export function StopTagBadges({ tags = [], className = '' }) {
  if (!tags.length) return null;

  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`} role="list" aria-label="Stop handling tags">
      {tags.map((tagId) => {
        const meta = getTagMeta(tagId);
        return (
          <span
            key={tagId}
            className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${meta.colorClass}`}
            title={meta.label}
            role="listitem"
          >
            <span aria-hidden="true">{meta.emoji}</span>
            <span className="hidden sm:inline">{meta.label}</span>
          </span>
        );
      })}
    </div>
  );
}

export default function StopTagSelector({ tags = [], onChange, stopId, disabled = false }) {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target) && buttonRef.current && !buttonRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = (tagId) => {
    const nextTags = toggleStopTag(tags, tagId);
    onChange?.(stopId, { tags: nextTags });
  };

  const activeTags = tags.filter((t) => STOP_TAGS[t]);

  return (
    <div className="relative">
      <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Stop handling tags">
        {activeTags.map((tagId) => {
          const meta = getTagMeta(tagId);
          return (
            <span
              key={tagId}
              className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${meta.colorClass}`}
              title={meta.label}
            >
              <span aria-hidden="true">{meta.emoji}</span>
              <span className="hidden sm:inline">{meta.label}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggle(tagId);
                  }}
                  className="ml-0.5 rounded-full p-0 text-[10px] hover:bg-white/10 transition-colors"
                  aria-label={`Remove ${meta.label}`}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </span>
          );
        })}
        {!disabled && (
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 hover:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300 transition-colors cursor-pointer"
            aria-expanded={open}
            aria-haspopup="true"
            aria-label="Add or remove handling tags"
          >
            <Plus className="w-3 h-3" />
            <span className="hidden sm:inline">Tag</span>
          </button>
        )}
      </div>

      {open && !disabled && (
        <div
          ref={popoverRef}
          className="absolute z-20 mt-1.5 left-0 w-40 rounded-xl border border-slate-700 bg-slate-900 shadow-xl divide-y divide-slate-800 p-1"
          role="menu"
        >
          {STOP_TAG_IDS.map((tagId) => {
            const meta = getTagMeta(tagId);
            const isActive = activeTags.includes(tagId);
            return (
              <button
                key={tagId}
                type="button"
                onClick={() => handleToggle(tagId)}
                className={`w-full text-left flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? `${meta.colorClass} ${meta.hoverClass}`
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
                role="menuitem"
                aria-checked={isActive}
              >
                <span aria-hidden="true" className="text-base">{meta.emoji}</span>
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}