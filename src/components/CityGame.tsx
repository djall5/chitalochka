import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Coins, Hammer, House, Flower2, Route, Hand, Eraser, RotateCcw } from 'lucide-react';
import { CITY_COLS, CITY_ROWS, ROAD_PRICE, CityAction, CitySnapshot, applyCityAction, roadLine } from '../city/cityModel';
import { cityRequest } from '../cloud/cityWorkspace';
import './CityGame.css';
import { CitySprite } from './CitySprite';
import { CITY_CATALOG, CityItemId, cityItem, footprint, placementError } from '../city/cityModel';

type Props = { studentId: string; studentName: string; token: string; onClose: () => void; demo?: boolean };
const W = 2000, H = 800, TOP = 240, CELL = 40, LEFT = 200;

export function CityGame({ studentId, studentName, token, onClose, demo = false }: Props) {
  const [world, setWorld] = useState<CitySnapshot | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('Начни свой город с первой дорожки.');
  const [mode, setMode] = useState<'pan' | 'build' | 'remove' | 'place'>('pan');
  const [shop, setShop] = useState<'homes' | 'decor' | null>(null);
  const [itemId, setItemId] = useState<CityItemId>('cottage');
  const [placement, setPlacement] = useState<{ id: string; cell: number } | null>(null);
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
  const reload = async () => {
    if (saving.current) return;
    const version = ++revision.current;
    try {
      const data = demo ? { city: { roads: [] }, available: 1000 } : await cityRequest(studentId, token);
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
    if (demo) return;
    const refresh = () => { if (document.visibilityState === 'visible' && !gesture.current) void reload(); };
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => { window.removeEventListener('focus', refresh); clearInterval(timer); };
  }, [studentId, token, demo]);

  const objects = world?.city.objects || [];
  const item = cityItem(itemId)!;
  const removal = objects.find(object => object.id === removeId);
  const placeError = placement && world ? placementError(world.city, itemId, placement.cell) : '';
  const objectAt = (cell: number) => objects.find(object => footprint(object.itemId, object.cell).includes(cell));
  const existing = new Set(world?.city.roads || []);
  const changed = draft.filter(cell => mode === 'remove' ? existing.has(cell) : !existing.has(cell));
  const price = mode === 'place' ? item.price : removal ? removal.paid : changed.length * ROAD_PRICE;
  const preview = new Set(existing);
  if (mode === 'build') draft.forEach(cell => preview.add(cell));
  const selected = new Set(draft);
  const pointCell = (x: number, y: number) => {
    const rect = scene.current!.getBoundingClientRect();
    const col = Math.floor(((x - rect.left) / rect.width * W - LEFT) / CELL);
    const row = Math.floor(((y - rect.top) / rect.height * H - TOP) / CELL);
    return col >= 0 && col < CITY_COLS && row >= 0 && row < CITY_ROWS ? row * CITY_COLS + col : null;
  };
  const pan = (direction: number) => viewport.current?.scrollBy({ left: direction * viewport.current.clientWidth / 3, behavior: 'smooth' });
  const commit = async () => {
    if (!world || saving.current || mode === 'pan') return;
    if (mode === 'place' ? !placement || !!placeError : !removal && !changed.length) return;
    saving.current = true; ++revision.current; setBusy(true); setError('');
    const action: CityAction = mode === 'place' ? { type: 'place', itemId, ...placement! } : removal ? { type: 'removeObject', id: removal.id } : { type: mode, cells: changed };
    try {
      const result = demo ? applyCityAction(world, action) : await cityRequest(studentId, token, action);
      setWorld(result); setDraft([]); setPlacement(null); setRemoveId(null); setNotice(mode === 'place' ? `${item.name} теперь в твоём городе!` : mode === 'build' ? 'Дорога построена! Продолжим?' : 'Убрано, баллы возвращены.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить. Повтори попытку.'); }
    finally { saving.current = false; setBusy(false); }
  };
  const chooseMode = (next: typeof mode) => { if (busy) return; setDraft([]); setPlacement(null); setRemoveId(null); setShop(null); setMode(next); setError(''); };
  return <section className="city-game" aria-label={`Город ученика ${studentName}`}>
    <div ref={viewport} className="city-viewport" onScroll={e => {
      const el = e.currentTarget; setPosition(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth));
    }}>
      <div ref={scene} className="city-scene" style={{ backgroundImage: `url('${import.meta.env.BASE_URL}city/meadow.png')` }}>
        <svg className="city-ground" preserveAspectRatio="none" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Игровое поле: свободные участки и построенные дороги"
          onPointerDown={e => {
            if (busy || !world || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const cell = pointCell(e.clientX, e.clientY);
            gesture.current = { id: e.pointerId, last: cell, x: e.clientX, scroll: viewport.current!.scrollLeft };
            if (cell !== null && mode === 'place') { setPlacement({ id: crypto.randomUUID(), cell }); return; }
            if (cell !== null && mode === 'remove' && objectAt(cell)) { setRemoveId(objectAt(cell)!.id); setDraft([]); return; }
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
          <defs><pattern id="city-pavers" width="24" height="16" patternUnits="userSpaceOnUse"><rect width="24" height="16" fill="#e5c398"/><path d="M0 0H24M0 8H24M0 16H24M12 0V8M0 8V16M24 8V16" stroke="#bd976b" strokeWidth="1"/></pattern></defs>
          {mode !== 'pan' && <g stroke="#fff" strokeOpacity=".35" fill="none">{Array.from({ length: CITY_COLS + 1 }, (_, x) => <path key={`x${x}`} d={`M${LEFT + x * CELL} ${TOP}v${CITY_ROWS * CELL}`} />)}{Array.from({ length: CITY_ROWS + 1 }, (_, y) => <path key={`y${y}`} d={`M${LEFT} ${TOP + y * CELL}h${CITY_COLS * CELL}`} />)}</g>}
          {[...preview].map(cell => {
            const x = cell % CITY_COLS, y = Math.floor(cell / CITY_COLS), cx = LEFT + (x + .5) * CELL, cy = TOP + (y + .5) * CELL;
            const isDraft = selected.has(cell) && (mode === 'remove' || !existing.has(cell));
            const fill = isDraft ? mode === 'remove' ? '#e68575' : '#f4e4ad' : 'url(#city-pavers)';
            return <g key={cell} opacity={isDraft ? .75 : 1} fill={fill}>
              <rect x={cx - 17} y={cy - 17} width="34" height="34" rx="12"/>
              {x < CITY_COLS - 1 && preview.has(cell + 1) && <rect x={cx} y={cy - 17} width={CELL} height="34"/>}
              {y < CITY_ROWS - 1 && preview.has(cell + CITY_COLS) && <rect x={cx - 17} y={cy} width="34" height={CELL}/>}
            </g>;
          })}
          {[...objects].sort((a,b) => a.cell + cityItem(a.itemId)!.height * CITY_COLS - b.cell - cityItem(b.itemId)!.height * CITY_COLS).map(object => {
            const definition = cityItem(object.itemId)!;
            const x = LEFT + object.cell % CITY_COLS * CELL, y = TOP + Math.floor(object.cell / CITY_COLS) * CELL;
            return <g key={object.id} pointerEvents="none" opacity={removeId === object.id ? .5 : 1}>
              <title>{definition.name}</title>
              <foreignObject x={x} y={y - 20} width={definition.width * CELL} height={definition.height * CELL + 20}><CitySprite itemId={object.itemId}/></foreignObject>
            </g>;
          })}
          {mode === 'place' && placement && <g pointerEvents="none">
            <rect x={LEFT + placement.cell % CITY_COLS * CELL} y={TOP + Math.floor(placement.cell / CITY_COLS) * CELL} width={item.width * CELL} height={item.height * CELL} rx="8" fill={placeError ? '#d85d51' : '#8ed18b'} opacity=".55" stroke={placeError ? '#a43228' : '#347c3b'} strokeWidth="3"/>
            <foreignObject x={LEFT + placement.cell % CITY_COLS * CELL} y={TOP + Math.floor(placement.cell / CITY_COLS) * CELL - 20} width={item.width * CELL} height={item.height * CELL + 20} opacity=".7"><CitySprite itemId={itemId}/></foreignObject>
          </g>}
        </svg>
      </div>
    </div>
    <header className="city-header">
      <button className="city-button city-back" aria-label="Вернуться из города" disabled={busy} onClick={() => (draft.length || placement) ? setConfirmExit(true) : onClose()}><ArrowLeft/></button>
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
      {!shop && mode !== 'pan' && <div className="city-build-panel">
        <span>{mode === 'place' ? `${item.name} · ${item.price} баллов` : mode === 'build' ? `Брусчатка · ${ROAD_PRICE} баллов за участок` : removal ? cityItem(removal.itemId)!.name : 'Выдели дорогу или нажми на постройку'}</span>
        <span>{mode === 'place' ? 'Выбери свободное место на поле' : removal ? `Возврат: ${removal.paid} баллов` : changed.length ? `${changed.length} участков · ${mode === 'remove' ? 'Возврат' : 'Цена'}: ${price}` : 'Проведи по полю пальцем или мышью'}</span>
        <button className="city-button" disabled={busy || (mode === 'place' ? !placement || !!placeError : !changed.length && !removal) || (mode !== 'remove' && price > (world?.available ?? 0))} onClick={() => void commit()}><Hammer size={18}/>{busy ? 'Сохраняем…' : mode === 'place' ? 'Купить и поставить' : mode === 'build' ? 'Построить' : 'Убрать'}</button>
        <button className="city-button" aria-label="Отменить выделение" disabled={busy || (!draft.length && !placement && !removeId)} onClick={() => { setDraft([]); setPlacement(null); setRemoveId(null); }}><RotateCcw size={18}/></button>
        {mode !== 'remove' && price > (world?.available ?? 0) && <strong>Не хватает баллов — сократи дорогу или пройди занятие.</strong>}
      </div>}
      {shop && <section className="city-shop" aria-label={shop === 'homes' ? 'Каталог зданий' : 'Каталог декора'}>
        <div className="city-shop-heading"><strong>{shop === 'homes' ? 'Домики и городские здания' : 'Украшения города'}</strong><button className="city-button" onClick={() => setShop(null)}>Закрыть</button></div>
        <div className="city-shop-items">{CITY_CATALOG.filter(value => value.category === shop).map(value => <button key={value.id} disabled={busy || !world || value.price > world.available} onClick={() => { chooseMode('place'); setItemId(value.id); setNotice(`${value.name}: нажми на свободный участок, затем подтверди покупку.`); }} aria-label={`${value.name}, ${value.price} баллов`}>
          <div className="city-shop-art"><CitySprite itemId={value.id}/></div><strong>{value.name}</strong><span>● {value.price} баллов</span><small>{value.width} × {value.height} участка</small>
        </button>)}</div>
        <p>Баллы спишутся после выбора места и подтверждения покупки.</p>
      </section>}
      <nav className="city-toolbar" aria-label="Строительство города">
        <button aria-pressed={mode === 'pan'} onClick={() => chooseMode('pan')} disabled={busy}><Hand/><span>Обзор</span></button>
        <button aria-pressed={shop === 'homes'} disabled={busy || !world} onClick={() => { chooseMode('pan'); setShop('homes'); }}><House/><span>Домики</span></button>
        <button aria-pressed={mode === 'build'} onClick={() => chooseMode('build')} disabled={busy || !world}><Route/><span>Дороги</span></button>
        <button aria-pressed={shop === 'decor'} disabled={busy || !world} onClick={() => { chooseMode('pan'); setShop('decor'); }}><Flower2/><span>Декор</span></button>
        <button aria-pressed={mode === 'remove'} onClick={() => chooseMode('remove')} disabled={busy || !world}><Eraser/><span>Убрать</span></button>
      </nav>
    </footer>
    {confirmExit && <div className="city-modal" role="dialog" aria-modal="true" aria-label="Выйти без строительства?"><div><h2>Выйти из города?</h2><p>Размещение ещё не подтверждено. Баллы не списаны.</p><button className="city-button" onClick={() => setConfirmExit(false)}>Остаться</button><button className="city-button" onClick={onClose}>Выйти</button></div></div>}
  </section>;
}
