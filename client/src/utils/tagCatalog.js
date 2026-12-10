export const TAG_CATALOG = [
  { id: 'fragile', label: 'Fragile', icon: 'Package', color: 'sky' },
  { id: 'heavy', label: 'Heavy Lift', icon: 'Dumbbell', color: 'amber' },
  { id: 'cold_chain', label: 'Cold Chain', icon: 'Snowflake', color: 'blue' },
  { id: 'cod', label: 'Cash on Delivery', icon: 'DollarSign', color: 'emerald' },
  { id: 'signature', label: 'Signature Required', icon: 'PenSquare', color: 'violet' },
];

export function getTagById(id) {
  return TAG_CATALOG.find((t) => t.id === id);
}

export function getTagLabel(id) {
  const tag = getTagById(id);
  return tag ? tag.label : id;
}