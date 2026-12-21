// Geis 2026, Bernolákovo vers la Belgique, hors suppléments.
const bands = [[100000,7062,7724,9630],[150000,8694,9470,11737],[200000,10510,11423,14108]];
const zones = [
  [1000,1999,1],[2000,2499,2],[2500,2899,1],[2900,6599,2],
  [6600,6999,3],[7000,7999,2],[8000,8699,3],[8700,8799,2],
  [8800,8999,3],[9000,9999,1]
];

export function referencePaletteBelgique(postcode, grams, volumeM3) {
  if (!/^\d{4}$/.test(postcode) || !Number.isSafeInteger(grams) || grams <= 0) return null;
  if (volumeM3 !== undefined && (!Number.isFinite(volumeM3) || volumeM3 <= 0)) return null;
  const zone = zones.find(([first,last])=>Number(postcode)>=first && Number(postcode)<=last)?.[2];
  const band = bands.find(([limit])=>grams<=limit && (volumeM3 === undefined || volumeM3<=limit/250000));
  return zone && band ? {cents:band[zone],zone,maximumKg:band[0]/1000} : null;
}
