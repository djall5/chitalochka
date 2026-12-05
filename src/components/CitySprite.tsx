import { CityItemId } from '../city/cityModel';

// Regular transparent atlases. The inner square viewport clips neighbouring tiles
// even when a catalogue card or a plot has a different aspect ratio.
const buildingTiles: Partial<Record<CityItemId, [number, number]>> = {
  cottage: [0, 0], townhouse: [1, 0], library: [2, 0], school: [3, 0],
  bakery: [0, 1], police: [1, 1], fire: [2, 1], playground: [3, 1],
};
const decorTiles: Partial<Record<CityItemId, [number, number]>> = {
  tree: [0, 0], birch: [1, 0], fir: [2, 0], bush: [3, 0],
  lilac: [0, 1], berryBush: [1, 1], flowers: [2, 1], flowerBox: [3, 1],
  roseGarden: [0, 2], bench: [1, 2], lamp: [2, 2], fountain: [3, 2],
};
export function CitySprite({ itemId, mirrored = false }: { itemId: CityItemId; mirrored?: boolean }) {
  const vehicles: Partial<Record<CityItemId, [number,number]>> = { car:[0,0],taxi:[1,0],bus:[0,1],truck:[1,1] };
  const vehicle = vehicles[itemId];
  const building = buildingTiles[itemId];
  const tile = vehicle || building || decorTiles[itemId];
  if (!tile) return null;
  return <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMax meet" style={{ transform: mirrored ? 'scaleX(-1)' : undefined }} aria-hidden="true">
    <svg x="0" y="0" width="100" height="100" viewBox={`${tile[0] * 100} ${tile[1] * 100} 100 100`} style={{ overflow: 'hidden' }}>
      <image href={`${import.meta.env.BASE_URL}city/${vehicle ? 'vehicles.png' : building ? 'buildings-v2.png' : 'decor-v2.png'}`}
        x="0" y="0" width={vehicle ? 200 : 400} height={vehicle || building ? 200 : 300} preserveAspectRatio="none"/>
    </svg>
  </svg>;
}
