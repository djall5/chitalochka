import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export type BoardPoint = { x: number; y: number };
export type BoardItem =
  | { id: string; kind: 'stroke'; points: BoardPoint[]; color: string; width: number; opacity: number }
  | { id: string; kind: 'text'; x: number; y: number; text: string; color: string; size: number };

type Props = {
  items: BoardItem[];
  onChange: (items: BoardItem[]) => void;
  onClose?: () => void;
};

type Tool = 'pen' | 'marker' | 'eraser' | 'text' | 'select';
const palette = ['#172554', '#ef4444', '#16a34a', '#2563eb', '#a855f7', '#f59e0b'];

/** Board coordinates use a fixed viewBox, independent of each participant's screen size. */
export function TeacherWhiteboard({ items, onChange, onClose }: Props) {
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(palette[0]);
  const [selected, setSelected] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [history, setHistory] = useState<{ before: BoardItem[]; after: BoardItem[] }[]>([]);
  const [drawing, setDrawing] = useState<BoardPoint[] | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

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
    if (tool === 'eraser' && item) { commit(itemsRef.current.filter(entry => entry.id !== item.id)); setSelected(null); return; }
    if (tool === 'select' && item?.kind === 'text') {
      setSelected(item.id);
      dragRef.current = { id: item.id, dx: position.x - item.x, dy: position.y - item.y };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === 'text') {
      const text = draftText.trim();
      if (!text) return;
      const newItem: BoardItem = { id: crypto.randomUUID(), kind: 'text', x: position.x, y: position.y, text, color, size: 52 };
      commit([...itemsRef.current, newItem]);
      setDraftText(''); setSelected(newItem.id); setTool('select');
      return;
    }
    if (tool === 'pen' || tool === 'marker') {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrawing([position]);
    }
  };
  const move = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (drawing) {
      const position = point(event);
      setDrawing(previous => previous ? [...previous, position].slice(-2000) : null);
    }
  };
  const end = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (drawing?.length) {
      commit([...itemsRef.current, { id: crypto.randomUUID(), kind: 'stroke', points: drawing, color, width: tool === 'marker' ? 20 : 5, opacity: tool === 'marker' ? 0.35 : 1 }]);
      setDrawing(null);
    }
    if (dragRef.current) {
      const drag = dragRef.current;
      const position = point(event);
      commit(itemsRef.current.map(item => item.id === drag.id && item.kind === 'text' ? { ...item, x: position.x - drag.dx, y: position.y - drag.dy } : item));
      dragRef.current = null;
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
  const button = (name: Tool, label: string) => <button type="button" onClick={() => setTool(name)} aria-pressed={tool === name} className={`rounded-xl px-3 py-2 text-sm font-bold ${tool === name ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-800'}`}>{label}</button>;

  return <div className="fixed inset-0 z-[100] flex flex-col bg-slate-950/70 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Общая доска">
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-2 rounded-3xl bg-white p-3 shadow-2xl">
      <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-lg font-black text-violet-800">Общая доска</h2>{onClose && <button onClick={onClose} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-bold">Вернуться к уроку</button>}</div>
      <div className="flex flex-wrap items-center gap-2">
        {button('pen', '✏️ Ручка')}{button('marker', '🖍️ Маркер')}{button('eraser', '◻️ Ластик')}{button('text', 'Текст')}{button('select', 'Выбрать')}
        <button onClick={undo} disabled={!history.length} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold disabled:opacity-40">Отменить</button>
        <button onClick={() => { if (itemsRef.current.length && window.confirm('Очистить доску для обоих участников?')) { commit([]); setSelected(null); } }} className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">Очистить</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {palette.map(value => <button key={value} type="button" aria-label={`Цвет ${value}`} aria-pressed={color === value} onClick={() => { setColor(value); if (selectedText) updateText({ color: value }); }} className={`h-8 w-8 rounded-full border-2 ${color === value ? 'border-slate-900 ring-2 ring-violet-300' : 'border-white'}`} style={{ backgroundColor: value }} />)}
        {tool === 'text' && <input value={draftText} onChange={event => setDraftText(event.target.value)} placeholder="Напишите слово и нажмите на доску" className="min-w-48 flex-1 rounded-lg border p-2 text-sm" />}
        {selectedText && <><input aria-label="Текст на доске" value={selectedText.text} onChange={event => updateText({ text: event.target.value })} className="min-w-32 rounded-lg border p-2 text-sm" /><label className="text-xs font-bold">Размер <input aria-label="Размер текста" type="range" min="24" max="120" value={selectedText.size} onChange={event => updateText({ size: Number(event.target.value) })} /></label></>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto rounded-2xl border-2 border-violet-200 bg-white">
        <svg ref={svgRef} viewBox="0 0 1000 600" preserveAspectRatio="none" className="h-full min-h-[300px] w-full touch-none" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          {items.map(item => item.kind === 'stroke'
            ? <polyline key={item.id} data-board-item={item.id} points={item.points.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={item.color} strokeWidth={item.width} strokeOpacity={item.opacity} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'stroke' }} />
            : <text key={item.id} data-board-item={item.id} x={item.x} y={item.y} fontSize={item.size} fill={item.color} fontWeight="bold" stroke={selected === item.id ? '#a78bfa' : 'none'} strokeWidth={selected === item.id ? 1 : 0}>{item.text}</text>)}
          {drawing && <polyline points={drawing.map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={tool === 'marker' ? 20 : 5} strokeOpacity={tool === 'marker' ? 0.35 : 1} strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
      </div>
      <p className="text-xs font-semibold text-slate-500">Чтобы добавить надпись, выберите «Текст», напишите слово и нажмите на доску. Для перемещения выберите «Выбрать» и перетащите слово.</p>
    </div>
  </div>;
}
