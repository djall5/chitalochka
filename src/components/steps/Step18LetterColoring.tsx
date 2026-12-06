import { PointerEvent, useEffect, useRef, useState } from 'react';
import { LessonData } from '../../types';
import { newLetterArt } from './newLetterArt';

type Piece = { id: string; name: string; file: string; x: number; y: number; width: number; mirrored?: boolean };
type Crop = readonly [number, number, number, number];
const spriteCrops: Record<string, Record<string, Crop>> = {
  d: { head: [10, 20, 510, 490], spot1: [520, 70, 1030, 410], spot2: [1080, 120, 1510, 380], leg1: [75, 500, 430, 965], leg2: [520, 500, 900, 965], tail: [930, 520, 1520, 960] },
  e: { head: [0, 40, 590, 450], ear1: [600, 40, 1000, 430], ear2: [1100, 40, 1480, 430], paw1: [110, 560, 450, 930], paw2: [560, 550, 930, 930], tail: [1040, 450, 1510, 1010] },
  yo: { face: [10, 30, 530, 480], spine1: [530, 70, 1020, 470], spine2: [1030, 60, 1510, 470], paw1: [80, 530, 450, 950], paw2: [540, 530, 930, 950], apple: [1050, 500, 1510, 980] },
  zh: { head: [20, 40, 500, 520], wing1: [550, 20, 980, 500], wing2: [1060, 20, 1500, 500], leg1: [20, 530, 450, 990], leg2: [510, 530, 960, 990], antenna: [1050, 620, 1500, 870] },
  z: { head: [10, 40, 520, 500], tongue: [570, 90, 1000, 460], spot1: [1020, 90, 1500, 450], spot2: [10, 600, 520, 960], spot3: [520, 600, 1020, 960], spot4: [1000, 600, 1510, 960] },
  i: { head: [20, 35, 550, 480], foot1: [590, 60, 1020, 470], foot2: [590, 60, 1020, 470], tail: [15, 520, 520, 970], spine: [520, 580, 1070, 860], throat: [1080, 545, 1515, 945] },
  short_i: { head: [10, 20, 600, 500], arm1: [600, 20, 1030, 485], arm2: [1070, 20, 1510, 485], foot1: [60, 525, 530, 990], foot2: [500, 525, 1000, 990], scarf: [1010, 510, 1520, 995] },
};
function SpritePiece({ folder, crop, mirrored, fitHeight }: { folder: string; crop: Crop; mirrored?: boolean; fitHeight?: boolean }) {
  const [left, top, right, bottom] = crop;
  const width = right - left;
  const height = bottom - top;
  return <span className="relative block overflow-hidden" style={{ aspectRatio: `${width} / ${height}`, width: fitHeight ? 'auto' : '100%', height: fitHeight ? '100%' : undefined, maxWidth: '100%', transform: mirrored ? 'scaleX(-1)' : undefined }}>
    <img draggable={false} src={asset(folder, 'sprites')} alt="" className="absolute max-w-none" style={{ width: `${1536 / width * 100}%`, left: `${-left / width * 100}%`, top: `${-top / height * 100}%` }} />
  </span>;
}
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
  'Г': { folder: 'g', word: 'ГУСЬ', pieces: [
    { id: 'head', name: 'Голова и шея', file: 'head', x: 78, y: 20, width: 20 },
    { id: 'wing', name: 'Крыло', file: 'wing', x: 87, y: 43, width: 18, mirrored: true },
    { id: 'foot1', name: 'Лапка', file: 'foot', x: 75, y: 66, width: 12 },
    { id: 'foot2', name: 'Вторая лапка', file: 'foot', x: 89, y: 66, width: 12, mirrored: true },
    { id: 'tail', name: 'Хвост', file: 'tail', x: 82, y: 85, width: 16 },
  ] },
  'Д': { folder: 'd', word: 'ДИНОЗАВР', pieces: [
    { id: 'head', name: 'Голова динозавра', file: 'head', x: 76, y: 18, width: 19 },
    { id: 'leg1', name: 'Лапка', file: 'leg', x: 75, y: 43, width: 12 },
    { id: 'leg2', name: 'Вторая лапка', file: 'leg', x: 88, y: 43, width: 12 },
    { id: 'tail', name: 'Хвост', file: 'tail', x: 88, y: 74, width: 19 },
    { id: 'spot1', name: 'Гребень', file: 'spot', x: 88, y: 18, width: 16 },
    { id: 'spot2', name: 'Второй гребень', file: 'spot', x: 76, y: 70, width: 14 },
  ] },
  'Е': { folder: 'e', word: 'ЕНОТ', pieces: [
    { id: 'head', name: 'Мордочка енота', file: 'head', x: 76, y: 17, width: 17 },
    { id: 'ear1', name: 'Ушко', file: 'ear', x: 88, y: 18, width: 12 },
    { id: 'ear2', name: 'Второе ушко', file: 'ear', x: 76, y: 42, width: 12 },
    { id: 'paw1', name: 'Лапка', file: 'paw', x: 88, y: 43, width: 12 },
    { id: 'paw2', name: 'Вторая лапка', file: 'paw', x: 75, y: 69, width: 12 },
    { id: 'tail', name: 'Полосатый хвост', file: 'tail', x: 88, y: 70, width: 17 },
  ] },
  'Ё': { folder: 'yo', word: 'ЁЖ', pieces: [
    { id: 'face', name: 'Мордочка ёжика', file: 'face', x: 76, y: 18, width: 18 },
    { id: 'spine1', name: 'Иголки', file: 'spine', x: 88, y: 18, width: 17 },
    { id: 'spine2', name: 'Ещё иголки', file: 'spine', x: 77, y: 45, width: 17 },
    { id: 'paw1', name: 'Лапка', file: 'paw', x: 88, y: 45, width: 12 },
    { id: 'paw2', name: 'Вторая лапка', file: 'paw', x: 76, y: 72, width: 12 },
    { id: 'apple', name: 'Яблоко', file: 'apple', x: 88, y: 72, width: 13 },
  ] },
  'Ж': { folder: 'zh', word: 'ЖУК', pieces: [
    { id: 'head', name: 'Голова жука', file: 'head', x: 76, y: 18, width: 17 },
    { id: 'wing1', name: 'Крыло', file: 'wing', x: 88, y: 18, width: 17 },
    { id: 'wing2', name: 'Второе крыло', file: 'wing', x: 76, y: 45, width: 17 },
    { id: 'leg1', name: 'Лапка', file: 'leg', x: 88, y: 45, width: 13 },
    { id: 'leg2', name: 'Вторая лапка', file: 'leg', x: 76, y: 72, width: 13 },
    { id: 'antenna', name: 'Усик', file: 'antenna', x: 88, y: 72, width: 13 },
  ] },
  'З': { folder: 'z', word: 'ЗМЕЯ', pieces: [
    { id: 'head', name: 'Голова змеи', file: 'head', x: 76, y: 18, width: 19 },
    { id: 'tongue', name: 'Язычок', file: 'tongue', x: 88, y: 18, width: 13 },
    { id: 'spot4', name: 'Узор из чешуек', file: 'spot', x: 76, y: 45, width: 12 },
    { id: 'spot1', name: 'Пятнышко', file: 'spot', x: 88, y: 45, width: 12 },
    { id: 'spot2', name: 'Второе пятнышко', file: 'spot', x: 76, y: 72, width: 12 },
    { id: 'spot3', name: 'Третье пятнышко', file: 'spot', x: 88, y: 72, width: 12 },
  ] },
  'И': { folder: 'i', word: 'ИГУАНА', pieces: [
    { id: 'head', name: 'Голова игуаны', file: 'head', x: 72, y: 18, width: 16 },
    { id: 'foot1', name: 'Лапка', file: 'foot', x: 89, y: 18, width: 16 },
    { id: 'foot2', name: 'Вторая лапка', file: 'foot', x: 72, y: 45, width: 16 },
    { id: 'tail', name: 'Хвост', file: 'tail', x: 89, y: 45, width: 20 },
    { id: 'spine', name: 'Гребень', file: 'spine', x: 72, y: 72, width: 16 },
    { id: 'throat', name: 'Складка под горлом', file: 'throat', x: 89, y: 72, width: 13 },
  ] },
  'Й': { folder: 'short_i', word: 'ЙЕТИ', pieces: [
    { id: 'head', name: 'Мордочка йети', file: 'head', x: 72, y: 18, width: 16 },
    { id: 'arm1', name: 'Левая рука', file: 'arm', x: 89, y: 18, width: 13 },
    { id: 'arm2', name: 'Правая рука', file: 'arm', x: 72, y: 45, width: 13 },
    { id: 'foot1', name: 'Левая нога', file: 'foot', x: 89, y: 45, width: 13 },
    { id: 'foot2', name: 'Правая нога', file: 'foot', x: 72, y: 72, width: 13 },
    { id: 'scarf', name: 'Шарф', file: 'scarf', x: 89, y: 72, width: 16 },
  ] },
  'В': { folder: 'v', word: 'ВЕРБЛЮД', pieces: [
    { id: 'head', name: 'Голова', file: 'head', x: 81, y: 20, width: 25 },
    ...[0, 1, 2, 3].map(n => ({ id: `leg${n}`, name: 'Нога', file: 'leg', x: 72 + n * 7, y: 57, width: 9 })),
    { id: 'tail', name: 'Хвост', file: 'tail', x: 82, y: 82, width: 15 },
  ] },
};
for (const set of Object.values(sets)) {
  const crops = spriteCrops[set.folder];
  if (!crops) continue;
  const byId = new Map(set.pieces.map(piece => [piece.id, piece]));
  set.pieces = Object.keys(crops).map((id, index) => {
    const piece = byId.get(id)!;
    return { ...piece, x: index % 2 ? 89 : 72, y: 18 + Math.floor(index / 2) * 27, width: set.folder === 'i' && id === 'tail' ? 20 : Math.min(piece.width, 16), mirrored: false };
  });
}
for (const [letter, art] of Object.entries(newLetterArt)) {
  spriteCrops[art.folder] = Object.fromEntries(art.pieces.map(piece => [piece.id, piece.crop]));
  sets[letter] = { folder: art.folder, word: art.word, pieces: art.pieces.map((part, index) => {
    const aspect = (part.crop[2] - part.crop[0]) / (part.crop[3] - part.crop[1]);
    return { id: part.id, name: part.name, file: 'sprites', x: index % 2 ? 88 : 72, y: art.pieces.length > 6 ? 13 + Math.floor(index / 2) * 24 : 18 + Math.floor(index / 2) * 29, width: Math.max(7, Math.min(16, aspect * 13)) };
  }) };
}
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
    <div ref={board} className="relative w-full overflow-hidden rounded-3xl border border-green-200 bg-gradient-to-br from-green-50 to-amber-50" style={{ aspectRatio: '3 / 2', backgroundImage: `url(${newLetterArt[letter] ? `${import.meta.env.BASE_URL}games/letter-applique/shared-background.png` : asset(current.folder, 'background')})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <button type="button" onClick={() => speak(letter)} aria-label={`Послушать букву ${letter}`} className="absolute left-[7%] top-[11%] flex h-[78%] w-[56%] items-center justify-center">{newLetterArt[letter] ? <SpritePiece folder={current.folder} crop={newLetterArt[letter].letterCrop} fitHeight /> : <img src={asset(current.folder, 'letter')} draggable={false} alt={`Буква ${letter} — ${current.word}`} className="h-full w-full object-contain" />}</button>
      <div className="pointer-events-none absolute right-[3%] top-[4%] h-[92%] w-[32%] rounded-3xl border border-green-200 bg-white/55" />
      {pieces.map(piece => <button key={piece.id} type="button" aria-label={piece.name} aria-pressed={selected === piece.id} onPointerDown={e => start(e, piece)} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} onKeyDown={e => { if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return; e.preventDefault(); const boardRect = board.current!.getBoundingClientRect(); const itemRect = e.currentTarget.getBoundingClientRect(); const halfW = itemRect.width / boardRect.width * 50; const halfH = itemRect.height / boardRect.height * 50; setSelected(piece.id); setHistory(h => [...h.slice(-29), pieces]); setPieces(list => list.map(p => p.id === piece.id ? { ...p, x: Math.max(halfW, Math.min(100 - halfW, p.x + (e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0))), y: Math.max(halfH, Math.min(100 - halfH, p.y + (e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0))) } : p)); }} className={`absolute touch-none cursor-grab active:cursor-grabbing ${selected === piece.id ? 'drop-shadow-[0_0_4px_#7c3aed]' : ''}`} style={{ left: `${piece.x}%`, top: `${piece.y}%`, width: `${piece.width}%`, transform: `translate(-50%, -50%)` }}>{spriteCrops[current.folder]?.[piece.id] ? <SpritePiece folder={current.folder} crop={spriteCrops[current.folder][piece.id]} mirrored={piece.mirrored} /> : <img draggable={false} src={asset(current.folder, piece.file)} alt="" className="w-full" style={{ transform: piece.mirrored ? 'scaleX(-1)' : undefined }} />}</button>)}
    </div>
    <div className="mt-4 flex flex-wrap justify-center gap-2"><button className={button} disabled={!history.length} onClick={() => { const old = history[history.length - 1]; if (old) setPieces(old); setHistory(h => h.slice(0,-1)); }}>Отменить</button><button className={button} onClick={() => { setHistory(h => [...h.slice(-29), pieces]); setPieces(current.pieces); setSelected(null); setFinished(false); }}>Начать заново</button><button className="rounded-xl bg-pink-500 px-5 py-2 font-black text-white" onClick={() => { setFinished(true); setSelected(null); speak(current.word); }}>Готово!</button></div>
    {finished && <p role="status" className="mt-3 text-center text-2xl font-black text-green-700">{letter} — {current.word}!</p>}{error && <p role="status" className="text-center text-sm text-rose-700">{error}</p>}
    <div className="mt-4 flex justify-between"><button className={button} onClick={onPrev}>Назад</button>{!isLastGame && <button className={button} onClick={onNext}>Дальше</button>}</div>
  </section>;
}
