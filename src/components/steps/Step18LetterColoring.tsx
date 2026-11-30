import { PointerEvent, useEffect, useRef, useState } from 'react';
import { LessonData } from '../../types';

type Piece = { id: string; name: string; file: string; x: number; y: number; width: number; mirrored?: boolean };
const initial: Piece[] = [
  { id: 'eye1', name: 'Глаз', file: 'eye', x: 76, y: 14, width: 11 },
  { id: 'eye2', name: 'Глаз', file: 'eye', x: 88, y: 14, width: 11, mirrored: true },
  { id: 'mouth', name: 'Улыбка', file: 'mouth', x: 82, y: 34, width: 19 },
  { id: 'leaf', name: 'Листик', file: 'leaf', x: 82, y: 53, width: 19 },
  ...[0, 1, 2, 3].map((n) => ({ id: `seed${n}`, name: 'Семечко', file: 'seed', x: 73 + n * 7, y: 78, width: 8 })),
];
const sets: Record<string, { folder: string; word: string; pieces: Piece[] }> = {
  'А': { folder: 'a', word: 'АРБУЗ', pieces: initial },
  'Б': { folder: 'b', word: 'БАБОЧКА', pieces: [
    { id: 'wing1', name: 'Крыло', file: 'wing', x: 76, y: 25, width: 22 },
    { id: 'wing2', name: 'Второе крыло', file: 'wing', x: 87, y: 48, width: 22, mirrored: true },
    { id: 'head', name: 'Голова бабочки', file: 'head', x: 76, y: 70, width: 15 },
    { id: 'antennae', name: 'Усики', file: 'antennae', x: 88, y: 78, width: 15 },
  ] },
  'В': { folder: 'v', word: 'ВЕРБЛЮД', pieces: [
    { id: 'head', name: 'Голова', file: 'head', x: 81, y: 20, width: 25 },
    ...[0, 1, 2, 3].map(n => ({ id: `leg${n}`, name: 'Нога', file: 'leg', x: 72 + n * 7, y: 57, width: 9 })),
    { id: 'tail', name: 'Хвост', file: 'tail', x: 82, y: 82, width: 15 },
  ] },
};
const asset = (folder: string, name: string) => `${import.meta.env.BASE_URL}games/letter-applique/${folder}/${name}.png`;
type Props = { letter?: string; config: LessonData['step18']; onPrev: () => void; onNext: () => void; isLastGame?: boolean };
export function Step18LetterColoring(props: Props) {
  const letter = props.letter?.trim().toLocaleUpperCase('ru-RU') || '';
  if (!sets[letter]) return <section className="rounded-3xl bg-white p-6 text-center"><p className="font-bold text-slate-700">{letter ? `Аппликация для буквы ${letter} ещё готовится.` : 'Учитель пока не выбрал букву для аппликации.'}</p></section>;
  return <LetterApplique key={letter} {...props} letter={letter} />;
}
function LetterApplique({ config, onPrev, onNext, isLastGame, letter }: Props & { letter: string }) {
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; pointer: number; dx: number; dy: number; halfW: number; halfH: number } | null>(null);
  const current = sets[letter];
  const [pieces, setPieces] = useState<Piece[]>(() => sets[letter].pieces);
  const [selected, setSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<Piece[][]>([]);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  function speak(text: string) {
    if (!('speechSynthesis' in window)) { setError('Озвучка недоступна в этом браузере.'); return; }
    window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ru-RU'; utterance.rate = .75;
    utterance.onerror = event => { if (event.error !== 'interrupted' && event.error !== 'canceled') setError('Не удалось воспроизвести звук.'); };
    setError(''); window.speechSynthesis.speak(utterance);
  }
  function point(e: PointerEvent) {
    const rect = board.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * 100 / rect.width, y: (e.clientY - rect.top) * 100 / rect.height };
  }
  function start(e: PointerEvent<HTMLButtonElement>, piece: Piece) {
    if (!e.isPrimary || e.button !== 0) return;
    const p = point(e); setHistory(h => [...h.slice(-29), pieces]); setSelected(piece.id); setFinished(false);
    const rect = board.current!.getBoundingClientRect(); const pieceRect = e.currentTarget.getBoundingClientRect();
    drag.current = { id: piece.id, pointer: e.pointerId, dx: p.x - piece.x, dy: p.y - piece.y, halfW: pieceRect.width / rect.width * 50, halfH: pieceRect.height / rect.height * 50 };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const active = drag.current; if (!active || active.pointer !== e.pointerId) return;
    const p = point(e);
    setPieces(list => list.map(item => item.id === active.id ? { ...item, x: Math.max(active.halfW, Math.min(100 - active.halfW, p.x - active.dx)), y: Math.max(active.halfH, Math.min(100 - active.halfH, p.y - active.dy)) } : item));
  }
  const button = 'rounded-xl border border-pink-200 bg-white px-4 py-2 font-bold text-purple-800 hover:bg-pink-50 disabled:opacity-40';
  const title = config.title === 'Раскрась букву А' || config.title === 'Собери букву А' ? 'Буква-аппликация' : config.title;
  const instruction = config.instruction.startsWith('Выбери цвет') ? 'Перетаскивай детали и придумай свою картинку!' : config.instruction.replace('свой арбуз', 'свою картинку');
  return <section className="mx-auto w-full max-w-5xl">
    <h2 className="text-center text-2xl font-black text-purple-800">{title}</h2>
    <p className="my-3 text-center text-base text-slate-600">{instruction}</p>
    <div ref={board} className="relative w-full overflow-hidden rounded-3xl border border-green-200 bg-gradient-to-br from-green-50 to-amber-50" style={{ aspectRatio: '3 / 2', backgroundImage: `url(${asset(current.folder, 'background')})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <button type="button" onClick={() => speak(letter)} aria-label={`Послушать букву ${letter}`} className="absolute left-[13%] top-[14%] h-[72%] w-[48%]"><img src={asset(current.folder, 'letter')} draggable={false} alt={`Буква ${letter} — ${current.word}`} className="h-full w-full object-contain" /></button>
      <div className="pointer-events-none absolute right-[3%] top-[4%] h-[92%] w-[32%] rounded-3xl border border-green-200 bg-white/55" />
      {pieces.map(piece => <button key={piece.id} type="button" aria-label={piece.name} aria-pressed={selected === piece.id} onPointerDown={e => start(e, piece)} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} onKeyDown={e => { if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return; e.preventDefault(); const boardRect = board.current!.getBoundingClientRect(); const itemRect = e.currentTarget.getBoundingClientRect(); const halfW = itemRect.width / boardRect.width * 50; const halfH = itemRect.height / boardRect.height * 50; setSelected(piece.id); setHistory(h => [...h.slice(-29), pieces]); setPieces(list => list.map(p => p.id === piece.id ? { ...p, x: Math.max(halfW, Math.min(100 - halfW, p.x + (e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0))), y: Math.max(halfH, Math.min(100 - halfH, p.y + (e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0))) } : p)); }} className={`absolute touch-none cursor-grab active:cursor-grabbing ${selected === piece.id ? 'drop-shadow-[0_0_4px_#7c3aed]' : ''}`} style={{ left: `${piece.x}%`, top: `${piece.y}%`, width: `${piece.width}%`, transform: `translate(-50%, -50%)` }}><img draggable={false} src={asset(current.folder, piece.file)} alt="" className="w-full" style={{ transform: piece.mirrored ? 'scaleX(-1)' : undefined }} /></button>)}
    </div>
    <div className="mt-4 flex flex-wrap justify-center gap-2"><button className={button} disabled={!history.length} onClick={() => { const old = history[history.length - 1]; if (old) setPieces(old); setHistory(h => h.slice(0,-1)); }}>Отменить</button><button className={button} onClick={() => { setHistory(h => [...h.slice(-29), pieces]); setPieces(current.pieces); setSelected(null); setFinished(false); }}>Начать заново</button><button className="rounded-xl bg-pink-500 px-5 py-2 font-black text-white" onClick={() => { setFinished(true); setSelected(null); speak(current.word); }}>Готово!</button></div>
    {finished && <p role="status" className="mt-3 text-center text-2xl font-black text-green-700">{letter} — {current.word}!</p>}{error && <p role="status" className="text-center text-sm text-rose-700">{error}</p>}
    <div className="mt-4 flex justify-between"><button className={button} onClick={onPrev}>Назад</button>{!isLastGame && <button className={button} onClick={onNext}>Дальше</button>}</div>
  </section>;
}
