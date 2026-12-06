import { useRef, type PointerEvent, type RefObject } from 'react';

export type ReadingCoverRect = { x: number; y: number; width: number; height: number };

type Props = {
  rect: ReadingCoverRect;
  surfaceRef: RefObject<HTMLDivElement | null>;
  editable: boolean;
  onChange: (rect: ReadingCoverRect, final: boolean) => void;
};

/** Positions are fractions of the lesson surface so both screens use the same coordinates. */
export function ReadingCover({ rect, surfaceRef, editable, onChange }: Props) {
  const gesture = useRef<{ mode: 'move' | 'resize'; x: number; y: number; rect: ReadingCoverRect } | null>(null);
  const latest = useRef(rect);
  latest.current = rect;
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const begin = (event: PointerEvent<HTMLDivElement>, mode: 'move' | 'resize') => {
    if (!editable) return;
    event.preventDefault(); event.stopPropagation();
    const bounds = surfaceRef.current?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height) return;
    gesture.current = { mode, x: event.clientX, y: event.clientY, rect: latest.current };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!gesture.current) return;
    event.stopPropagation();
    const bounds = surfaceRef.current?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height) return;
    const { mode, x, y, rect: start } = gesture.current;
    const dx = (event.clientX - x) / bounds.width;
    const dy = (event.clientY - y) / bounds.height;
    const next = mode === 'move'
      ? { ...start, x: clamp(start.x + dx, 0, 1 - start.width), y: clamp(start.y + dy, 0, 1 - start.height) }
      : { ...start, width: clamp(start.width + dx, 0.08, 1 - start.x), height: clamp(start.height + dy, 0.04, 1 - start.y) };
    latest.current = next; onChange(next, false);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (!gesture.current) return;
    event.stopPropagation(); gesture.current = null; onChange(latest.current, true);
  };
  return <div data-reading-cover="true" aria-label="Шторка для закрытия текста" onPointerDown={event => begin(event, 'move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%`, touchAction: editable ? 'none' : 'auto' }}
    className={`absolute z-40 rounded-lg border-2 border-slate-400 bg-slate-200 shadow-lg ${editable ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}>
    {editable && <><span className="pointer-events-none absolute left-2 top-1 text-[10px] font-black text-slate-600">Шторка</span><div aria-label="Изменить размер шторки" onPointerDown={event => begin(event, 'resize')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className="absolute bottom-0 right-0 flex h-8 w-8 cursor-nwse-resize touch-none items-end justify-end rounded-tl-xl bg-slate-400/70 pb-1 pr-1 text-sm font-black text-white">◢</div></>}
  </div>;
}
