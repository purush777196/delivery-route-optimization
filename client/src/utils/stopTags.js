export const STOP_TAGS = {
  fragile: {
    id: 'fragile',
    label: 'Fragile',
    emoji: '📦',
    colorClass: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
    hoverClass: 'hover:bg-amber-500/30',
  },
  cod: {
    id: 'cod',
    label: 'Cash on Delivery',
    emoji: '💰',
    colorClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
    hoverClass: 'hover:bg-emerald-500/30',
  },
  cold_chain: {
    id: 'cold_chain',
    label: 'Cold Chain',
    emoji: '❄️',
    colorClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/35',
    hoverClass: 'hover:bg-cyan-500/30',
  },
  signature: {
    id: 'signature',
    label: 'Signature Req.',
    emoji: '✍️',
    colorClass: 'bg-violet-500/20 text-violet-300 border-violet-500/35',
    hoverClass: 'hover:bg-violet-500/30',
  },
  heavy: {
    id: 'heavy',
    label: 'Heavy Lift',
    emoji: '🏋️',
    colorClass: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
    hoverClass: 'hover:bg-rose-500/30',
  },
};

export const STOP_TAG_IDS = Object.keys(STOP_TAGS);

export function getTagMeta(tagId) {
  return STOP_TAGS[tagId] || { id: tagId, label: tagId, emoji: '🏷️', colorClass: '', hoverClass: '' };
}

export function toggleStopTag(currentTags = [], tagId) {
  const tagSet = new Set(currentTags);
  if (tagSet.has(tagId)) {
    tagSet.delete(tagId);
  } else {
    tagSet.add(tagId);
  }
  return Array.from(tagSet).filter((t) => STOP_TAGS[t]);
}