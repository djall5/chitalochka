import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export type BoardPoint = { x: number; y: number };
export type BoardItem =
  | { id: string; kind: 'stroke'; points: BoardPoint[]; color: string; width: number; opacity: number }
  | { id: string; kind: 'text'; x: number; y: number; text: string; color: string; size: number };

type Props = {
  items: BoardItem[];
  onChange: (items: BoardItem[]) => void;
  onClose?: () => void;
  remotePointer?: BoardPoint | null;
  onPointerChange?: (point: BoardPoint | null) => void;
};

type Tool = 'pen' | 'marker' | 'eraser' | 'text' | 'select' | 'pointer';
const palette = ['#172554', '#ef4444', '#16a34a', '#2563eb', '#a855f7', '#f59e0b'];

/** Board coordinates use a fixed viewBox, independent of each participant's screen size. */
export function TeacherWhiteboard({ items, onChange, onClose, remotePointer, onPointerChange }: Props) {
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(palette[0]);
  const [selected, setSelected] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [history, setHistory] = useState<{ before: BoardItem[]; after: BoardItem[] }[]>([]);
  const [drawing, setDrawing] = useState<BoardPoint[] | null>(null);
  const [markerWidth, setMarkerWidth] = useState(52);
  const [dragPreview, setDragPreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [localPointer, setLocalPointer] = useState<BoardPoint | null>(null);
  const pointerSentRef = useRef(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const holdRef = useRef<{ id: string; start: BoardPoint; timer: number } | null>(null);
  const pendingTextRef = useRef<{ position: BoardPoint; id?: string } | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => { if (holdRef.current) window.clearTimeout(holdRef.current.timer); }, []);

  const commit = (next: BoardItem[]) => {
    const before = itemsRef.current;
    setHistory(previous => [...previous.slice(-49), { before, after: next }]);
    itemsRef.current = next;
    onChange(next);
  };
  const point = (event: ReactPointerEvent<SVGSVGElement>): BoardPoint => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1000, (event.clientX - bounds.left) / bounds.width * 1000)), y: Math.max(0, Math.min(600, (event.clientY - bounds.top) / bounds.height * 600)) };
  };
  const dragPosition = (position: BoardPoint, drag: { id: string; dx: number; dy: number }) => {
    const item = itemsRef.current.find(entry => entry.id === drag.id);
    const height = item?.kind === 'text' ? item.size : 0;
    return { x: Math.max(0, Math.min(900, position.x - drag.dx)), y: Math.max(height, Math.min(590, position.y - drag.dy)) };
  };
  const selectedText = items.find((item): item is Extract<BoardItem, { kind: 'text' }> => item.id === selected && item.kind === 'text');
  const updateText = (patch: Partial<Extract<BoardItem, { kind: 'text' }>>) => {
    if (!selectedText) return;
    commit(itemsRef.current.map(item => item.id === selectedText.id && item.kind === 'text' ? { ...item, ...patch } : item));
  };
  const start = (event: ReactPointerEvent<SVGSVGElement>) => {
    const position = point(event);
    const target = event.target as SVGElement;
    const id = target.closest('[data-board-item]')?.getAttribute('data-board-item');
    const item = itemsRef.current.find(entry => entry.id === id);
    if (tool === 'pointer' && item?.kind === 'text') {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const textItem = item;
      const timer = window.setTimeout(() => {
        if (!holdRef.current || holdRef.current.id !== textItem.id) return;
        dragRef.current = { id: textItem.id, dx: position.x - textItem.x, dy: position.y - textItem.y };
        setDragPreview({ id: textItem.id, x: textItem.x, y: textItem.y });
        setSelected(null);
        setLocalPointer(null);
        onPointerChange?.(null);
      }, 450);
      holdRef.current = { id: item.id, start: position, timer };
      return;
    }
    if (tool === 'eraser' && item) { commit(itemsRef.current.filter(entry => entry.id !== item.id)); setSelected(null); return; }
    if (tool === 'select' && item?.kind === 'text') {
      setSelected(item.id);
      dragRef.current = { id: item.id, dx: position.x - item.x, dy: position.y - item.y };
      setDragPreview({ id: item.id, x: item.x, y: item.y });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === 'text') {
      pendingTextRef.current = { position, id: item?.kind === 'text' ? item.id : undefined };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === 'pen' || tool === 'marker') {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrawing([position]);
    }
  };
  const move = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current) {
      const position = point(event);
      setDragPreview({ id: dragRef.current.id, ...dragPosition(position, dragRef.current) });
      return;
    }
    if (holdRef.current) {
      const position = point(event);
      if (Math.hypot(position.x - holdRef.current.start.x, position.y - holdRef.current.start.y) > 15) {
        window.clearTimeout(holdRef.current.timer); holdRef.current = null;
      }
    }
    if (tool === 'pointer') {
      const position = point(event);
      setLocalPointer(position);
      const now = performance.now();
      if (now - pointerSentRef.current >= 100) { pointerSentRef.current = now; onPointerChange?.(position); }
      return;
    }
    if (drawing) {
      const position = point(event);
      setDrawing(previous => previous ? [...previous, position].slice(-2000) : null);
    }
  };
  const end = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (holdRef.current) { window.clearTimeout(holdRef.current.timer); holdRef.current = null; }
    if (pendingTextRef.current) {
      const pending = pendingTextRef.current;
      pendingTextRef.current = null;
      if (pending.id) { setSelected(pending.id); setEditingId(pending.id); }
      else {
        const newItem: BoardItem = { id: crypto.randomUUID(), kind: 'text', x: Math.min(pending.position.x, 900), y: Math.max(52, pending.position.y), text: '', color, size: 52 };
        commit([...itemsRef.current, newItem]);
        setSelected(newItem.id); setEditingId(newItem.id);
      }
      return;
    }
    if (drawing?.length) {
      commit([...itemsRef.current, { id: crypto.randomUUID(), kind: 'stroke', points: drawing, color, width: tool === 'marker' ? markerWidth : 5, opacity: tool === 'marker' ? 0.35 : 1 }]);
      setDrawing(null);
    }
    if (dragRef.current) {
      const drag = dragRef.current;
      const position = point(event);
      const nextPosition = dragPosition(position, drag);
      commit(itemsRef.current.map(item => item.id === drag.id && item.kind === 'text' ? { ...item, ...nextPosition } : item));
      dragRef.current = null;
      setDragPreview(null);
    }
  };
  const undo = () => {
    const action = history[history.length - 1];
    if (!action) return;
    setHistory(current => current.slice(0, -1));
    const before = new Map(action.before.map(item => [item.id, item]));
    const after = new Map(action.after.map(item => [item.id, item]));
    const affected = new Set([...before.keys(), ...after.keys()].filter(id => JSON.stringify(before.get(id)) !== JSON.stringify(after.get(id))));
    const current = new Map(itemsRef.current.map(item => [item.id, item]));
    for (const id of affected) {
      if (JSON.stringify(current.get(id)) !== JSON.stringify(after.get(id))) continue;
      const original = before.get(id);
      if (original) current.set(id, original); else current.delete(id);
    }
    const restored = [...current.values()];
    itemsRef.current = restored;
    onChange(restored);
    setSelected(null);
  };
  const button = (name: Tool, label: string) => <button type="button" onClick={() => { if (tool === 'pointer' && name !== 'pointer') { setLocalPointer(null); onPointerChange?.(null); } setTool(name); }} aria-pressed={tool === name} className={`rounded-xl px-3 py-2 text-sm font-bold ${tool === name ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-800'}`}>{label}</button>;
  const pointer = (position: BoardPoint, fill: string, key: string) => <g key={key} transform={`translate(${position.x},${position.y})`} pointerEvents="none"><path d="M0 0 L0 36 L10 27 L17 43 L23 40 L16 24 L29 23 Z" fill={fill} stroke="white" strokeWidth="3" strokeLinejoin="round" /></g>;

  return <div className="fixed inset-0 z-[100] flex flex-col bg-slate-950/70 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Общая доска">
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-2 rounded-3xl bg-white p-3 shadow-2xl">
      <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-lg font-black text-violet-800">Общая доска</h2>{onClose && <button onClick={onClose} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold">Вернуться к уроку</button>}</div>
      <div className="flex flex-wrap items-center gap-2">
        {button('pen', '✏️ Ручка')}{button('marker', '🖍️ Маркер')}{button('eraser', '◻️ Ластик')}{button('text', 'Текст')}{button('select', 'Выбрать')}{button('pointer', '☝️ Указка')}
        <button onClick={undo} disabled={!history.length} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold disabled:opacity-40">Отменить</button>
        <button onClick={() => { if (itemsRef.current.length && window.confirm('Очистить доску для обоих участников?')) { commit([]); setSelected(null); } }} className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">Очистить</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {palette.map(value => <button key={value} type="button" aria-label={`Цвет ${value}`} aria-pressed={color === value} onPointerDown={event => { if (tool === 'text' && editingId) event.preventDefault(); }} onClick={() => { setColor(value); if (selectedText && (tool === 'select' || (tool === 'text' && editingId === selectedText.id))) updateText({ color: value }); }} className={`h-8 w-8 rounded-full border-2 ${color === value ? 'border-slate-900 ring-2 ring-violet-300' : 'border-white'}`} style={{ backgroundColor: value }} />)}
        {tool === 'marker' && <label className="flex items-center gap-2 text-xs font-bold text-violet-800">Толщина маркера <input aria-label="Толщина маркера" type="range" min="10" max="160" value={markerWidth} onChange={event => setMarkerWidth(Number(event.target.value))} /></label>}
        {selectedText && (tool === 'select' || tool === 'text') && <><button type="button" onClick={() => setEditingId(selectedText.id)} className="rounded-lg bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">Редактировать текст</button><label className="text-xs font-bold">Размер <input aria-label="Размер текста" type="range" min="24" max="120" value={selectedText.size} onChange={event => updateText({ size: Number(event.target.value) })} /></label></>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto rounded-2xl border-2 border-violet-200 bg-white">
        <svg ref={svgRef} viewBox="0 0 1000 600" preserveAspectRatio="none" className={`h-full min-h-[300px] w-full touch-none select-none ${dragPreview ? 'cursor-grabbing' : tool === 'pointer' ? 'cursor-none' : ''}`} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerLeave={() => { if (tool === 'pointer') { setLocalPointer(null); onPointerChange?.(null); } }}>
          {items.map(item => item.kind === 'stroke'
            ? <polyline key={item.id} data-board-item={item.id} points={item.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={item.color} strokeWidth={item.width} strokeOpacity={item.opacity} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'stroke' }} />
            : editingId === item.id
              ? <foreignObject key={item.id} x={item.x} y={item.y - item.size} width={Math.max(100, 1000 - item.x)} height={item.size * 1.6}>
                  <input autoFocus aria-label="Текст на доске" value={item.text} placeholder="Пиши здесь" onPointerDown={event => event.stopPropagation()} onChange={event => { const text = event.target.value; commit(itemsRef.current.map(entry => entry.id === item.id && entry.kind === 'text' ? { ...entry, text } : entry)); }} onBlur={() => { setEditingId(null); const current = itemsRef.current.find(entry => entry.id === item.id); if (current?.kind === 'text' && !current.text.trim()) { commit(itemsRef.current.filter(entry => entry.id !== item.id)); setSelected(null); } }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} style={{ color: item.color, fontSize: item.size, lineHeight: 1.1 }} className="w-full border-b-2 border-violet-400 bg-white/90 p-0 font-black outline-none" />
                </foreignObject>
              : <text key={item.id} data-board-item={item.id} x={dragPreview?.id === item.id ? dragPreview.x : item.x} y={dragPreview?.id === item.id ? dragPreview.y : item.y} fontSize={item.size} fill={item.color} fontWeight="bold" stroke={selected === item.id && tool === 'select' ? '#a78bfa' : 'none'} strokeWidth={selected === item.id && tool === 'select' ? 1 : 0} style={{ userSelect: 'none', WebkitUserSelect: 'none' }} onDoubleClick={() => { if (tool !== 'pointer') { setSelected(item.id); setEditingId(item.id); } }}>{item.text}</text>)}
          {drawing && <polyline points={drawing.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={tool === 'marker' ? markerWidth : 5} strokeOpacity={tool === 'marker' ? 0.35 : 1} strokeLinecap="round" strokeLinejoin="round" />}
          {localPointer && tool === 'pointer' && !dragPreview && pointer(localPointer, '#f97316', 'local')}
          {remotePointer && pointer(remotePointer, '#10b981', 'remote')}
        </svg>
      </div>
      <p className="text-xs font-semibold text-slate-500">Выберите «Текст», нажмите на доску и пишите прямо на ней. «Выбрать» перемещает слова, а «Указка» показывает место без рисования.</p>
    </div>
  </div>;
}
