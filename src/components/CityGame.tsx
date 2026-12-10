import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Coins, Hammer, House, Flower2, Route, Hand, Eraser, RotateCcw, Pencil, FlipHorizontal2, ShoppingBag, X } from 'lucide-react';
import { CITY_COLS, CITY_ROWS, ROAD_PRICE, ASPHALT_PRICE, CityAction, CitySnapshot, applyCityAction, roadLine } from '../city/cityModel';
import { cityRequest } from '../cloud/cityWorkspace';
import './CityGame.css';
import { CitySprite } from './CitySprite';
import { CITY_CATALOG, CityItemId, cityItem, footprint, placementError, freePositionError, VehicleDirection } from '../city/cityModel';

type Props = { studentId: string; studentName: string; token: string; onClose: () => void; demo?: boolean; sharedWorld?: CitySnapshot; requestWorld?: (action?: CityAction) => Promise<CitySnapshot> };
const W = 2000, H = 800, TOP = 240, CELL = 40, LEFT = 200;
const BUILDING_SCALE = 1.2;
function visualBounds(itemId: CityItemId, cell: number, objectScale = 1, freeX?: number, freeY?: number) {
  const item = cityItem(itemId)!;
  const scale = (item.category === 'homes' ? BUILDING_SCALE : 1) * objectScale;
  const width = item.width * CELL, height = item.height * CELL + 20;
  // Grow from the bottom centre so the building remains grounded on its original plot.
  return { x: LEFT + (freeX ?? cell % CITY_COLS) * CELL - width * (scale - 1) / 2,
    y: TOP + (freeY ?? Math.floor(cell / CITY_COLS)) * CELL - 20 - height * (scale - 1),
    width: width * scale, height: height * scale };
}

export function CityGame({ studentId, studentName, token, onClose, demo = false, sharedWorld, requestWorld }: Props) {
  const [world, setWorld] = useState<CitySnapshot | null>(sharedWorld ?? null);
  useEffect(() => {
    const closeShop = (event: KeyboardEvent) => { if (event.key === 'Escape') setShop(null); };
    window.addEventListener('keydown', closeShop);
    return () => window.removeEventListener('keydown', closeShop);
  }, []);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('Начни свой город с первой дорожки.');
  const [mode, setMode] = useState<'pan' | 'build' | 'remove' | 'place' | 'edit'>('pan');
  const [shop, setShop] = useState<'all' | 'homes' | 'decor' | 'roads' | 'transport' | null>(null);
  const [roadSurface, setRoadSurface] = useState<'pavers' | 'asphalt'>('pavers');
  const [itemId, setItemId] = useState<CityItemId>('cottage');
  const [placement, setPlacement] = useState<{ id: string; cell: number; x: number; y: number } | null>(null);
  const [editPosition, setEditPosition] = useState<{x: number; y: number} | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editScale, setEditScale] = useState(1);
  const [editDirection, setEditDirection] = useState<VehicleDirection>('side');
  const [editMirrored, setEditMirrored] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [position, setPosition] = useState(0.5);
  const viewport = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; last: number | null; x: number; scroll: number } | null>(null);
  const saving = useRef(false);
  const revision = useRef(0);
  const requestRef = useRef(requestWorld);
  requestRef.current = requestWorld;
  useEffect(() => { if (sharedWorld) { ++revision.current; setWorld(sharedWorld); } }, [sharedWorld]);
  const request = (action?: CityAction) => requestRef.current ? requestRef.current(action) : cityRequest(studentId, token, action);
  const reload = async () => {
    if (saving.current) return;
    const version = ++revision.current;
    try {
      const data = demo ? { city: { roads: [] }, available: 1000 } : await request();
      if (revision.current === version) { setWorld(data); setError(''); }
    } catch (e) { if (revision.current === version) setError(e instanceof Error ? e.message : 'Не удалось открыть город.'); }
  };
  useEffect(() => { void reload(); return () => { ++revision.current; }; }, [studentId, token, demo]);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first && element.scrollWidth > element.clientWidth) { element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2; first = false; }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (demo || requestWorld) return;
    const refresh = () => { if (document.visibilityState === 'visible' && !gesture.current) void reload(); };
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => { window.removeEventListener('focus', refresh); clearInterval(timer); };
  }, [studentId, token, demo]);

  const objects = world?.city.objects || [];
  const editing = objects.find(object => object.id === editId);
  const item = cityItem(itemId)!;
  const activeItem = editing ? cityItem(editing.itemId)! : item;
  const removal = objects.find(object => object.id === removeId);
  const placeError = placement && world ? freePositionError(itemId, placement.x, placement.y) : '';
  const objectAt = (cell: number) => objects.find(object => footprint(object.itemId, object.cell).includes(cell));
  const existing = new Set(world?.city.roads || []);
  const changed = draft.filter(cell => mode === 'remove' ? existing.has(cell) : !existing.has(cell));
  const price = mode === 'place' ? item.price : removal ? removal.paid : mode === 'remove' ? changed.reduce((sum,cell) => sum + (world?.city.asphalt?.includes(cell) ? ASPHALT_PRICE : ROAD_PRICE),0) : changed.length * (roadSurface === 'asphalt' ? ASPHALT_PRICE : ROAD_PRICE);
  const preview = new Set(existing);
  if (mode === 'build') draft.forEach(cell => preview.add(cell));
  const asphalt = new Set(world?.city.asphalt || []);
  if (mode === 'build' && roadSurface === 'asphalt') draft.filter(cell => !existing.has(cell)).forEach(cell => asphalt.add(cell));
  const makeRoadPath = (cells: Set<number>) => [...cells].map(cell => {
    const col = cell % CITY_COLS, row = Math.floor(cell / CITY_COLS);
    const x = LEFT + (col + .5) * CELL, y = TOP + (row + .5) * CELL;
    return `M${x} ${y}h.01` + (col < CITY_COLS - 1 && cells.has(cell + 1) ? `M${x} ${y}h${CELL}` : '')
      + (row < CITY_ROWS - 1 && cells.has(cell + CITY_COLS) ? `M${x} ${y}v${CELL}` : '');
  }).join(' ');
  const roadPath = makeRoadPath(new Set([...preview].filter(cell => !asphalt.has(cell))));
  const asphaltPath = makeRoadPath(new Set([...preview].filter(cell => asphalt.has(cell))));
  const pointCell = (x: number, y: number) => {
    const rect = scene.current!.getBoundingClientRect();
    const col = Math.floor(((x - rect.left) / rect.width * W - LEFT) / CELL);
    const row = Math.floor(((y - rect.top) / rect.height * H - TOP) / CELL);
    return col >= 0 && col < CITY_COLS && row >= 0 && row < CITY_ROWS ? row * CITY_COLS + col : null;
  };
  const freePoint = (clientX: number, clientY: number) => {
    const rect = scene.current!.getBoundingClientRect();
    return { x: ((clientX - rect.left) / rect.width * W - LEFT) / CELL, y: ((clientY - rect.top) / rect.height * H - TOP) / CELL };
  };
  const hitObject = (clientX: number, clientY: number) => {
    const point = freePoint(clientX, clientY), px = LEFT + point.x * CELL, py = TOP + point.y * CELL;
    return [...objects].sort((a,b) => (b.y ?? Math.floor(b.cell / CITY_COLS)) + cityItem(b.itemId)!.height - (a.y ?? Math.floor(a.cell / CITY_COLS)) - cityItem(a.itemId)!.height).find(object => {
      const rect = visualBounds(object.itemId, object.cell, object.scale ?? 1, object.x, object.y);
      return px >= rect.x && px <= rect.x + rect.width && py >= rect.y && py <= rect.y + rect.height;
    });
  };
  const centredPoint = (clientX: number, clientY: number, id: CityItemId) => {
    const point = freePoint(clientX, clientY), definition = cityItem(id)!;
    const fullScale = editScale * (definition.category === 'homes' ? BUILDING_SCALE : 1);
    const height = definition.height + 20 / CELL;
    return { x: point.x - definition.width / 2, y: point.y + 20 / CELL - height + height * fullScale / 2 };
  };
  const resize = (next: number) => {
    const delta = (next - editScale) * (activeItem.category === 'homes' ? BUILDING_SCALE : 1) * (activeItem.height + 20 / CELL) / 2;
    if (mode === 'place') setPlacement(value => value ? { ...value, y: value.y + delta } : value);
    else setEditPosition(value => value ? { ...value, y: value.y + delta } : value);
    setEditScale(next);
  };
  const pan = (direction: number) => viewport.current?.scrollBy({ left: direction * viewport.current.clientWidth / 3, behavior: 'smooth' });
  const saveAppearance = async () => {
    if (!world || !editing || saving.current) return;
    saving.current = true; ++revision.current; setBusy(true); setError('');
    try {
      const action: CityAction = { type: 'edit', id: editing.id, scale: editScale, mirrored: editMirrored, direction: editDirection, ...(editPosition || {}) };
      setWorld(demo ? applyCityAction(world, action) : await request(action));
      setEditId(null); setNotice('Настройки предмета сохранены.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить предмет.'); }
    finally { saving.current = false; setBusy(false); }
  };
  const commit = async () => {
    if (!world || saving.current || (mode === 'pan' || mode === 'edit')) return;
    if (mode === 'place' ? !placement || !!placeError : !removal && !changed.length) return;
    saving.current = true; ++revision.current; setBusy(true); setError('');
    const action: CityAction = mode === 'place' ? { type: 'place', itemId, ...placement!, scale: editScale, mirrored: editMirrored, direction: editDirection } : removal ? { type: 'removeObject', id: removal.id } : { type: mode, cells: changed, surface: roadSurface };
    try {
      const result = demo ? applyCityAction(world, action) : await request(action);
      setWorld(result); setDraft([]); setPlacement(null); setRemoveId(null); setNotice(mode === 'place' ? `${item.name} теперь в твоём городе!` : mode === 'build' ? 'Дорога построена! Продолжим?' : 'Убрано, баллы возвращены.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить. Повтори попытку.'); }
    finally { saving.current = false; setBusy(false); }
  };
  const chooseMode = (next: typeof mode) => { if (busy) return; setDraft([]); setPlacement(null); setRemoveId(null); setEditId(null); setEditPosition(null);  setShop(null); setMode(next); setEditScale(1); setEditMirrored(false); setEditDirection('side'); setError(''); };
  return <section className="city-game" aria-label={`Город ученика ${studentName}`}>
    <div ref={viewport} className="city-viewport" onScroll={e => {
      const el = e.currentTarget; setPosition(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth));
    }}>
      <div ref={scene} className="city-scene" style={{ backgroundImage: `url('${import.meta.env.BASE_URL}city/meadow.png')` }}>
        <svg className="city-ground" preserveAspectRatio="none" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Игровое поле: свободные участки и построенные дороги"
          onPointerDown={e => {
            if (busy || !world || e.button !== 0) return;
            if (mode === 'edit') {
              const object = hitObject(e.clientX, e.clientY);
              if (editing) { const point = centredPoint(e.clientX, e.clientY, editing.itemId); if (!freePositionError(editing.itemId, point.x, point.y)) { setEditPosition(point);  } else setError('Выбери место внутри поля.'); return; }
              if (object) { setEditId(object.id); setEditPosition({ x: object.x ?? object.cell % CITY_COLS, y: object.y ?? Math.floor(object.cell / CITY_COLS) }); setEditScale(object.scale ?? 1); setEditMirrored(object.mirrored ?? false); setEditDirection(object.direction ?? 'side'); }
              else setNotice('Нажми на основание предмета, который хочешь изменить.');
              return;
            }
            e.currentTarget.setPointerCapture(e.pointerId);
            const cell = pointCell(e.clientX, e.clientY);
            gesture.current = { id: e.pointerId, last: cell, x: e.clientX, scroll: viewport.current!.scrollLeft };
            if (mode === 'place') { const point = centredPoint(e.clientX, e.clientY, itemId); setPlacement({ id: placement?.id ?? crypto.randomUUID(), cell: Math.max(0, Math.min(479, Math.floor(point.y) * CITY_COLS + Math.floor(point.x))), ...point }); return; }
            if (mode === 'remove' && hitObject(e.clientX, e.clientY)) { setRemoveId(hitObject(e.clientX, e.clientY)!.id); setDraft([]); return; }
            if ((mode === 'build' || mode === 'remove') && cell !== null) { setRemoveId(null); setDraft(old => [...new Set([...old, cell])]); }
          }}
          onPointerMove={e => {
            const current = gesture.current;
            if (!current || current.id !== e.pointerId || mode === 'place' || removeId) return;
            if (mode === 'pan') { viewport.current!.scrollLeft = current.scroll + current.x - e.clientX; return; }
            const cell = pointCell(e.clientX, e.clientY);
            if (cell !== null) {
              const cells = current.last === null ? [cell] : roadLine(current.last, cell);
              setDraft(old => [...new Set([...old, ...cells])]);
            }
            current.last = cell;
          }} onPointerUp={() => { gesture.current = null; }} onPointerCancel={() => { gesture.current = null; }} onLostPointerCapture={() => { gesture.current = null; }}>
          <defs>
            <filter id="city-road-bank" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="1.1"/></filter>
            <pattern id="city-pavers" width="64" height="48" patternUnits="userSpaceOnUse" patternTransform="scale(.5)">
              <rect width="64" height="48" fill="#a69a7c"/>
              <g stroke="#8f8870" strokeWidth=".8" strokeLinejoin="round">
                <path d="M2 2 17 1 20 5 18 14 4 15 1 11Z" fill="#d6c7a7"/>
                <path d="M23 2 40 1 43 5 41 14 23 15 21 11Z" fill="#c8bc9d"/>
                <path d="M46 2 60 1 63 5 61 14 46 15 44 10Z" fill="#e1d2b1"/>
                <path d="M1 19 9 18 11 23 9 30 1 31Z" fill="#bdb79d"/>
                <path d="M15 18 31 17 34 22 31 31 15 30 12 25Z" fill="#ded0b1"/>
                <path d="M38 18 53 17 56 22 54 31 38 30 35 26Z" fill="#c5c0a6"/>
                <path d="M59 18 64 18 64 31 59 30 57 25Z" fill="#d6c4a2"/>
                <path d="M2 35 19 34 22 39 19 46 3 47 1 42Z" fill="#cec3a6"/>
                <path d="M26 35 41 34 44 38 42 47 25 46 23 41Z" fill="#e0d0ab"/>
                <path d="M48 35 61 34 63 40 60 46 48 47 45 41Z" fill="#c2b99e"/>
              </g>
              <path d="M5 4 15 3M25 4 37 3M48 4 58 3M17 20 28 19M40 20 51 19M5 37 17 36M28 37 39 36M50 37 59 36" stroke="#f6ead1" strokeWidth="1" opacity=".65" strokeLinecap="round"/>
              <g fill="#8c856d" opacity=".3"><circle cx="9" cy="9" r=".7"/><circle cx="30" cy="8" r=".6"/><circle cx="51" cy="9" r=".8"/><circle cx="23" cy="25" r=".8"/><circle cx="46" cy="25" r=".6"/><circle cx="12" cy="41" r=".9"/><circle cx="33" cy="41" r=".6"/></g>
            </pattern>
          </defs>
          {(mode === 'build' || mode === 'remove') && <g stroke="#fff" strokeOpacity=".35" fill="none">{Array.from({ length: CITY_COLS + 1 }, (_, x) => <path key={`x${x}`} d={`M${LEFT + x * CELL} ${TOP}v${CITY_ROWS * CELL}`} />)}{Array.from({ length: CITY_ROWS + 1 }, (_, y) => <path key={`y${y}`} d={`M${LEFT} ${TOP + y * CELL}h${CITY_COLS * CELL}`} />)}</g>}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
            <path d={roadPath} stroke="#415233" strokeOpacity=".38" strokeWidth="19" filter="url(#city-road-bank)"/>
            <path d={roadPath} stroke="#b5bc82" strokeOpacity=".65" strokeWidth="16" transform="translate(0 1)"/>
            <path d={roadPath} stroke="#686c4c" strokeWidth="15"/>
            <path d={roadPath} stroke="#938c6c" strokeWidth="13"/>
            <path d={roadPath} stroke="url(#city-pavers)" strokeWidth="11"/>
          </g>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
            <path d={asphaltPath} stroke="#465140" strokeOpacity=".35" strokeWidth="36" filter="url(#city-road-bank)"/>
            <path d={asphaltPath} stroke="#b2aa96" strokeWidth="32"/>
            <path d={asphaltPath} stroke="#596264" strokeWidth="28"/>
            <path d={asphaltPath} stroke="#707a7b" strokeWidth="25"/>
            <path d={asphaltPath} stroke="#f4ead2" strokeWidth="1.2" strokeDasharray="7 8"/>
          </g>
          {draft.filter(cell => mode === 'remove' || !existing.has(cell)).map(cell => <rect key={cell}
            x={LEFT + cell % CITY_COLS * CELL + 3} y={TOP + Math.floor(cell / CITY_COLS) * CELL + 3}
            width="34" height="34" rx="12" pointerEvents="none" fill={mode === 'remove' ? '#e68575' : '#f4e4ad'} opacity=".55"/>)}
          {[...objects].sort((a,b) => ((a.y ?? Math.floor(a.cell / CITY_COLS)) + cityItem(a.itemId)!.height) - ((b.y ?? Math.floor(b.cell / CITY_COLS)) + cityItem(b.itemId)!.height)).map(object => {
            const definition = cityItem(object.itemId)!;
            return <g key={object.id} pointerEvents="none" opacity={removeId === object.id ? .5 : 1}>
              <title>{definition.name}</title>
              {editId === object.id && <rect x={LEFT + (editId === object.id ? editPosition?.x ?? object.x ?? object.cell % CITY_COLS : object.x ?? object.cell % CITY_COLS) * CELL} y={TOP + (editId === object.id ? editPosition?.y ?? object.y ?? Math.floor(object.cell / CITY_COLS) : object.y ?? Math.floor(object.cell / CITY_COLS)) * CELL} width={definition.width * CELL} height={definition.height * CELL} rx="8" fill="#fff4b2" fillOpacity=".25" stroke="#b08a33" strokeWidth="2"/>}
              <foreignObject {...visualBounds(object.itemId, object.cell, editId === object.id ? editScale : object.scale ?? 1, editId === object.id ? editPosition?.x : object.x, editId === object.id ? editPosition?.y : object.y)}><CitySprite itemId={object.itemId} mirrored={editId === object.id ? editMirrored : object.mirrored} direction={editId === object.id ? editDirection : object.direction}/></foreignObject>
            </g>;
          })}
          {mode === 'place' && placement && <g pointerEvents="none">
            <rect x={LEFT + placement.x * CELL} y={TOP + placement.y * CELL} width={item.width * CELL} height={item.height * CELL} rx="8" fill={placeError ? '#d85d51' : '#8ed18b'} opacity=".55" stroke={placeError ? '#a43228' : '#347c3b'} strokeWidth="3"/>
            <foreignObject {...visualBounds(itemId, placement.cell, editScale, placement.x, placement.y)} opacity=".7"><CitySprite itemId={itemId} mirrored={editMirrored} direction={editDirection}/></foreignObject>
          </g>}
        </svg>
      </div>
    </div>
    <header className="city-header">
      <button className="city-button city-back" aria-label="Вернуться из города" disabled={busy} onClick={() => (draft.length || placement || editing) ? setConfirmExit(true) : onClose()}><ArrowLeft/></button>
      <div className="city-title"><h1>ГОРОД</h1><span>{demo ? 'Пробная площадка · без сохранения' : studentName}</span></div>
      <div className="city-wallet" title="Общий баланс города и пустыни"><Coins/><strong>{world?.available ?? '…'}</strong><span>баллов</span></div>
    </header>
    <button className="city-button city-pan city-pan-left" aria-label="Передвинуть обзор влево" disabled={position <= .001} onClick={() => pan(-1)}><ChevronLeft/></button>
    <button className="city-button city-pan city-pan-right" aria-label="Передвинуть обзор вправо" disabled={position >= .999} onClick={() => pan(1)}><ChevronRight/></button>
    <footer className="city-controls">
      <div className="city-message" role="status">{error || placeError || (!world ? 'Открываем город…' : notice)}{error && <button onClick={() => void reload()} disabled={busy}>Обновить</button>}</div>
      <input aria-label="Положение обзора города" className="city-scroll" type="range" min="0" max="1000" value={Math.round(position * 1000)} onChange={e => {
        const el = viewport.current!; el.scrollLeft = Number(e.target.value) / 1000 * (el.scrollWidth - el.clientWidth);
      }}/>
      {!shop && (mode === 'build' || mode === 'remove') && <div className="city-build-panel">
        <span>{mode === 'build' ? `${roadSurface === 'asphalt' ? 'Асфальт' : 'Брусчатка'} · ${roadSurface === 'asphalt' ? ASPHALT_PRICE : ROAD_PRICE} баллов за участок` : removal ? cityItem(removal.itemId)!.name : 'Выдели дорогу или предмет для удаления'}</span>
        <span>{removal ? `Возврат: ${removal.paid} баллов` : changed.length ? `${changed.length} участков · ${mode === 'remove' ? 'Возврат' : 'Цена'}: ${price}` : 'Проведи по полю пальцем или мышью'}</span>
        <button className="city-button" disabled={busy || (!changed.length && !removal) || (mode === 'build' && price > (world?.available ?? 0))} onClick={() => void commit()}><Hammer size={18}/>{busy ? 'Сохраняем…' : mode === 'build' ? 'Построить' : 'Убрать'}</button>
        <button className="city-button" aria-label="Отменить выделение" disabled={busy || (!draft.length && !removeId)} onClick={() => { setDraft([]); setRemoveId(null); }}><RotateCcw size={18}/></button>
      </div>}
      {(mode === 'edit' || mode === 'place') && <div className="city-build-panel" aria-label="Изменение предмета">
        {mode === 'edit' && !editing ? <span>Нажми на домик, машину или декор на карте.</span> : <>
          <strong>{activeItem.name}{mode === 'place' ? ` · ${activeItem.price} баллов` : ''}</strong>
          <span>Нажимай на новое место до подтверждения — центр предмета будет там.</span>
          {activeItem.category === 'transport' && <div className="city-view-buttons" role="group" aria-label="Ракурс машины">{([{id:'side',label:'Вправо'},{id:'front',label:'Спереди'},{id:'back',label:'Сзади'}] as const).map(view => <button className="city-button" key={view.id} disabled={busy} aria-pressed={editDirection === view.id && (view.id !== 'side' || !editMirrored)} onClick={() => { setEditDirection(view.id); setEditMirrored(false); }}>{view.label}</button>)}</div>}
          <label>Размер: {Math.round(editScale * 100)}% <input aria-label="Размер предмета" type="range" min="50" max="150" step="10" value={Math.round(editScale * 100)} disabled={busy} onChange={e => resize(Number(e.target.value) / 100)}/></label>
          <button className="city-button" aria-pressed={editMirrored} disabled={busy} onClick={() => setEditMirrored(value => !value)}><FlipHorizontal2 size={18}/>Отразить</button>
          <button className="city-button" disabled={busy || (mode === 'place' && (!placement || !!placeError || activeItem.price > (world?.available ?? 0)))} onClick={() => mode === 'place' ? void commit() : void saveAppearance()}>{busy ? 'Сохраняем…' : mode === 'place' ? 'Купить и поставить' : 'Сохранить'}</button>
          <button className="city-button" disabled={busy} onClick={() => mode === 'place' ? chooseMode('pan') : setEditId(null)}>Отмена</button>
        </>}
      </div>}
      <nav className="city-toolbar city-materials" aria-label="Строительство города">
        <button aria-pressed={mode === 'pan'} onClick={() => chooseMode('pan')} disabled={busy}><Hand/><span>Обзор</span></button>

        <button aria-pressed={mode === 'build'} onClick={() => chooseMode('build')} disabled={busy || !world}><Route/><span>Дороги</span></button>
        <button className="city-store-trigger" disabled={busy || !world} onClick={() => { chooseMode('pan'); setShop('all'); }}><ShoppingBag/><span>Магазин</span></button>
        <button aria-pressed={mode === 'edit'} disabled={busy || !world} onClick={() => chooseMode('edit')}><Pencil/><span>Изменить</span></button>
        <button aria-pressed={mode === 'remove'} onClick={() => chooseMode('remove')} disabled={busy || !world}><Eraser/><span>Убрать</span></button>
      </nav>
    </footer>
      {shop && <div className="city-shop-overlay" onPointerDown={event => event.stopPropagation()}>
        <section className="city-shop" role="dialog" aria-modal="true" aria-label="Магазин города">
          <div className="city-shop-heading"><div><h2>Магазин города</h2><p>Доступно ⭐ {world?.available ?? '…'}</p></div><button className="city-shop-close" aria-label="Закрыть магазин" onClick={() => setShop(null)}><X size={20}/></button></div>
          <p className="city-shop-help">Выбери предмет, затем укажи место на карте и подтверди покупку.</p>
          <div className="city-shop-sections" aria-label="Разделы магазина">
            {([{id:'all',label:'Все'},{id:'homes',label:'Домики'},{id:'decor',label:'Декор'},{id:'roads',label:'Дороги'},{id:'transport',label:'Транспорт'}] as const).map(section => <button key={section.id} aria-pressed={shop === section.id} onClick={() => setShop(section.id)}>{section.label}</button>)}
          </div>
          <div className="city-shop-items">
            {(shop === 'all' || shop === 'roads') && <article><div className="city-shop-art"><Route size={48}/></div><h3>Брусчатка</h3><p>⭐ {ROAD_PRICE} · за участок</p><button className="city-shop-buy" disabled={busy || !world || world.available < ROAD_PRICE} onClick={() => { setRoadSurface('pavers'); chooseMode('build'); }}>Выбрать</button></article>}
            {(shop === 'all' || shop === 'roads') && <article><div className="city-shop-art"><div style={{width:100,height:42,background:'#677173',border:'4px solid #b3ad98',borderRadius:8,borderBottomColor:'#8f958a',position:'relative'}}><div style={{position:'absolute',top:'50%',width:'100%',borderTop:'2px dashed #f6e9c7'}}/></div></div><h3>Автомобильная дорога</h3><p>⭐ {ASPHALT_PRICE} · за участок</p><button className="city-shop-buy" disabled={busy || !world || world.available < ASPHALT_PRICE} onClick={() => { setRoadSurface('asphalt'); chooseMode('build'); }}>Выбрать</button></article>}
            {CITY_CATALOG.filter(value => shop === 'all' || value.category === shop).map(value => <article key={value.id}>
              <div className="city-shop-art"><CitySprite itemId={value.id}/></div><h3>{value.name}</h3><p>⭐ {value.price}</p>
              <button className="city-shop-buy" aria-label={`Купить: ${value.name}, ${value.price} баллов`} disabled={busy || !world || value.price > world.available} onClick={() => { chooseMode('place'); setItemId(value.id); setNotice(`${value.name}: выбери место и подтверди покупку.`); }}>Купить</button>
            </article>)}
          </div>
          <p className="city-shop-note">Город и покупки сохраняются для этого ученика.</p>
        </section>
      </div>}

    {confirmExit && <div className="city-modal" role="dialog" aria-modal="true" aria-label="Выйти без строительства?"><div><h2>Выйти из города?</h2><p>Изменения ещё не сохранены. Баллы не списаны.</p><button className="city-button" onClick={() => setConfirmExit(false)}>Остаться</button><button className="city-button" onClick={onClose}>Выйти</button></div></div>}
  </section>;
}
