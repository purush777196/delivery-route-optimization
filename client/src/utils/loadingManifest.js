import { TAG_CATALOG } from './tagCatalog';

export function buildLoadingManifest(driverRoutes, drivers, getVehicleProfile) {
  return (driverRoutes || []).map((driverRoute) => {
    const driver = drivers?.find((d) => d.driverIndex === driverRoute.driverIndex);
    const driverName = driver?.name || `Driver ${driverRoute.driverIndex + 1}`;
    const vehicleProfileId = driver?.vehicleProfileId || 'van';
    const vehicleProfile = getVehicleProfile(vehicleProfileId);
    const vehicleName = vehicleProfile?.name || vehicleProfileId;

    const deliveryStops = (driverRoute.stops || []).filter((s) => !s.isDepot);
    const reversedStops = [...deliveryStops].reverse();

    const loadingSequence = reversedStops.map((stop, loadIdx) => {
      const deliverySeq = deliveryStops.findIndex((s) => s.id === stop.id) + 1;
      const totalStops = deliveryStops.length;
      const positionFromFront = loadIdx;
      let zoneHint = 'Middle';
      if (positionFromFront === 0) zoneHint = 'Door / Front';
      else if (positionFromFront === totalStops - 1) zoneHint = 'Back / Deep';

      const tags = stop.tags || [];
      const isPriority = tags.some((t) => ['fragile', 'cold_chain'].includes(t));
      const isHeavy = tags.includes('heavy') || (stop.weightKg || 0) >= 20;

      return {
        loadSeq: loadIdx + 1,
        deliverySeq,
        stopLabel: stop.label,
        address: stop.address || '',
        weightKg: stop.weightKg || 0,
        tags,
        isPriority,
        isHeavy,
        zoneHint,
        timeWindow: stop.timeWindow || 'Anytime',
        loaded: false,
      };
    });

    const totalPackages = deliveryStops.length;
    const totalWeightKg = deliveryStops.reduce((sum, s) => sum + (s.weightKg || 0), 0);
    const heavyItemsCount = loadingSequence.filter((item) => item.isHeavy).length;
    const fragileItemsCount = loadingSequence.filter((item) => item.tags.includes('fragile')).length;
    const coldChainItemsCount = loadingSequence.filter((item) => item.tags.includes('cold_chain')).length;

    return {
      driverIndex: driverRoute.driverIndex,
      driverName,
      vehicleName,
      loadingSequence,
      totalPackages,
      totalWeightKg,
      heavyItemsCount,
      fragileItemsCount,
      coldChainItemsCount,
    };
  });
}

export function generateManifestText(manifest) {
  const lines = [];
  lines.push('========================================');
  lines.push(`LOADING MANIFEST - ${manifest.driverName} (${manifest.vehicleName})`);
  lines.push(`Date: ${new Date().toLocaleDateString()}`);
  lines.push('========================================');
  lines.push('');
  lines.push(`Total Packages: ${manifest.totalPackages}`);
  lines.push(`Total Weight: ${manifest.totalWeightKg} kg`);
  lines.push(`Heavy Items (>=20kg or tagged): ${manifest.heavyItemsCount}`);
  lines.push(`Fragile Items: ${manifest.fragileItemsCount}`);
  lines.push(`Cold Chain Items: ${manifest.coldChainItemsCount}`);
  lines.push('');
  lines.push('LOADING ORDER (LIFO - Last In, First Out):');
  lines.push('Load # | Delivery # | Zone           | Weight | Tags                    | Stop');
  lines.push('-------|------------|----------------|--------|-------------------------|------------------------');
  
  manifest.loadingSequence.forEach((item) => {
    const tagsStr = item.tags.length > 0 ? `[${item.tags.map(t => TAG_CATALOG.find(c => c.id === t)?.label || t).join(', ')}]` : '—';
    const loadedMark = item.loaded ? ' ✓' : '';
    lines.push(
      `${String(item.loadSeq).padStart(4)} | ${String(item.deliverySeq).padStart(8)} | ${item.zoneHint.padEnd(14)} | ${String(item.weightKg).padStart(4)} kg | ${tagsStr.padEnd(23)} | ${item.stopLabel}${loadedMark}`
    );
  });

  lines.push('');
  lines.push('INSTRUCTIONS:');
  lines.push('- Load items in order: Load #1 first (Back/Deep), Load #N last (Door/Front)');
  lines.push('- Fragile items: Place on top, secure separately');
  lines.push('- Cold Chain items: Load last, transfer to refrigerated unit immediately');
  lines.push('- Heavy Lift items (>=20kg): Use mechanical aid or two-person lift');
  lines.push('');
  lines.push('========================================');
  lines.push('End of Manifest');
  lines.push('========================================');

  return lines.join('\n');
}