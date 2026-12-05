export const CITY_COLS = 40;
export const CITY_ROWS = 12;
export const ROAD_PRICE = 5;
export const ASPHALT_PRICE = 8;
export const CITY_CATALOG = [
  { id: 'car', name: 'Легковая машина', category: 'transport', price: 50, width: 2, height: 1, color: '#bd6556', badge: '' },
  { id: 'taxi', name: 'Такси', category: 'transport', price: 60, width: 2, height: 1, color: '#d7b54b', badge: '' },
  { id: 'bus', name: 'Автобус', category: 'transport', price: 100, width: 3, height: 1, color: '#76b8b2', badge: '' },
  { id: 'truck', name: 'Грузовичок', category: 'transport', price: 75, width: 3, height: 1, color: '#91b69c', badge: '' },
  { id: 'cottage', name: 'Уютный домик', category: 'homes', price: 60, width: 3, height: 2, color: '#d8794d', badge: '⌂' },
  { id: 'townhouse', name: 'Городской дом', category: 'homes', price: 90, width: 3, height: 2, color: '#8caec5', badge: '⌂' },
  { id: 'library', name: 'Библиотека', category: 'homes', price: 120, width: 4, height: 3, color: '#bd8059', badge: '📖' },
  { id: 'playground', name: 'Игровая площадка', category: 'homes', price: 80, width: 4, height: 3, color: '#e7ad4f', badge: '🛝' },
  { id: 'police', name: 'Полицейский участок', category: 'homes', price: 130, width: 4, height: 3, color: '#668fc0', badge: '★' },
  { id: 'fire', name: 'Пожарная станция', category: 'homes', price: 130, width: 4, height: 3, color: '#c66552', badge: '🔥' },
  { id: 'school', name: 'Школа', category: 'homes', price: 150, width: 5, height: 3, color: '#dda654', badge: '🔔' },
  { id: 'bakery', name: 'Пекарня', category: 'homes', price: 90, width: 3, height: 2, color: '#dc9976', badge: '🥐' },
  { id: 'tree', name: 'Дуб', category: 'decor', price: 20, width: 2, height: 2, color: '#629747', badge: '' },
  { id: 'birch', name: 'Берёза', category: 'decor', price: 25, width: 2, height: 2, color: '#9abb69', badge: '' },
  { id: 'fir', name: 'Ель', category: 'decor', price: 25, width: 2, height: 2, color: '#508e76', badge: '' },
  { id: 'bush', name: 'Зелёный куст', category: 'decor', price: 15, width: 2, height: 1, color: '#73934d', badge: '' },
  { id: 'lilac', name: 'Сирень', category: 'decor', price: 20, width: 2, height: 2, color: '#ac8dbf', badge: '' },
  { id: 'berryBush', name: 'Ягодный куст', category: 'decor', price: 25, width: 2, height: 1, color: '#7e9c55', badge: '' },
  { id: 'flowerBox', name: 'Цветочный ящик', category: 'decor', price: 20, width: 3, height: 1, color: '#d9aa64', badge: '' },
  { id: 'roseGarden', name: 'Розарий', category: 'decor', price: 25, width: 2, height: 2, color: '#d791a6', badge: '' },
  { id: 'flowers', name: 'Круглая клумба', category: 'decor', price: 15, width: 2, height: 1, color: '#e993b1', badge: '' },
  { id: 'bench', name: 'Скамейка', category: 'decor', price: 15, width: 2, height: 1, color: '#a87e52', badge: '' },
  { id: 'lamp', name: 'Фонарь', category: 'decor', price: 20, width: 1, height: 1, color: '#e4bf63', badge: '' },
  { id: 'fountain', name: 'Фонтан', category: 'decor', price: 70, width: 3, height: 3, color: '#7fc3d1', badge: '' },
] as const;
export type CityItemId = typeof CITY_CATALOG[number]['id'];
export type VehicleDirection = 'side' | 'front' | 'back';
export interface CityObject { id: string; itemId: CityItemId; cell: number; paid: number; direction?: VehicleDirection; scale?: number; mirrored?: boolean; x?: number; y?: number }
export interface CityState { roads: number[]; asphalt?: number[]; objects?: CityObject[] }
export const cityItem = (id: string) => CITY_CATALOG.find(item => item.id === id);
export function footprint(itemId: string, cell: number): number[] {
  const item = cityItem(itemId);
  if (!item || !validCell(cell) || cell % CITY_COLS + item.width > CITY_COLS || Math.floor(cell / CITY_COLS) + item.height > CITY_ROWS) return [];
  return Array.from({ length: item.width * item.height }, (_, i) => cell + Math.floor(i / item.width) * CITY_COLS + i % item.width);
}
export function freePositionError(itemId: string, x: number, y: number): string {
  const item = cityItem(itemId);
  return !item || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x + item.width > CITY_COLS || y + item.height > CITY_ROWS ? 'Предмет должен помещаться на поле.' : '';
}
export function placementError(city: CityState, itemId: string, cell: number): string {
  const cells = footprint(itemId, cell);
  if (!cells.length) return 'Постройка должна целиком помещаться на поле.';
  const occupied = new Set([...city.roads, ...(city.objects || []).flatMap(object => footprint(object.itemId, object.cell))]);
  return cells.some(value => occupied.has(value)) ? 'Это место занято дорогой или другой постройкой.' : '';
}
export interface CitySnapshot { city: CityState; available: number }
export type CityAction = { type: 'build' | 'remove'; cells: number[]; surface?: 'pavers' | 'asphalt' } | { type: 'place'; id: string; itemId: CityItemId; scale?: number; mirrored?: boolean; direction?: VehicleDirection; cell: number; x?: number; y?: number } | { type: 'removeObject'; id: string } | { type: 'edit'; id: string; direction?: VehicleDirection; scale: number; mirrored: boolean; x?: number; y?: number };
export function normalizeCity(input: unknown): CityState {
  const roads = (input as Partial<CityState> | null)?.roads;
  const result: CityState = { roads: Array.isArray(roads) ? [...new Set(roads.filter(validCell))].sort((a, b) => a - b) : [] };
  const asphalt = (input as Partial<CityState> | null)?.asphalt;
  if (Array.isArray(asphalt)) result.asphalt = [...new Set(asphalt.filter(cell => validCell(cell) && result.roads.includes(cell)))].sort((a,b) => a-b);
  const objects = (input as Partial<CityState> | null)?.objects;
  if (Array.isArray(objects)) {
    result.objects = [];
    for (const object of objects) {
      if (!object || typeof object.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(object.id) || !cityItem(object.itemId) || !Number.isSafeInteger(object.paid) || object.paid < 0 || result.objects.some(other => other.id === object.id) || (object.x !== undefined || object.y !== undefined ? freePositionError(object.itemId, object.x!, object.y!) : !footprint(object.itemId, object.cell).length)) continue;
      result.objects.push({ id: object.id, itemId: object.itemId, cell: object.cell, paid: object.paid, ...(['side','front','back'].includes(object.direction ?? '') ? {direction: object.direction} : {}), ...(object.x !== undefined ? { x: object.x, y: object.y } : {}), ...(typeof object.scale === 'number' && Number.isFinite(object.scale) && object.scale >= .5 && object.scale <= 1.5 ? { scale: object.scale } : {}), ...(object.mirrored === true ? { mirrored: true } : {}) });
    }
  }
  return result;
}
export function validCell(cell: unknown): cell is number {
  return Number.isInteger(cell) && Number(cell) >= 0 && Number(cell) < CITY_COLS * CITY_ROWS;
}
/** Orthogonal interpolation prevents gaps even on fast pointer movements. */
export function roadLine(from: number, to: number): number[] {
  if (!validCell(from) || !validCell(to)) return [];
  let x = from % CITY_COLS, y = Math.floor(from / CITY_COLS);
  const tx = to % CITY_COLS, ty = Math.floor(to / CITY_COLS), cells = [from];
  while (x !== tx || y !== ty) {
    if (Math.abs(tx - x) >= Math.abs(ty - y) && x !== tx) x += Math.sign(tx - x);
    else y += Math.sign(ty - y);
    cells.push(y * CITY_COLS + x);
  }
  return cells;
}
export function applyCityAction(snapshot: CitySnapshot, action: CityAction): CitySnapshot {
  const objects = snapshot.city.objects || [];
  if (action.type === 'edit') {
    if (action.direction !== undefined && !['side','front','back'].includes(action.direction)) throw new Error('Неизвестный ракурс машины.');
    if (!Number.isFinite(action.scale) || action.scale < .5 || action.scale > 1.5 || typeof action.mirrored !== 'boolean') throw new Error('Выбери размер от 50% до 150%.');
    const target = objects.find(object => object.id === action.id);
    if (target && (action.x !== undefined || action.y !== undefined) && freePositionError(target.itemId, action.x!, action.y!)) throw new Error('Предмет должен помещаться на поле.');
    if (!objects.some(object => object.id === action.id)) throw new Error('Предмет уже убран. Обнови город.');
    return { ...snapshot, city: { ...snapshot.city, objects: objects.map(object => object.id === action.id ? { ...object, scale: action.scale, mirrored: action.mirrored, ...(action.direction !== undefined ? { direction: action.direction } : {}), ...(action.x !== undefined ? { x: action.x, y: action.y, cell: Math.floor(action.y!) * CITY_COLS + Math.floor(action.x) } : {}) } : object) } };
  }
  if (action.type === 'place') {
    if (action.scale !== undefined && (!Number.isFinite(action.scale) || action.scale < .5 || action.scale > 1.5)) throw new Error('Некорректный размер.');
    if (action.mirrored !== undefined && typeof action.mirrored !== 'boolean') throw new Error('Некорректное отражение.');
    if (action.direction !== undefined && !['side','front','back'].includes(action.direction)) throw new Error('Неизвестный ракурс.');
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(action.id)) throw new Error('Некорректная покупка.');
    const previous = objects.find(object => object.id === action.id);
    if (previous) {
      if (previous.itemId !== action.itemId || previous.cell !== action.cell || previous.x !== action.x || previous.y !== action.y) throw new Error('Покупка уже обработана.');
      return snapshot;
    }
    const item = cityItem(action.itemId);
    if (!item) throw new Error('Неизвестный предмет.');
    const error = action.x !== undefined || action.y !== undefined ? freePositionError(action.itemId, action.x!, action.y!) : placementError(snapshot.city, action.itemId, action.cell);
    if (error) throw new Error(error);
    if (snapshot.available < item.price) throw new Error('Не хватает баллов для покупки.');
    return { city: { ...snapshot.city, objects: [...objects, { id: action.id, itemId: item.id, cell: action.cell, paid: item.price, ...(action.scale !== undefined ? { scale: action.scale } : {}), ...(action.mirrored !== undefined ? { mirrored: action.mirrored } : {}), ...(action.direction !== undefined ? { direction: action.direction } : {}), ...(action.x !== undefined ? { x: action.x, y: action.y } : {}) }] }, available: snapshot.available - item.price };
  }
  if (action.type === 'removeObject') {
    const object = objects.find(object => object.id === action.id);
    if (!object) return snapshot;
    return { city: { ...snapshot.city, objects: objects.filter(value => value.id !== action.id) }, available: snapshot.available + object.paid };
  }
  if (!['build', 'remove'].includes(action.type) || !Array.isArray(action.cells) || action.cells.length > CITY_COLS * CITY_ROWS || !action.cells.every(validCell)) throw new Error('Некорректный участок дороги.');
  const roads = new Set(snapshot.city.roads);
  const asphalt = new Set(snapshot.city.asphalt || []);
  let cost = 0;
  for (const cell of new Set(action.cells)) {
    if (action.type === 'build' && !roads.has(cell)) { roads.add(cell); if (action.surface === 'asphalt') { asphalt.add(cell); cost += ASPHALT_PRICE; } else cost += ROAD_PRICE; }
    if (action.type === 'remove' && roads.delete(cell)) cost -= asphalt.delete(cell) ? ASPHALT_PRICE : ROAD_PRICE;
  }
  if (cost > snapshot.available) throw new Error('Не хватает баллов. Заработай их на занятиях или сократи дорогу.');
  return { city: { ...snapshot.city, roads: [...roads].sort((a, b) => a - b), ...(asphalt.size || snapshot.city.asphalt ? { asphalt: [...asphalt].sort((a,b) => a-b) } : {}) }, available: snapshot.available - cost };
}
