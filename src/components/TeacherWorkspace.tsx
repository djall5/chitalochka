import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronUp, CopyPlus, Gamepad2, Library, Pencil, Play, Plus, Search, Trash2, Upload, UserRound, WandSparkles, X } from 'lucide-react';
import { LessonData, LessonStatus, MemoryPair, ReadAndChooseTask, ReadingTextPage, SentencePicturePair, Step13Config, Step14Config, Step15Config, Step16Config, Step17Config, WordSearchWord } from '../types';
import { cloneLesson, GameLibraryItem, GameStepKey, lessonGameOrder } from '../gameLibrary';
import { applyLetterToSelectedGames, isRussianLetter } from '../letterLesson';
import { syllabifyRussian } from '../utils/syllabifyRussian';
import { emojiForWord, emojiOptionsForWord, generateSyllablesPreservingCase, makePreschoolText, mascotForLetters, standardEmojiOptions } from '../utils/lessonContent';
import { autoGenerateMazeGrid, autoGenerateSyllableGrid } from '../utils/generators';
import { generateRocketStages, parseRocketConsonants, parseRocketVowels } from '../utils/rocketSyllables';
import { ColoringEditor } from './ColoringEditor';
import { DrawingPagesEditor } from './DrawingPagesEditor';
import { createReadAndChooseAnswer, createReadAndChooseTask } from '../utils/readAndChoose';
import { createSentencePicturePair } from '../utils/sentencePictureMatch';
import { createWordSearchWord, generateWordSearch, placeWordsOnGrid, validateWordSearch } from '../utils/wordSearch';
import { planningProgressForStudent, StudentRecord } from './StudentProfile';
import { MAX_WARMUP_VIDEO_BYTES, uploadWarmupVideo } from '../cloud/cloudWorkspace';

type Props = {
  lessons: LessonData[];
  games: GameLibraryItem[];
  onNewLesson: (preselectedGameId?: string) => void;
  onUseGameInLesson: (gameId: string) => void;
  onOpenLesson: (lesson: LessonData, mode: 'play' | 'edit') => void;
  onDeleteLesson: (id: string) => void;
  getLessonStatus: (lesson: LessonData) => LessonStatus;
  getLessonCompletedAt: (lesson: LessonData) => string | undefined;
  onLessonStatusChange: (id: string, status?: LessonStatus) => void;
  onCreateGame: (game: GameLibraryItem) => void;
  onOpenStudent: () => void;
  studentName: string;
  onSwitchStudent: () => void;
};

const panel = 'bg-white/90 backdrop-blur-md rounded-3xl border border-pink-200 shadow-xl';
const pinkButton = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:brightness-105 active:scale-[.98]';
const lightButton = 'inline-flex items-center justify-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3 py-2 text-xs font-black text-pink-700 transition hover:bg-pink-100';

const lessonStatusMeta: Record<LessonStatus, { label: string; card: string; badge: string; play: string }> = {
  'in-progress': { label: 'В работе', card: 'border-pink-100 bg-white', badge: 'bg-violet-50 text-violet-600', play: pinkButton },
  completed: { label: 'Пройден', card: 'border-slate-200 bg-slate-100/80', badge: 'bg-slate-200 text-slate-600', play: 'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-400 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-slate-500 active:scale-[.98]' },
  repeat: { label: 'Повторить', card: 'border-orange-200 bg-orange-50/80', badge: 'bg-orange-100 text-orange-700', play: 'inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-orange-600 active:scale-[.98]' },
};

export function TeacherWorkspace({ lessons, games, onNewLesson, onUseGameInLesson, onOpenLesson, onDeleteLesson, getLessonStatus, getLessonCompletedAt, onLessonStatusChange, onCreateGame, onOpenStudent, studentName, onSwitchStudent }: Props) {
  const [tab, setTab] = useState<'lessons' | 'games'>('lessons');
  const [query, setQuery] = useState('');
  const [showNewGame, setShowNewGame] = useState(false);
  const filteredGames = useMemo(() => games.filter(game => `${game.title} ${game.description} ${game.category}`.toLowerCase().includes(query.toLowerCase())), [games, query]);
  const filteredLessons = useMemo(() => lessons.filter(item => `${item.title} ${item.subtitle}`.toLowerCase().includes(query.toLowerCase())), [lessons, query]);

  return (
    <div className="w-full max-w-6xl px-1 pb-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[.2em] text-pink-600">Пространство учителя</div>
          <h1 className="mt-1 text-2xl font-black text-slate-800 md:text-3xl">Соберите урок из любимых игр</h1>
          <p className="mt-1 text-xs font-semibold text-slate-500">Выбирайте задания, меняйте их порядок и сохраняйте свои занятия.</p>
        </div>
        <div className="flex flex-wrap gap-2"><button className={lightButton} onClick={onSwitchStudent}><UserRound className="h-4 w-4" />{studentName} · сменить</button><button className={lightButton} onClick={onOpenStudent}><UserRound className="h-4 w-4" />Карточка ученика</button><button className={pinkButton} onClick={() => tab === 'lessons' ? onNewLesson() : setShowNewGame(true)}>
          <Plus className="h-4 w-4" />{tab === 'lessons' ? 'Создать урок' : 'Добавить игру'}
        </button></div>
      </div>

      <div className={`${panel} p-3 md:p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pink-100 pb-3">
          <div className="flex gap-2">
            <button onClick={() => { setTab('lessons'); setQuery(''); }} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition ${tab === 'lessons' ? 'bg-pink-500 text-white shadow' : 'bg-slate-50 text-slate-600 hover:bg-pink-50'}`}><BookOpen className="h-4 w-4" />Библиотека уроков <span className="rounded-full bg-white/25 px-2 py-0.5">{lessons.length}</span></button>
            <button onClick={() => { setTab('games'); setQuery(''); }} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition ${tab === 'games' ? 'bg-pink-500 text-white shadow' : 'bg-slate-50 text-slate-600 hover:bg-pink-50'}`}><Gamepad2 className="h-4 w-4" />Библиотека игр <span className="rounded-full bg-white/25 px-2 py-0.5">{games.length}</span></button>
          </div>
          <label className="flex min-w-[210px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-400"><Search className="h-4 w-4" /><input value={query} onChange={event => setQuery(event.target.value)} className="w-full bg-transparent text-xs font-semibold text-slate-700 outline-none" placeholder={tab === 'lessons' ? 'Найти урок…' : 'Найти игру…'} /></label>
        </div>

        {tab === 'lessons' ? (
          filteredLessons.length ? <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3">{filteredLessons.map(item => {
            const order = lessonGameOrder(item);
            const lessonGames = order.map(id => games.find(game => game.id === (item.gameInstances?.[id]?.sourceGameId || id))).filter(Boolean) as GameLibraryItem[];
            const status = getLessonStatus(item);
            const statusMeta = lessonStatusMeta[status];
            const completedAt = getLessonCompletedAt(item);
            return <article key={item.id} className={`rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${statusMeta.card}`}>
              <div className="flex items-start justify-between gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-pink-50 text-2xl">📖</div><div className="flex flex-col items-end gap-1.5"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${statusMeta.badge}`}>{statusMeta.label}</span><span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-600">{item.targetLetter ? `Буква ${item.targetLetter}` : 'Чтение'}</span></div></div>
              <h2 className="mt-3 line-clamp-2 text-base font-black text-slate-800">{item.title || 'Без названия'}</h2><p className="mt-1 line-clamp-2 min-h-8 text-[11px] font-semibold leading-relaxed text-slate-500">{item.subtitle || (item.isDraft ? 'Черновик: добавляйте игры из библиотеки, затем откройте и настройте урок.' : 'Урок грамоты и чтения')}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-400"><span className="flex items-center gap-2"><Library className="h-3.5 w-3.5" />{order.length} игр</span>{completedAt && <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">Пройден: {new Date(completedAt).toLocaleDateString('ru-RU')}</span>}</div>
              <div className="mt-3 flex flex-wrap gap-1.5">{lessonGames.slice(0, 4).map((game, i) => <span key={`${game.id}-${i}`} title={game.title} className="rounded-lg bg-pink-50 px-2 py-1 text-[10px] font-bold text-pink-700">{game.emoji} {game.title}</span>)}{lessonGames.length > 4 && <span className="rounded-lg bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500">+{lessonGames.length - 4}</span>}</div>
              <label className="mt-3 block text-[10px] font-black text-slate-500">Статус урока<select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700" value={item.manualStatus || 'auto'} onChange={event => onLessonStatusChange(item.id, event.target.value === 'auto' ? undefined : event.target.value as LessonStatus)}><option value="auto">Автоматически: {statusMeta.label}</option><option value="in-progress">В работе</option><option value="completed">Пройден</option><option value="repeat">Повторить</option></select></label>
              <div className="mt-4 flex gap-2"><button className={`${statusMeta.play} flex-1`} onClick={() => onOpenLesson(item, 'play')}><Play className="h-3.5 w-3.5 fill-current" />Играть</button><button className={lightButton} title="Изменить игры и содержание" onClick={() => onOpenLesson(item, 'edit')}><Pencil className="h-3.5 w-3.5" /></button><button className="rounded-xl bg-slate-50 px-3 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" title="Удалить урок" onClick={() => onDeleteLesson(item.id)}><Trash2 className="h-3.5 w-3.5" /></button></div>
            </article>;
          })}</div> : <EmptyState icon="📚" title={query ? 'Ничего не найдено' : 'Пока нет уроков'} text={query ? 'Попробуйте изменить запрос.' : 'Создайте урок и добавьте в него игры из библиотеки.'} action={!query ? <button className={pinkButton} onClick={() => onNewLesson()}><Plus className="h-4 w-4" />Создать первый урок</button> : undefined} />
        ) : (
          filteredGames.length ? <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3">{filteredGames.map(game => <article key={game.id} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-sm"><div className="flex items-start justify-between"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-pink-50 text-2xl">{game.emoji}</div><span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-black text-sky-700">{game.category}</span></div><h2 className="mt-3 text-base font-black text-slate-800">{game.title}</h2><p className="mt-1 min-h-10 text-[11px] font-semibold leading-relaxed text-slate-500">{game.description}</p><div className="mt-3 flex items-center justify-between"><span className="text-[10px] font-bold text-slate-400">Механика: {game.stepKey.replace('step', 'игра ')}</span>{game.custom && <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-black text-emerald-700">Ваша игра</span>}</div><button className={`${lightButton} mt-4 w-full`} onClick={() => onUseGameInLesson(game.id)}><CopyPlus className="h-3.5 w-3.5" />Использовать в уроке</button></article>)}</div> : <EmptyState icon="🎮" title="Игр не найдено" text="Измените запрос или добавьте новую игру." />
        )}
      </div>

      {showNewGame && <NewGameModal games={games} onClose={() => setShowNewGame(false)} onCreate={game => { onCreateGame(game); setShowNewGame(false); setQuery(''); }} />}
    </div>
  );
}

function EmptyState({ icon, title, text, action }: { icon: string; title: string; text: string; action?: React.ReactNode }) {
  return <div className="flex min-h-64 flex-col items-center justify-center py-10 text-center"><div className="text-4xl">{icon}</div><h2 className="mt-3 text-lg font-black text-slate-700">{title}</h2><p className="mt-1 max-w-sm text-xs font-semibold text-slate-500">{text}</p>{action && <div className="mt-4">{action}</div>}</div>;
}

function NewGameModal({ games, onClose, onCreate }: { games: GameLibraryItem[]; onClose: () => void; onCreate: (game: GameLibraryItem) => void }) {
  const [title, setTitle] = useState('Моя игра');
  const [description, setDescription] = useState('Новое задание для урока чтения.');
  const [stepKey, setStepKey] = useState<GameStepKey>('step6');
  const template = games.find(game => game.stepKey === stepKey) || games[0];
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><div className="w-full max-w-lg rounded-3xl border-2 border-pink-200 bg-white p-5 shadow-2xl"><div className="flex items-start justify-between"><div><div className="text-[10px] font-black uppercase tracking-widest text-pink-600">Библиотека игр</div><h2 className="mt-1 text-xl font-black">Добавить свою игру</h2></div><button className="rounded-xl bg-slate-100 p-2 text-slate-500" onClick={onClose}><X className="h-4 w-4" /></button></div><p className="mt-2 text-xs leading-relaxed text-slate-500">Создайте карточку на основе готовой механики. Позже её можно будет выбрать в любом уроке и настроить содержимое.</p><label className="mt-4 block text-[11px] font-black text-slate-600">Название игры<input value={title} onChange={event => setTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-pink-200 px-3 py-2.5 text-sm font-bold outline-none focus:border-pink-500" /></label><label className="mt-3 block text-[11px] font-black text-slate-600">Описание для учителя<textarea value={description} onChange={event => setDescription(event.target.value)} rows={3} className="mt-1 w-full resize-none rounded-xl border border-pink-200 px-3 py-2.5 text-xs font-semibold outline-none focus:border-pink-500" /></label><label className="mt-3 block text-[11px] font-black text-slate-600">Игровая механика<select value={stepKey} onChange={event => setStepKey(event.target.value as GameStepKey)} className="mt-1 w-full rounded-xl border border-pink-200 bg-white px-3 py-2.5 text-xs font-bold outline-none">{games.filter((game, index, list) => list.findIndex(candidate => candidate.stepKey === game.stepKey) === index).map(game => <option key={game.stepKey} value={game.stepKey}>{game.emoji} {game.title}</option>)}</select></label><div className="mt-5 flex justify-end gap-2"><button className={lightButton} onClick={onClose}>Отмена</button><button className={pinkButton} disabled={!title.trim()} onClick={() => onCreate({ id: `custom-${crypto.randomUUID()}`, title: title.trim(), emoji: template?.emoji || '🎮', category: template?.category || 'Своя игра', description: description.trim(), stepKey, custom: true })}><Plus className="h-4 w-4" />Добавить в библиотеку</button></div></div></div>;
}

type BuilderProps = {
  initialLesson: LessonData;
  games: GameLibraryItem[];
  student?: StudentRecord;
  isEditing?: boolean;
  onBack: () => void;
  onSave: (lesson: LessonData, play: boolean) => void;
  onPreview: (lesson: LessonData) => void;
};

export function LessonBuilder({ initialLesson, games, student, isEditing = false, onBack, onSave, onPreview }: BuilderProps) {
  const [data, setData] = useState<LessonData>(() => cloneLesson(initialLesson));
  const [generatedLetter, setGeneratedLetter] = useState(() => initialLesson.targetLetter || '');
  const [filter, setFilter] = useState('Все');
  const [error, setError] = useState('');
  const [editingGame, setEditingGame] = useState<GameLibraryItem | null>(null);
  const [editorSnapshot, setEditorSnapshot] = useState<LessonData | null>(null);
  const [showStudentPanel, setShowStudentPanel] = useState(false);
  const selectedGames = (data.gameOrder || []).map(id => {
    const sourceGameId = data.gameInstances?.[id]?.sourceGameId || id;
    const game = games.find(item => item.id === sourceGameId);
    return game ? { ...game, id } : undefined;
  }).filter(Boolean) as GameLibraryItem[];
  const categories = ['Все', ...Array.from(new Set(games.map(game => game.category)))];
  const filteredGames = games.filter(game => filter === 'Все' || game.category === filter);
  const addGame = (game: GameLibraryItem) => {
    const activeLetter = generatedLetter || (isRussianLetter(data.targetLetter || '') ? data.targetLetter || '' : '');
    setData(previous => {
      const hasSameMechanic = (previous.gameOrder || []).some(id => {
        const sourceGameId = previous.gameInstances?.[id]?.sourceGameId || id;
        return games.find(item => item.id === sourceGameId)?.stepKey === game.stepKey;
      });
      const gameId = hasSameMechanic ? `repeat-${crypto.randomUUID()}` : game.id;
      const next = { ...previous, gameOrder: [...(previous.gameOrder || []), gameId] };
      if (game.custom) {
        Object.assign(next, { [game.stepKey]: { ...next[game.stepKey], title: `${game.emoji} ${game.title}`, instruction: game.description } });
      }
      const configured = activeLetter ? applyLetterToSelectedGames(next, [game.stepKey], activeLetter) : next;
      if (!hasSameMechanic) return configured;
      return { ...configured, gameInstances: { ...configured.gameInstances, [gameId]: { sourceGameId: game.id, config: { [game.stepKey]: configured[game.stepKey] } } } };
    });
    if (activeLetter) setGeneratedLetter(activeLetter);
    setError('');
  };
  const moveGame = (index: number, offset: number) => setData(previous => {
    const order = [...(previous.gameOrder || [])];
    const target = index + offset;
    if (target < 0 || target >= order.length) return previous;
    [order[index], order[target]] = [order[target], order[index]];
    return { ...previous, gameOrder: order };
  });
  const removeGame = (id: string) => setData(previous => ({ ...previous, gameOrder: (previous.gameOrder || []).filter(item => item !== id) }));
  const updateTargetLetter = (value: string) => {
    const letter = value.slice(-1);
    setData(previous => ({ ...previous, targetLetter: letter }));
    if (!isRussianLetter(letter) || !selectedGames.length) return;
    if (!generatedLetter) {
      const keys = selectedGames.map(game => game.stepKey);
      setData(previous => applyLetterToSelectedGames(previous, keys, letter));
      setGeneratedLetter(letter);
    }
  };
  const refreshSelectedGames = () => {
    const letter = data.targetLetter || '';
    if (!isRussianLetter(letter) || !selectedGames.length) return;
    if (!window.confirm('Обновить выбранные упражнения для новой буквы? Ручные изменения в этих упражнениях будут заменены.')) return;
    setData(previous => applyLetterToSelectedGames(previous, selectedGames.map(game => game.stepKey), letter));
    setGeneratedLetter(letter);
  };
  const save = (play: boolean) => {
    if (!data.gameOrder?.length) { setError('Добавьте в урок хотя бы одну игру.'); return; }
    if (!coloringReady()) { setError('Настройте игру «Прочитай и раскрась»: загрузите рисунок, введите предложения и задайте цвет каждой области.'); return; }
    if (!readAndChooseReady()) { setError('Настройте игру «Прочитай и выбери»: добавьте предложение, от 2 до 6 картинок и отметьте один верный ответ в каждом задании.'); return; }
    if (!sentencePictureMatchReady()) { setError('Настройте игру «Соедини картинку с предложением»: добавьте от 2 до 6 заполненных пар.'); return; }
    if (!wordSearchReady()) { setError('Настройте игру «Найди слова»: добавьте 2–8 слов и сгенерируйте корректное поле.'); return; }
    if (!movementWarmupReady()) { setError('Загрузите видео для игры «Активная разминка».'); return; }
    onSave(cloneLesson(data), play);
  };
  const coloringReady = () => selectedGames.filter(game => game.stepKey === 'step13').every(game => {
    const config = (data.gameInstances?.[game.id]?.config.step13 || data.step13) as Step13Config;
    return config.imageDataUrl && config.regionMapDataUrl && config.sentences.some(sentence => sentence.trim()) && config.regions.some(region => region.enabled) && config.regions.every(region => !region.enabled || !!region.targetColor);
  });
  const readAndChooseReady = () => selectedGames.filter(game => game.stepKey === 'step14').every(game => {
    const config = (data.gameInstances?.[game.id]?.config.step14 || data.step14) as Step14Config;
    return config.tasks.length > 0 && config.tasks.every(task => task.plainText.trim() && (task.displayMode !== 'syllables' || task.syllabifiedText.trim()) && task.answers.length >= 2 && task.answers.length <= 6 && task.answers.every(answer => answer.imageDataUrl) && task.answers.filter(answer => answer.isCorrect).length === 1);
  });
  const movementWarmupReady = () => selectedGames.filter(game => game.stepKey === 'step15').every(game => {
    const config = (data.gameInstances?.[game.id]?.config.step15 || data.step15) as Step15Config;
    return Boolean(config.videoDataUrl);
  });
  const sentencePictureMatchReady = () => selectedGames.filter(game => game.stepKey === 'step16').every(game => {
    const config = (data.gameInstances?.[game.id]?.config.step16 || data.step16) as Step16Config;
    return config.pairs.length >= 2 && config.pairs.length <= 6 && config.pairs.every(pair => pair.plainText.trim() && pair.imageDataUrl && (config.displayMode !== 'syllables' || pair.syllabifiedText.trim()));
  });
  const wordSearchReady = () => selectedGames.filter(game => game.stepKey === 'step17').every(game => {
    const config = (data.gameInstances?.[game.id]?.config.step17 || data.step17) as Step17Config;
    return !validateWordSearch(config) && config.grid.length === config.rows && config.grid.every(row => row.length === config.columns);
  });
  const preview = () => {
    if (!data.gameOrder?.length) { setError('Добавьте в урок хотя бы одну игру, чтобы открыть предпросмотр.'); return; }
    if (!coloringReady()) { setError('Сначала настройте игру «Прочитай и раскрась».'); return; }
    if (!readAndChooseReady()) { setError('Сначала настройте игру «Прочитай и выбери».'); return; }
    if (!sentencePictureMatchReady()) { setError('Сначала настройте игру «Соедини картинку с предложением».'); return; }
    if (!wordSearchReady()) { setError('Сначала настройте игру «Найди слова».'); return; }
    if (!movementWarmupReady()) { setError('Сначала загрузите видео для разминки.'); return; }
    onPreview(cloneLesson(data));
  };

  if (editingGame) {
    const instanceConfig = data.gameInstances?.[editingGame.id]?.config[editingGame.stepKey];
    const editorLesson = instanceConfig ? { ...data, [editingGame.stepKey]: instanceConfig } as LessonData : data;
    const updateEditorLesson: React.Dispatch<React.SetStateAction<LessonData>> = updater => setData(previous => {
      const previousConfig = previous.gameInstances?.[editingGame.id]?.config[editingGame.stepKey];
      const current = previousConfig ? { ...previous, [editingGame.stepKey]: previousConfig } as LessonData : previous;
      const updated = typeof updater === 'function' ? updater(current) : updater;
      if (!previousConfig) return updated;
      return { ...updated, gameInstances: { ...updated.gameInstances, [editingGame.id]: { ...updated.gameInstances?.[editingGame.id], sourceGameId: updated.gameInstances?.[editingGame.id]?.sourceGameId || editingGame.id, config: { ...updated.gameInstances?.[editingGame.id]?.config, [editingGame.stepKey]: updated[editingGame.stepKey] } } } };
    });
    return <GameContentEditor game={editingGame} lesson={editorLesson} onChange={updateEditorLesson} onSave={() => { setEditingGame(null); setEditorSnapshot(null); }} onCancel={() => { if (editorSnapshot) setData(editorSnapshot); setEditingGame(null); setEditorSnapshot(null); }} />;
  }

  return <div className="w-full max-w-6xl px-1 pb-6">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><div className="text-[10px] font-black uppercase tracking-[.2em] text-pink-600">{isEditing ? 'Редактирование урока' : 'Новый урок'}</div><h1 className="mt-1 text-2xl font-black text-slate-800 md:text-3xl">Конструктор занятия</h1><p className="mt-1 text-xs font-semibold text-slate-500">Добавляйте игры по одной, меняйте набор и порядок заданий.</p></div><div className="flex flex-wrap gap-2"><button className={lightButton} disabled={!student} onClick={() => setShowStudentPanel(true)} title={student ? 'Открыть заметки и прогресс ученика' : 'Сначала выберите ученика'}><UserRound className="h-4 w-4" />{student ? `Ученик: ${student.name}` : 'Ученик не выбран'}</button><button className={lightButton} onClick={onBack}>← К библиотеке уроков</button></div></div>
    <div className="grid items-start gap-4 lg:grid-cols-[.92fr_1.08fr]">
      <section className={`${panel} p-4 md:p-5`}><h2 className="mb-4 flex items-center gap-2 text-base font-black"><span className="grid h-7 w-7 place-items-center rounded-lg bg-pink-500 text-xs text-white">1</span>Параметры урока</h2><label className="mb-3 block text-[11px] font-black text-slate-600">Название<input value={data.title} onChange={event => setData({ ...data, title: event.target.value })} className="mt-1 w-full rounded-xl border border-pink-200 px-3 py-2.5 text-sm font-bold outline-none focus:border-pink-500" placeholder="Например, Путешествие к букве Ё" /></label><label className="mb-3 block text-[11px] font-black text-slate-600">Описание<textarea value={data.subtitle} onChange={event => setData({ ...data, subtitle: event.target.value })} rows={2} className="mt-1 w-full resize-none rounded-xl border border-pink-200 px-3 py-2.5 text-xs font-semibold outline-none focus:border-pink-500" placeholder="Тема и цель занятия" /></label><div className="mb-5 rounded-2xl bg-pink-50/70 p-3"><div className="flex flex-wrap items-center gap-3"><label className="text-[11px] font-black text-slate-600">Изучаемая буква<input value={data.targetLetter || ''} maxLength={1} onChange={event => updateTargetLetter(event.target.value)} className="ml-2 w-16 rounded-xl border border-pink-200 bg-white px-3 py-2 text-center text-sm font-black outline-none focus:border-pink-500" /></label><button type="button" className={lightButton} disabled={!isRussianLetter(data.targetLetter || '') || !selectedGames.length} onClick={refreshSelectedGames}>Обновить {selectedGames.length || ''} упражнений</button></div><p className="mt-2 text-[10px] font-semibold text-slate-500">Первая введённая буква сразу заполнит выбранные игры. Позже кнопку можно использовать для новой буквы: сайт спросит перед заменой ручных правок.</p></div><h2 className="mb-3 flex items-center justify-between text-base font-black"><span className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg bg-pink-500 text-xs text-white">2</span>Добавьте игры</span><span className="rounded-full bg-pink-50 px-2.5 py-1 text-[10px] font-black text-pink-700">{games.length} в библиотеке</span></h2><div className="mb-3 flex flex-wrap gap-1.5">{categories.map(category => <button key={category} onClick={() => setFilter(category)} className={`rounded-full px-2.5 py-1 text-[10px] font-black ${filter === category ? 'bg-pink-500 text-white' : 'bg-slate-100 text-slate-500 hover:bg-pink-50'}`}>{category}</button>)}</div><div className="max-h-[370px] space-y-2 overflow-auto pr-1">{filteredGames.map(game => { const addedCount = selectedGames.filter(item => item.stepKey === game.stepKey).length; return <div key={game.id} className="flex items-center gap-3 rounded-2xl border border-pink-100 bg-white p-2.5"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pink-50 text-xl">{game.emoji}</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-black text-slate-800">{game.title}</div><div className="truncate text-[10px] font-semibold text-slate-400">{game.category} · {game.description}{addedCount ? ` · уже в уроке: ${addedCount}` : ''}</div></div><button onClick={() => addGame(game)} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-black ${addedCount ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-pink-50 text-pink-600 hover:bg-pink-100'}`} title={addedCount ? 'Добавить ещё один вариант этой игры' : 'Добавить игру'}>{addedCount ? <Plus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</button></div>; })}</div></section>
      <section className={`${panel} p-4 md:p-5`}><div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-base font-black"><span className="grid h-7 w-7 place-items-center rounded-lg bg-purple-600 text-xs text-white">3</span>Порядок урока</h2><span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">{selectedGames.length} игр</span></div>{selectedGames.length ? <div className="space-y-2">{selectedGames.map((game, index) => <div key={game.id} className="flex items-center gap-3 rounded-2xl border border-pink-100 bg-white p-3"><div className="text-sm font-black text-slate-300">{String(index + 1).padStart(2, '0')}</div><div className="grid h-10 w-10 place-items-center rounded-xl bg-pink-50 text-xl">{game.emoji}</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-black text-slate-800">{game.title}</div><div className="text-[10px] font-semibold text-slate-400">{game.category}</div></div><div className="flex gap-1"><button onClick={() => { setEditorSnapshot(cloneLesson(data)); setEditingGame(game); }} className="rounded-lg bg-pink-50 p-2 text-pink-600 hover:bg-pink-100" title="Редактировать игру в этом уроке"><Pencil className="h-3.5 w-3.5" /></button><button disabled={index === 0} onClick={() => moveGame(index, -1)} className="rounded-lg bg-slate-50 p-2 text-slate-500 disabled:opacity-30" title="Выше"><ChevronUp className="h-3.5 w-3.5" /></button><button disabled={index === selectedGames.length - 1} onClick={() => moveGame(index, 1)} className="rounded-lg bg-slate-50 p-2 text-slate-500 disabled:opacity-30" title="Ниже"><ChevronDown className="h-3.5 w-3.5" /></button><button onClick={() => removeGame(game.id)} className="rounded-lg bg-rose-50 p-2 text-rose-500" title="Убрать из урока"><X className="h-3.5 w-3.5" /></button></div></div>)}</div> : <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-pink-200 bg-pink-50/40 px-6 text-center"><WandSparkles className="h-8 w-8 text-pink-400" /><p className="mt-2 text-sm font-black text-slate-600">Пока пусто</p><p className="mt-1 text-[11px] font-semibold text-slate-400">Нажмите «+» у игр слева, чтобы добавить их в урок.</p></div>}
        <div className="mt-4 rounded-2xl bg-gradient-to-r from-pink-50 to-violet-50 p-3 text-[10px] font-semibold leading-relaxed text-slate-500">Нажмите карандаш у добавленной игры, чтобы сразу изменить её задания, тексты и карточки. Настройки сохранятся только в этом уроке.</div>{error && <div className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-600">{error}</div>}<div className="mt-4 flex flex-wrap justify-end gap-2"><button className={lightButton} onClick={preview}><Play className="h-3.5 w-3.5" />Предпросмотр</button><button className={lightButton} onClick={() => save(false)}><Check className="h-3.5 w-3.5" />Сохранить урок</button><button className={pinkButton} onClick={() => save(true)}><Play className="h-3.5 w-3.5 fill-current" />Сохранить и играть</button></div>
      </section>
    </div>
    {showStudentPanel && student && <StudentPlanningPanel student={student} games={games} onClose={() => setShowStudentPanel(false)} />}
  </div>;
}

function StudentPlanningPanel({ student, games, onClose }: { student: StudentRecord; games: GameLibraryItem[]; onClose: () => void }) {
  const [tab, setTab] = useState<'progress' | 'notes'>('progress');
  const progress = planningProgressForStudent(student.learningProgress, student.attempts, student.lessons, games);
  const lessonAttempts = student.attempts.filter(attempt => attempt.source !== 'teacher');
  const statusMeta = {
    working: { label: 'В работе', className: 'border-amber-200 bg-amber-50 text-amber-800' },
    mastered: { label: 'Хорошо изучено', className: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
    focus: { label: 'Особый упор', className: 'border-rose-200 bg-rose-50 text-rose-800' },
  } as const;
  const notableLetters = progress.letters.filter(item => item.status !== 'not_started');
  const recentAttempts = [...lessonAttempts].sort((first, second) => new Date(second.completedAt).getTime() - new Date(first.completedAt).getTime()).slice(0, 5);
  const totalPoints = student.attempts.reduce((sum, attempt) => sum + attempt.points, 0);

  return <div className="fixed inset-0 z-[90] flex justify-end bg-slate-950/35" role="dialog" aria-modal="true" aria-label={`Данные ученика ${student.name}`} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <aside className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white p-5 shadow-2xl sm:p-6">
      <div className="flex items-start justify-between gap-3"><div><div className="text-[10px] font-black uppercase tracking-[.18em] text-violet-600">Планирование урока</div><h2 className="mt-1 flex items-center gap-2 text-xl font-black text-slate-800"><UserRound className="h-5 w-5 text-violet-600" />{student.name}</h2><p className="mt-1 text-xs font-semibold text-slate-500">Справка для подбора следующего занятия. Здесь ничего не редактируется.</p></div><button type="button" onClick={onClose} className="rounded-xl bg-slate-100 p-2 text-slate-500 hover:bg-slate-200" aria-label="Закрыть данные ученика"><X className="h-5 w-5" /></button></div>
      <div className="mt-5 grid grid-cols-3 gap-2"><div className="rounded-2xl bg-violet-50 p-3 text-center"><div className="text-lg font-black text-violet-700">{lessonAttempts.length}</div><div className="text-[9px] font-black text-violet-500">уроков пройдено</div></div><div className="rounded-2xl bg-amber-50 p-3 text-center"><div className="text-lg font-black text-amber-700">{totalPoints}</div><div className="text-[9px] font-black text-amber-600">баллов всего</div></div><div className="rounded-2xl bg-emerald-50 p-3 text-center"><div className="text-lg font-black text-emerald-700">{notableLetters.length}</div><div className="text-[9px] font-black text-emerald-600">букв отмечено</div></div></div>
      <div className="mt-5 inline-flex w-fit rounded-xl border border-violet-100 bg-violet-50 p-1 text-xs font-black"><button type="button" onClick={() => setTab('progress')} className={`rounded-lg px-3 py-2 ${tab === 'progress' ? 'bg-violet-600 text-white shadow-sm' : 'text-violet-700 hover:bg-white'}`}>Прогресс</button><button type="button" onClick={() => setTab('notes')} className={`rounded-lg px-3 py-2 ${tab === 'notes' ? 'bg-violet-600 text-white shadow-sm' : 'text-violet-700 hover:bg-white'}`}>Заметки</button></div>
      {tab === 'progress' ? <div className="mt-4 space-y-5"><section><h3 className="flex items-center gap-2 text-sm font-black text-slate-800"><BookOpen className="h-4 w-4 text-sky-600" />Буквы для учёта</h3><p className="mt-1 text-[11px] font-semibold text-slate-500">Цвета совпадают с карточкой ученика: жёлтый — в работе, зелёный — изучено, красный — нужен особый упор.</p>{notableLetters.length ? <div className="mt-3 flex flex-wrap gap-2">{notableLetters.map(item => { const meta = statusMeta[item.status as keyof typeof statusMeta] || statusMeta.working; return <span key={item.value} className={`rounded-xl border px-3 py-2 text-sm font-black ${meta.className}`} title={meta.label}>{item.value}</span>; })}</div> : <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">Пока нет отмеченных букв. Они появятся после завершённых уроков или ручной отметки в карточке ученика.</p>}</section><section><h3 className="text-sm font-black text-slate-800">Последние результаты</h3>{recentAttempts.length ? <div className="mt-3 space-y-2">{recentAttempts.map(attempt => <div key={attempt.id} className="flex items-center gap-3 rounded-2xl border border-pink-100 bg-pink-50/40 p-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-white text-base">🏅</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-black text-slate-800">{attempt.lessonTitle}</div><div className="mt-0.5 text-[10px] font-semibold text-slate-400">{new Date(attempt.completedAt).toLocaleDateString('ru-RU')}</div></div><div className="rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs font-black text-amber-700">⭐ {attempt.points}</div></div>)}</div> : <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">Ученик ещё не завершал уроки.</p>}</section></div> : <section className="mt-4"><h3 className="text-sm font-black text-slate-800">Комментарии учителя</h3><p className="mt-1 text-[11px] font-semibold text-slate-500">Заметки отображаются здесь только для чтения. Редактировать их можно в карточке ученика.</p><div className="mt-3 min-h-40 whitespace-pre-wrap rounded-2xl border border-violet-100 bg-violet-50/50 p-4 text-sm font-medium leading-relaxed text-slate-700">{student.teacherNotes?.trim() || 'Заметок пока нет.'}</div></section>}
    </aside>
  </div>;
}

type GameContentEditorProps = {
  game: GameLibraryItem;
  lesson: LessonData;
  onChange: React.Dispatch<React.SetStateAction<LessonData>>;
  onSave: () => void;
  onCancel: () => void;
};

function ReadAndChooseEditor({ config, onChange }: { config: Step14Config; onChange: (patch: Partial<Step14Config>) => void }) {
  const [error, setError] = useState('');
  const inputClass = 'mt-1 w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-pink-500';
  const updateTask = (id: string, patch: Partial<ReadAndChooseTask>) => onChange({ tasks: config.tasks.map(task => task.id === id ? { ...task, ...patch } : task) });
  const removeTask = (id: string) => onChange({ tasks: config.tasks.filter(task => task.id !== id) });
  const updateAnswers = (task: ReadAndChooseTask, answers: ReadAndChooseTask['answers']) => updateTask(task.id, { answers });
  const imageDataUrl = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Подойдут файлы JPG, PNG или WebP.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Каждое изображение должно быть меньше 12 МБ.');
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 800 / bitmap.width, 600 / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return canvas.toDataURL('image/jpeg', 0.84);
    } catch { throw new Error('Не удалось прочитать один из файлов изображения.'); }
  };
  const upload = async (task: ReadAndChooseTask, answerId: string, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await imageDataUrl(file);
      updateAnswers(task, task.answers.map(answer => answer.id === answerId ? { ...answer, imageDataUrl: dataUrl } : answer));
      setError('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось прочитать этот файл изображения.'); }
  };
  const uploadAll = async (task: ReadAndChooseTask, files?: FileList) => {
    const selected = Array.from(files || []);
    if (selected.length < 2) { setError('Выберите сразу от 2 до 6 картинок.'); return; }
    try {
      const dataUrls = await Promise.all(selected.slice(0, 6).map(imageDataUrl));
      updateAnswers(task, dataUrls.map((imageDataUrl, index) => ({ ...createReadAndChooseAnswer(index === 0), imageDataUrl })));
      setError(selected.length > 6 ? 'Загружены первые 6 картинок.' : '');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось прочитать картинки.'); }
  };
  const moveAnswer = (task: ReadAndChooseTask, sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const sourceIndex = task.answers.findIndex(answer => answer.id === sourceId);
    const targetIndex = task.answers.findIndex(answer => answer.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const answers = [...task.answers];
    const [answer] = answers.splice(sourceIndex, 1);
    answers.splice(targetIndex, 0, answer);
    updateAnswers(task, answers);
  };

  return <div className="space-y-3 rounded-2xl bg-pink-50/60 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-xs font-black text-pink-700">Задания «Прочитай и выбери»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">В каждом задании ребёнок читает одно предложение и выбирает одну картинку. Можно добавить от 2 до 6 вариантов.</p></div><button className={lightButton} onClick={() => onChange({ tasks: [...config.tasks, createReadAndChooseTask()] })}><Plus className="h-3.5 w-3.5" />Добавить задание</button></div>
    {config.tasks.map((task, taskIndex) => <div key={task.id} className="space-y-3 rounded-2xl border border-pink-100 bg-white p-3">
      <div className="flex items-center justify-between gap-2"><span className="text-xs font-black text-pink-700">Задание {taskIndex + 1}</span><button className="rounded-lg bg-rose-50 p-2 text-rose-500" title="Удалить задание" onClick={() => removeTask(task.id)}><Trash2 className="h-4 w-4" /></button></div>
      <label className="block text-[10px] font-bold text-slate-600">Предложение<textarea className={inputClass} rows={2} value={task.plainText} onChange={event => updateTask(task.id, { plainText: event.target.value })} placeholder="Например, Маша моет окно." /></label>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]"><label className="block text-[10px] font-bold text-slate-600">Вариант по слогам · можно править вручную<textarea className={inputClass} rows={2} value={task.syllabifiedText} onChange={event => updateTask(task.id, { syllabifiedText: event.target.value })} placeholder="Ма-ша мо-ет ок-но." /></label><div className="flex items-end"><button className={lightButton} onClick={() => updateTask(task.id, { syllabifiedText: syllabifyRussian(task.plainText) })}>✨ Сделать по слогам</button></div></div>
      <label className="block text-[10px] font-bold text-slate-600">Показывать ребёнку<select className={inputClass} value={task.displayMode} onChange={event => updateTask(task.id, { displayMode: event.target.value as ReadAndChooseTask['displayMode'] })}><option value="whole">Цельное предложение</option><option value="syllables">По слогам</option></select></label>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-pink-50 p-2"><label className={`${lightButton} cursor-pointer`}><Upload className="h-3.5 w-3.5" />Загрузить все картинки<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => { void uploadAll(task, event.target.files || undefined); event.currentTarget.value = ''; }} /></label><span className="text-[10px] font-semibold text-slate-500">Выберите 2–6 файлов — они сами заполнят карточки.</span></div>
      <p className="text-[10px] font-semibold text-slate-500">↕️ Перетаскивайте карточки, чтобы менять порядок ответов.</p>
      <div className="grid gap-2 sm:grid-cols-2">{task.answers.map((answer, answerIndex) => <div key={answer.id} draggable onDragStart={event => event.dataTransfer.setData('text/plain', answer.id)} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); moveAnswer(task, event.dataTransfer.getData('text/plain'), answer.id); }} className={`cursor-grab rounded-xl border p-2 active:cursor-grabbing ${answer.isCorrect ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-200 bg-slate-50'}`}><div className="flex items-center justify-between gap-2"><label className="inline-flex items-center gap-1 text-[10px] font-black text-slate-600"><input type="radio" checked={answer.isCorrect} onChange={() => updateAnswers(task, task.answers.map(item => ({ ...item, isCorrect: item.id === answer.id })))} />Правильная</label><button className="rounded-lg bg-rose-50 p-1.5 text-rose-500 disabled:opacity-30" disabled={task.answers.length <= 2} title="Удалить вариант" onClick={() => updateAnswers(task, task.answers.filter(item => item.id !== answer.id))}><X className="h-3.5 w-3.5" /></button></div><label className={`${lightButton} mt-2 w-full cursor-pointer justify-center`}><Upload className="h-3.5 w-3.5" />{answer.imageDataUrl ? 'Заменить картинку' : `Загрузить вариант ${answerIndex + 1}`}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => { void upload(task, answer.id, event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>{answer.imageDataUrl ? <img src={answer.imageDataUrl} alt={`Вариант ${answerIndex + 1}`} className="mt-2 h-28 w-full rounded-lg bg-white object-contain" /> : <div className="mt-2 flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white text-[10px] font-bold text-slate-400">Картинка не выбрана</div>}</div>)}</div>
      {task.answers.length < 6 && <button className={lightButton} onClick={() => updateAnswers(task, [...task.answers, createReadAndChooseAnswer(false)])}><Plus className="h-3.5 w-3.5" />Добавить вариант картинки</button>}
    </div>)}
    {!config.tasks.length && <p className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-500">Добавьте первое задание: предложение и минимум две картинки.</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-600">{error}</p>}
  </div>;
}

function SentencePictureMatchEditor({ config, onChange }: { config: Step16Config; onChange: (patch: Partial<Step16Config>) => void }) {
  const [error, setError] = useState('');
  const inputClass = 'mt-1 w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-pink-500';
  const updatePair = (id: string, patch: Partial<SentencePicturePair>) => onChange({ pairs: config.pairs.map(pair => pair.id === id ? { ...pair, ...patch } : pair) });
  const imageDataUrl = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Подойдут файлы JPG, PNG или WebP.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Каждое изображение должно быть меньше 12 МБ.');
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 800 / bitmap.width, 600 / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return canvas.toDataURL('image/jpeg', 0.84);
    } catch { throw new Error('Не удалось прочитать один из файлов изображения.'); }
  };
  const upload = async (pairId: string, file?: File) => {
    if (!file) return;
    try { updatePair(pairId, { imageDataUrl: await imageDataUrl(file) }); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось прочитать этот файл изображения.'); }
  };
  const uploadAll = async (files?: FileList) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    try {
      const dataUrls = await Promise.all(selected.slice(0, config.pairs.length).map(imageDataUrl));
      onChange({ pairs: config.pairs.map((pair, index) => dataUrls[index] ? { ...pair, imageDataUrl: dataUrls[index] } : pair) });
      setError(selected.length > config.pairs.length ? `Загружены первые ${config.pairs.length} картинок — по одной в каждую пару.` : '');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось прочитать картинки.'); }
  };
  return <div className="space-y-3 rounded-2xl bg-sky-50/70 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-xs font-black text-sky-800">Игра «Соедини картинку с предложением»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Ребёнок нажимает сначала предложение, затем подходящую картинку. Верные пары останутся соединёнными зелёной линией.</p></div><button className={lightButton} disabled={config.pairs.length >= 6} onClick={() => onChange({ pairs: [...config.pairs, createSentencePicturePair()] })}><Plus className="h-3.5 w-3.5" />Добавить пару</button></div>
    <label className="block text-[10px] font-bold text-slate-600">Показывать ребёнку<select className={inputClass} value={config.displayMode} onChange={event => onChange({ displayMode: event.target.value as Step16Config['displayMode'] })}><option value="whole">Предложения целиком</option><option value="syllables">Предложения по слогам</option></select></label>
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sky-100/70 p-2"><label className={`${lightButton} cursor-pointer`}><Upload className="h-3.5 w-3.5" />Загрузить все картинки<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => { void uploadAll(event.target.files || undefined); event.currentTarget.value = ''; }} /></label><span className="text-[10px] font-semibold text-slate-500">Картинки распределятся по парам по порядку.</span></div>
    {config.pairs.map((pair, index) => <div key={pair.id} className="space-y-3 rounded-2xl border border-sky-100 bg-white p-3"><div className="flex items-center justify-between gap-2"><span className="text-xs font-black text-sky-800">Пара {index + 1}</span><button className="rounded-lg bg-rose-50 p-2 text-rose-500 disabled:opacity-30" disabled={config.pairs.length <= 2} title="Удалить пару" onClick={() => onChange({ pairs: config.pairs.filter(item => item.id !== pair.id) })}><Trash2 className="h-4 w-4" /></button></div><label className="block text-[10px] font-bold text-slate-600">Предложение<textarea className={inputClass} rows={2} value={pair.plainText} onChange={event => updatePair(pair.id, { plainText: event.target.value })} placeholder="Например, Маша моет окно." /></label><div className="grid gap-2 sm:grid-cols-[1fr_auto]"><label className="block text-[10px] font-bold text-slate-600">Вариант по слогам · можно править вручную<textarea className={inputClass} rows={2} value={pair.syllabifiedText} onChange={event => updatePair(pair.id, { syllabifiedText: event.target.value })} placeholder="Ма-ша мо-ет ок-но." /></label><div className="flex items-end"><button className={lightButton} onClick={() => updatePair(pair.id, { syllabifiedText: syllabifyRussian(pair.plainText) })}>✨ Сделать по слогам</button></div></div><div className="flex flex-wrap items-center gap-2"><label className={`${lightButton} cursor-pointer`}><Upload className="h-3.5 w-3.5" />{pair.imageDataUrl ? 'Заменить картинку' : 'Загрузить картинку'}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => { void upload(pair.id, event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>{pair.imageDataUrl && <button className="rounded-lg bg-rose-50 px-2 py-2 text-[10px] font-black text-rose-600" onClick={() => updatePair(pair.id, { imageDataUrl: '' })}>Убрать картинку</button>}</div>{pair.imageDataUrl ? <img src={pair.imageDataUrl} alt={`Картинка к паре ${index + 1}`} className="h-36 w-full rounded-xl border border-slate-100 bg-slate-50 object-contain" /> : <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-400">Картинка не выбрана</div>}</div>)}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-600">{error}</p>}
  </div>;
}

function WordSearchEditor({ config, onChange }: { config: Step17Config; onChange: (patch: Partial<Step17Config>) => void }) {
  const [error, setError] = useState('');
  const inputClass = 'mt-1 w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-pink-500';
  const regenerate = () => {
    const result = generateWordSearch(config);
    if (result.error || !result.grid || !result.words) { setError(result.error || 'Не удалось создать поле.'); return; }
    onChange({ words: result.words, grid: result.grid }); setError('');
  };
  const resize = (key: 'rows' | 'columns', value: number) => {
    const next = { ...config, [key]: Math.max(5, Math.min(14, value)), grid: [] };
    onChange({ [key]: next[key], grid: [] });
  };
  const updateWord = (id: string, patch: Partial<WordSearchWord>) => onChange({ words: config.words.map(word => word.id === id ? { ...word, ...patch } : word) });
  const moveWord = (id: string, patch: Partial<WordSearchWord>) => {
    const words = config.words.map(word => word.id === id ? { ...word, ...patch } : word);
    const blank = Array.from({ length: config.rows }, () => Array.from({ length: config.columns }, () => ''));
    const issue = validateWordSearch({ ...config, words, grid: blank });
    if (issue) { setError(issue); return; }
    onChange({ words, grid: placeWordsOnGrid({ ...config, words }) }); setError('');
  };
  const updateCell = (row: number, column: number, value: string) => {
    const grid = Array.from({ length: config.rows }, (_, rowIndex) => Array.from({ length: config.columns }, (_, columnIndex) => config.grid[rowIndex]?.[columnIndex] || '').map((cell, cellColumn) => rowIndex === row && cellColumn === column ? value.slice(-1) : cell));
    onChange({ grid });
  };
  const configError = config.grid.length ? validateWordSearch(config) : '';
  return <div className="space-y-3 rounded-2xl bg-amber-50/70 p-4">
    <div><h3 className="text-xs font-black text-amber-800">Игра «Найди слова»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Слова в поле идут только слева направо или сверху вниз. Ребёнок проведёт по найденному слову мышью или пальцем.</p></div>
    <div className="grid gap-3 sm:grid-cols-3"><label className="block text-[10px] font-bold text-slate-600">Строки<input type="number" min={5} max={14} className={inputClass} value={config.rows} onChange={event => resize('rows', Number(event.target.value) || 5)} /></label><label className="block text-[10px] font-bold text-slate-600">Столбцы<input type="number" min={5} max={14} className={inputClass} value={config.columns} onChange={event => resize('columns', Number(event.target.value) || 5)} /></label><label className="flex items-end gap-2 pb-2 text-[10px] font-black text-slate-600"><input type="checkbox" checked={config.showWordList} onChange={event => onChange({ showWordList: event.target.checked })} />Показывать список слов</label></div>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] font-bold text-slate-600">Слова для поиска · {config.words.length} из 8</span><div className="flex gap-2"><button className={lightButton} onClick={regenerate}>✨ Сгенерировать поле</button><button className={lightButton} disabled={config.words.length >= 8} onClick={() => onChange({ words: [...config.words, createWordSearchWord()] })}><Plus className="h-3.5 w-3.5" />Добавить слово</button></div></div>
    <div className="space-y-2">{config.words.map((word, index) => <div key={word.id} className="grid gap-2 rounded-xl border border-amber-100 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_92px_72px_72px_auto]"><label className="text-[10px] font-bold text-slate-600">Слово {index + 1}<input className={inputClass} value={word.text} onChange={event => updateWord(word.id, { text: event.target.value })} placeholder="Например, КОТ" /></label><label className="text-[10px] font-bold text-slate-600">Направление<select className={inputClass} value={word.direction} onChange={event => moveWord(word.id, { direction: event.target.value as WordSearchWord['direction'] })}><option value="horizontal">→ Горизонталь</option><option value="vertical">↓ Вертикаль</option></select></label><label className="text-[10px] font-bold text-slate-600">Строка<input type="number" min={1} max={config.rows} className={inputClass} value={word.row + 1} onChange={event => moveWord(word.id, { row: Math.max(0, Number(event.target.value) - 1) })} /></label><label className="text-[10px] font-bold text-slate-600">Столбец<input type="number" min={1} max={config.columns} className={inputClass} value={word.column + 1} onChange={event => moveWord(word.id, { column: Math.max(0, Number(event.target.value) - 1) })} /></label><button className="self-end rounded-lg bg-rose-50 p-2 text-rose-500 disabled:opacity-30" disabled={config.words.length <= 2} title="Удалить слово" onClick={() => onChange({ words: config.words.filter(item => item.id !== word.id), grid: [] })}><Trash2 className="h-4 w-4" /></button></div>)}</div>
    {config.grid.length === config.rows && <details className="rounded-xl border border-amber-200 bg-white p-3"><summary className="cursor-pointer text-[10px] font-black text-amber-800">✏️ Изменить отдельные буквы в поле</summary><p className="mt-1 text-[10px] font-semibold text-slate-500">Не меняйте буквы самих слов: редактор предупредит, если слово сломано.</p><div className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${config.columns}, minmax(0, 1fr))` }}>{Array.from({ length: config.rows }, (_, row) => Array.from({ length: config.columns }, (_, column) => <input key={`${row}-${column}`} maxLength={1} value={config.grid[row]?.[column] || ''} onChange={event => updateCell(row, column, event.target.value)} className="aspect-square min-w-0 rounded border border-amber-100 bg-amber-50 text-center text-xs font-black outline-none focus:border-pink-500" aria-label={`Буква ${row + 1}, ${column + 1}`} />))}</div></details>}
    {(error || configError) && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-600">{error || configError}</p>}
    {!config.grid.length && <p className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-500">Введите слова и нажмите «Сгенерировать поле».</p>}
  </div>;
}

function GameContentEditor({ game, lesson, onChange, onSave, onCancel }: GameContentEditorProps) {
  const [imageError, setImageError] = useState('');
  const [warmupUpload, setWarmupUpload] = useState<{ name: string; progress: number } | null>(null);
  const [activeTextPageId, setActiveTextPageId] = useState(() => lesson.step7.pages[0]?.id || '');
  const [emojiPickerCardId, setEmojiPickerCardId] = useState<string | null>(null);
  const [emojiSearch, setEmojiSearch] = useState('');
  const [readingCardImagePool, setReadingCardImagePool] = useState<string[]>([]);
  const [fallingSyllableDraft, setFallingSyllableDraft] = useState(() => lesson.step2.syllables.join(', '));
  const [speedSyllableDraft, setSpeedSyllableDraft] = useState(() => lesson.step11.syllables.join(', '));
  const stepKey = game.stepKey;
  const activeTextPage = lesson.step7.pages.find(page => page.id === activeTextPageId) || lesson.step7.pages[0];
  const updateConfig = (patch: Record<string, unknown>) => onChange(previous => {
    const next = cloneLesson(previous);
    Object.assign(next, { [stepKey]: { ...next[stepKey], ...patch } });
    return next;
  });
  const updateStep1PaletteSyllable = (index: number, value: string) => {
    const syllable = value;
    const palette = lesson.step1.palette.map((item, itemIndex) => itemIndex === index ? { ...item, syllable } : item);
    const syllables = palette.map(item => item.syllable.trim()).filter(Boolean);
    const totalCells = (lesson.step1.gridRows || 4) * (lesson.step1.gridCols || 4);
    updateConfig({
      palette,
      cells: syllables.length ? autoGenerateSyllableGrid(totalCells, syllables) : [],
    });
  };
  const updateWord = (index: number, patch: Record<string, string>) => {
    const words = lesson.step5.words.map((word, wordIndex) => wordIndex === index ? { ...word, ...patch } : word);
    updateConfig({ words });
  };
  const updateCard = (index: number, patch: Record<string, unknown>) => {
    const cards = lesson.step6.cards.map((card, cardIndex) => cardIndex === index ? { ...card, ...patch } : card);
    updateConfig({ cards });
  };
  const updateTextPage = (pageId: string, patch: Partial<ReadingTextPage>) => {
    updateConfig({ pages: lesson.step7.pages.map(page => page.id === pageId ? { ...page, ...patch } : page) });
  };
  useEffect(() => {
    if (stepKey !== 'step7' || !activeTextPage) return;
    const generated = syllabifyRussian(activeTextPage.plainText);
    if (generated !== activeTextPage.syllabifiedText) updateTextPage(activeTextPage.id, { syllabifiedText: generated });
  }, [stepKey, activeTextPage?.id, activeTextPage?.plainText]);
  useEffect(() => {
    if (!lesson.step7.pages.some(page => page.id === activeTextPageId)) setActiveTextPageId(lesson.step7.pages[0]?.id || '');
  }, [lesson.step7.pages, activeTextPageId]);
  useEffect(() => {
    if (stepKey === 'step2') setFallingSyllableDraft(lesson.step2.syllables.join(', '));
  }, [stepKey, lesson.step2.syllables.join(', ')]);
  useEffect(() => {
    if (stepKey === 'step11') setSpeedSyllableDraft(lesson.step11.syllables.join(', '));
  }, [stepKey, lesson.step11.syllables.join(', ')]);
  const inputClass = 'mt-1 w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-pink-500';
  const handleImageUpload = async (pageId: string, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setImageError('Выберите файл изображения.'); return; }
    if (file.size > 12 * 1024 * 1024) { setImageError('Изображение должно быть меньше 12 МБ.'); return; }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / bitmap.width, 800 / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      updateTextPage(pageId, { imageDataUrl: canvas.toDataURL('image/jpeg', 0.84) });
      setImageError('');
    } catch { setImageError('Не удалось прочитать этот файл изображения.'); }
  };
  const handleMemoryImageUpload = async (pairId: string, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setImageError('Выберите файл изображения.'); return; }
    if (file.size > 12 * 1024 * 1024) { setImageError('Изображение должно быть меньше 12 МБ.'); return; }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 600 / bitmap.width, 600 / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      updateConfig({ pairs: lesson.step9.pairs.map(pair => pair.id === pairId ? { ...pair, imageDataUrl: canvas.toDataURL('image/jpeg', 0.84) } : pair) });
      setImageError('');
    } catch { setImageError('Не удалось прочитать этот файл изображения.'); }
  };
  const handleReadingCardImageUpload = async (cardId: string, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setImageError('Выберите файл изображения.'); return; }
    if (file.size > 12 * 1024 * 1024) { setImageError('Изображение должно быть меньше 12 МБ.'); return; }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 600 / bitmap.width, 600 / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      updateConfig({ cards: lesson.step6.cards.map(card => card.id === cardId ? { ...card, imageDataUrl: canvas.toDataURL('image/jpeg', 0.84) } : card) });
      setImageError('');
    } catch { setImageError('Не удалось прочитать этот файл изображения.'); }
  };
  const compressReadingCardImage = async (file: File) => {
    if (!file.type.startsWith('image/')) throw new Error('not-image');
    if (file.size > 12 * 1024 * 1024) throw new Error('too-large');
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 600 / bitmap.width, 600 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.84);
  };
  const handleReadingCardImageBatch = async (files?: FileList | null) => {
    if (!files?.length) return;
    try {
      const images = await Promise.all([...files].map(compressReadingCardImage));
      setReadingCardImagePool(current => [...current, ...images]);
      setImageError('');
    } catch (error) {
      setImageError(error instanceof Error && error.message === 'too-large' ? 'Каждая картинка должна быть меньше 12 МБ.' : 'Выберите изображения в поддерживаемом формате.');
    }
  };
  const handleWarmupVideoUpload = async (file?: File) => {
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) { setImageError('Подойдут видео в формате MP4 или WebM.'); return; }
    if (file.size > MAX_WARMUP_VIDEO_BYTES) { setImageError('Видео должно быть не больше 50 МБ.'); return; }
    setImageError('');
    setWarmupUpload({ name: file.name, progress: 0 });
    try {
      const videoDataUrl = await uploadWarmupVideo(file, (loaded, total) => {
        setWarmupUpload({ name: file.name, progress: total ? Math.round((loaded / total) * 100) : 0 });
      });
      updateConfig({ videoDataUrl, videoName: file.name });
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'Не удалось загрузить видео.');
    } finally {
      setWarmupUpload(null);
    }
  };
  const preview = stepKey === 'step13'
    ? <div className="w-full max-w-sm space-y-2">{lesson.step13.imageDataUrl ? <img src={lesson.step13.imageDataUrl} alt="Раскраска" className="mx-auto max-h-56 rounded-xl bg-white object-contain" /> : <p className="rounded-xl bg-white p-4 text-xs text-slate-500">Загрузите раскраску</p>}<p className="rounded-xl bg-violet-50 p-3 text-sm font-bold">{lesson.step13.sentences.find(sentence => sentence.trim()) || 'Здесь появится текст под раскраской'}</p></div>
    : stepKey === 'step14'
      ? (() => { const task = lesson.step14.tasks[0]; const text = task?.displayMode === 'syllables' ? task.syllabifiedText || task.plainText : task?.plainText; return <div className="w-full max-w-sm space-y-2"><p className="rounded-xl border-2 border-slate-200 bg-white p-3 text-center text-sm font-black">{text || 'Здесь появится предложение'}</p><div className="grid grid-cols-2 gap-2">{(task?.answers || []).slice(0, 4).map((answer, index) => <div key={answer.id} className={`h-20 rounded-xl border p-1 ${answer.isCorrect ? 'border-emerald-400 bg-emerald-50' : 'border-pink-100 bg-white'}`}>{answer.imageDataUrl ? <img src={answer.imageDataUrl} alt={`Вариант ${index + 1}`} className="h-full w-full object-contain" /> : <span className="flex h-full items-center justify-center text-[10px] font-bold text-slate-400">Картинка {index + 1}</span>}</div>)}</div></div>; })()
      : stepKey === 'step15'
        ? <div className="w-full max-w-sm rounded-2xl border-2 border-pink-200 bg-slate-950 p-2">{lesson.step15.videoDataUrl ? <video src={lesson.step15.videoDataUrl} controls className="w-full rounded-xl" /> : <p className="rounded-xl bg-slate-900 p-8 text-center text-xs font-bold text-white/70">Загрузите видео для разминки</p>}</div>
        : stepKey === 'step16'
          ? <div className="grid w-full max-w-sm grid-cols-2 gap-3"><div className="space-y-2">{lesson.step16.pairs.slice(0, 3).map((pair, index) => <p key={pair.id} className="rounded-xl border border-sky-200 bg-white p-2 text-xs font-black">{index + 1}. {lesson.step16.displayMode === 'syllables' ? pair.syllabifiedText || pair.plainText : pair.plainText || 'Предложение'}</p>)}</div><div className="space-y-2">{lesson.step16.pairs.slice(0, 3).map((pair, index) => <div key={pair.id} className="h-14 rounded-xl border border-sky-200 bg-white p-1">{pair.imageDataUrl ? <img src={pair.imageDataUrl} alt={`Картинка ${index + 1}`} className="h-full w-full object-contain" /> : <span className="flex h-full items-center justify-center text-[9px] font-bold text-slate-400">Картинка</span>}</div>)}</div></div>
          : stepKey === 'step17'
            ? <div className="w-full max-w-xs rounded-2xl border border-amber-200 bg-amber-50 p-2"><div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${lesson.step17.columns}, minmax(0, 1fr))` }}>{lesson.step17.grid.length ? lesson.step17.grid.flatMap((row, rowIndex) => row.map((letter, columnIndex) => <span key={`${rowIndex}-${columnIndex}`} className="flex aspect-square items-center justify-center rounded bg-white text-[10px] font-black text-slate-700">{letter}</span>)) : <span className="col-span-full p-5 text-center text-xs font-bold text-slate-400">Сгенерируйте поле</span>}</div></div>
    : stepKey === 'step3'
    ? <div className="grid max-w-xs gap-1.5" style={{ gridTemplateColumns: `repeat(${lesson.step3.gridCols}, minmax(0, 1fr))` }}>{lesson.step3.cells.flatMap((row, rowIndex) => row.map((letter, columnIndex) => <span key={`${rowIndex}-${columnIndex}`} className="flex aspect-square items-center justify-center rounded-lg border border-pink-200 bg-white text-xs font-black text-pink-700">{letter}</span>))}</div>
    : stepKey === 'step8'
      ? <div className="grid max-w-xs grid-cols-3 gap-1.5">{lesson.step8.words.map((word, index) => <span key={`${word}-${index}`} className="rounded-lg border border-amber-300 bg-amber-100 px-2 py-3 text-center text-xs font-black text-amber-900">?</span>)}</div>
      : stepKey === 'step9'
        ? <div className="grid max-w-xs grid-cols-3 gap-2">{lesson.step9.pairs.slice(0, 4).flatMap(pair => [0, 1].map(copy => <span key={`${pair.id}-${copy}`} className="flex min-h-16 items-center justify-center rounded-xl border border-violet-200 bg-white text-center text-xl">{lesson.step9.mode === 'word-picture' ? pair.imageDataUrl ? <img src={pair.imageDataUrl} alt="" className="h-12 w-12 rounded object-cover" /> : pair.emoji || emojiForWord(pair.word || pair.first) : pair.first}</span>))}</div>
        : stepKey === 'step6'
          ? <div className="flex flex-wrap gap-2">{lesson.step6.cards.slice(0, 4).map(card => <span key={card.id} className="inline-flex items-center gap-1 rounded-xl border border-pink-200 bg-white px-3 py-2 text-center text-xs font-black">{card.imageDataUrl ? <img src={card.imageDataUrl} alt="" className="h-7 w-7 rounded-lg object-contain" /> : <span className="text-lg">{card.icon}</span>}{card.displayWord}</span>)}</div>
          : stepKey === 'step10'
            ? <div className="rounded-2xl border-2 border-sky-200 bg-white p-4 text-center"><div className="text-3xl">🫙</div><div className="mt-2 text-xs font-black text-sky-700">Ищем: {(lesson.step10.targetLetters?.length ? lesson.step10.targetLetters : [lesson.step10.targetLetter]).join(', ')}</div></div>
            : stepKey === 'step11'
              ? <div className="w-full rounded-2xl border-2 border-violet-200 bg-violet-50 p-4 text-center"><div className="text-[10px] font-black text-slate-500">ИЩЕМ СЛОГ</div><div className="mt-1 text-3xl font-black text-violet-700">{lesson.step11.syllables[0] || 'СЛОГ'}</div><div className="mt-3 grid grid-cols-3 gap-1.5">{lesson.step11.syllables.slice(0, 6).map((syllable, index) => <span key={`${syllable}-${index}`} className="rounded-lg bg-white px-2 py-2 text-xs font-black text-slate-700">{syllable}</span>)}</div></div>
              : stepKey === 'step12'
                ? <div className="relative h-72 w-44 overflow-hidden rounded-2xl bg-slate-950" style={{ background: 'radial-gradient(circle at 50% 15%, #1d3569, #050917 68%)' }}><span className="absolute left-4 top-5 h-2 w-2 rounded-full bg-white/80" /><span className="absolute right-6 top-16 h-1.5 w-1.5 rounded-full bg-white/75" /><span className="absolute bottom-16 left-8 h-1 w-1 rounded-full bg-white/70" /><img src={`${import.meta.env.BASE_URL}games/rocket-syllables.png`} alt="" className="absolute left-1/2 top-3 w-40 -translate-x-1/2 drop-shadow-lg" /><div className="absolute left-1/2 top-[27%] flex h-[26%] w-[1.3ch] -translate-x-1/2 flex-col items-start justify-around text-[10px] font-black leading-none text-slate-800">{(lesson.step12.stages[0] || lesson.step12.vowels).slice(0, 10).map((word, index) => <span key={`${word}-${index}`} className="block w-full truncate text-left">{word}</span>)}</div></div>
            : <div className="rounded-2xl border border-pink-200 bg-white p-4 text-center text-sm font-black text-pink-700">{lesson[stepKey].instruction}</div>;

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 md:p-6" onMouseDown={event => { if (event.target === event.currentTarget) onCancel(); }}>
    <section className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-pink-200 bg-white shadow-2xl">
      <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-pink-500 to-purple-600 px-5 py-4 text-white"><div><div className="text-[10px] font-black uppercase tracking-[.18em] text-pink-100">Игра в создаваемом уроке</div><h2 className="mt-1 text-lg font-black">{game.emoji} Настройка задания</h2><p className="text-xs font-semibold text-white/80">Изменения относятся только к этому уроку.</p></div><button onClick={onCancel} className="rounded-xl bg-white/20 p-2 text-white hover:bg-white/30" aria-label="Закрыть редактор"><X className="h-4 w-4" /></button></header>
      <div className="space-y-4 overflow-y-auto p-5">
        <label className="block text-[11px] font-black text-slate-600">Заголовок игры<input className={inputClass} value={lesson[stepKey].title} onChange={event => updateConfig({ title: event.target.value })} /></label>
        <label className="block text-[11px] font-black text-slate-600">Инструкция для ученика<textarea className={inputClass} rows={2} value={lesson[stepKey].instruction} onChange={event => updateConfig({ instruction: event.target.value })} /></label>

        {stepKey === 'step18' && <div className="rounded-2xl bg-pink-50 p-4"><label className="block text-sm font-bold text-slate-700">Буква для аппликации<select className={inputClass} value={lesson.step18.targetLetter || ''} onChange={event => updateConfig({ targetLetter: event.target.value })}><option value="">Буква урока{lesson.targetLetter ? ` (${lesson.targetLetter.toLocaleUpperCase('ru-RU')})` : ''}</option><option value="А">А — арбуз</option><option value="Б">Б — бабочка</option><option value="В">В — верблюд</option><option value="Г">Г — гусь</option><option value="Д">Д — динозавр</option><option value="Е">Е — енот</option><option value="Ё">Ё — ёж</option><option value="Ж">Ж — жук</option><option value="З">З — змея</option><option value="И">И — игуана</option><option value="Й">Й — йети</option><option value="К">К — кот</option><option value="Л">Л — лев</option><option value="М">М — медведь</option><option value="Н">Н — носорог</option><option value="О">О — осьминог</option><option value="П">П — пингвин</option><option value="Р">Р — ракета</option><option value="С">С — сова</option><option value="Т">Т — тигр</option><option value="У">У — улитка</option><option value="Ф">Ф — фламинго</option><option value="Х">Х — хамелеон</option><option value="Ц">Ц — цыплёнок</option><option value="Ч">Ч — черепаха</option><option value="Ш">Ш — шмель</option><option value="Щ">Щ — щенок</option><option value="Ъ">Ъ — въезд</option><option value="Ы">Ы — сыр</option><option value="Ь">Ь — конь</option><option value="Э">Э — экскаватор</option><option value="Ю">Ю — юла</option><option value="Я">Я — яблоко</option></select></label><p className="mt-2 text-xs text-slate-600">В игре ученик увидит выбранную букву. Готовы аппликации для всех букв от А до Я.</p></div>}

        {stepKey === 'step1' && <div className="space-y-3 rounded-2xl bg-pink-50/60 p-4"><h3 className="text-xs font-black text-pink-700">Слоги и образцы</h3><p className="text-[10px] font-semibold text-slate-500">Заполните образцы — карточки появятся сами и будут состоять только из этих слогов.</p><label className="block text-[11px] font-bold text-slate-600">Карточки · создаются автоматически<textarea readOnly className={`${inputClass} cursor-default bg-slate-50 text-slate-500`} rows={2} value={lesson.step1.cells.join(', ')} /></label><div className="grid gap-2 sm:grid-cols-2">{lesson.step1.palette.map((item, index) => <label key={item.id} className="text-[10px] font-bold text-slate-500">Образец {index + 1}<input className={inputClass} value={item.syllable} onChange={event => updateStep1PaletteSyllable(index, event.target.value)} /></label>)}</div></div>}

        {stepKey === 'step2' && (() => {
          const targetCount = Math.max(1, Math.min(16, lesson.step2.targetCatchCount || 1));
          const parseSyllables = (value: string) => value.split(/[,;\s]+/).map(item => item.trim()).filter(Boolean);
          const syncSyllableDraft = (value: string) => {
            const syllables = parseSyllables(value);
            setFallingSyllableDraft(value);
            updateConfig({ syllables, targetCatchCount: Math.max(1, syllables.length) });
          };
          const addSyllableSeparator = (event?: React.KeyboardEvent<HTMLInputElement>) => {
            event?.preventDefault();
            const input = event?.currentTarget;
            const start = input?.selectionStart ?? fallingSyllableDraft.length;
            const end = input?.selectionEnd ?? start;
            const before = fallingSyllableDraft.slice(0, start).replace(/[\s,;]+$/, '');
            const after = fallingSyllableDraft.slice(end).replace(/^[\s,;]+/, '');
            if (!before) return;
            const next = `${before}, ${after}`;
            syncSyllableDraft(next);
            window.requestAnimationFrame(() => input?.setSelectionRange(before.length + 2, before.length + 2));
          };
          const regenerate = () => {
            const syllables = generateSyllablesPreservingCase(lesson.step2.practiceLetters || '', targetCount);
            setFallingSyllableDraft(syllables.join(', '));
            updateConfig({ syllables, targetCatchCount: targetCount });
          };
          return <div className="space-y-3 rounded-2xl bg-pink-50/60 p-4"><div><h3 className="text-xs font-black text-pink-700">Настройки игры «Поймай слоги»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Введите количество, затем нажмите «Сгенерировать слоги» — в игре будет ровно столько слогов.</p></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-[11px] font-bold text-slate-600">Буквы и сочетания для слогов<input className={inputClass} value={lesson.step2.practiceLetters || ''} onChange={event => updateConfig({ practiceLetters: event.target.value })} placeholder="Например, ПР, АО или Т, В, АО" /><span className="mt-1 block text-[10px] font-semibold text-slate-400">То, что написано без пробела или запятой, остаётся цельным: «ПР» → «ПРА», «ПРО»; «АО» → «ТАО», «ВАО».</span></label><label className="text-[11px] font-bold text-slate-600">Сколько слогов сгенерировать<input type="number" min={1} max={16} className={inputClass} value={targetCount} onChange={event => updateConfig({ targetCatchCount: Math.max(1, Math.min(16, Number(event.target.value) || 1)) })} /></label><div className="flex items-end"><button className={lightButton} onClick={regenerate}>✨ Сгенерировать слоги</button></div><label className="text-[11px] font-bold text-slate-600">Скорость<select className={inputClass} value={lesson.step2.speed} onChange={event => updateConfig({ speed: event.target.value })}><option value="slow">Медленно</option><option value="medium">Спокойно</option><option value="fast">Быстрее</option></select></label></div><label className="block rounded-xl bg-white p-3 text-[11px] font-bold text-slate-600">Слоги для ловли · {lesson.step2.syllables.length}<input className={inputClass} value={fallingSyllableDraft} onKeyDown={event => { if (event.key === ' ') addSyllableSeparator(event); }} onChange={event => syncSyllableDraft(event.target.value)} placeholder="Например, МА, МО, МУ" /><span className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-400">Пробел после слога добавляет одну запятую для следующего.<button type="button" className="font-black text-pink-700 hover:underline" onClick={() => addSyllableSeparator()}>+ Добавить слог</button></span></label></div>;
        })()}

        {stepKey === 'step3' && (() => { const letters = [...new Set((lesson.step3.targetLetters?.length ? lesson.step3.targetLetters : [lesson.step3.targetLetter]).map(letter => letter.trim()).filter(Boolean))].slice(0, 2); const setLetters = (next: string[]) => { const targetLetters = [...new Set(next.map(letter => letter.match(/[А-Яа-яЁё]/)?.[0] || '').filter(Boolean))].slice(0, 2); updateConfig({ targetLetter: targetLetters[0] || '', targetLetters, mascot: mascotForLetters(targetLetters.join('')) }); }; return <div className="space-y-3 rounded-2xl bg-pink-50/60 p-4"><div className="grid gap-3 sm:grid-cols-2"><label className="text-[11px] font-bold text-slate-600">Буква 1 · своя клетка<input maxLength={1} className={inputClass} value={letters[0] || ''} onChange={event => setLetters([event.target.value, letters[1] || ''])} placeholder="Например, М" /></label>{letters.length > 1 ? <label className="text-[11px] font-bold text-slate-600">Буква 2 · отдельные клетки<input maxLength={1} className={inputClass} value={letters[1]} onChange={event => setLetters([letters[0] || '', event.target.value])} placeholder="Например, А" /></label> : <div className="flex items-end"><button className={lightButton} onClick={() => setLetters([letters[0] || lesson.step3.targetLetter || 'А', (letters[0] || lesson.step3.targetLetter).toLocaleUpperCase('ru-RU') === 'А' ? 'О' : 'А'])}><Plus className="h-3.5 w-3.5" />Добавить букву</button></div>}<label className="text-[11px] font-bold text-slate-600">Герой-талисман<input className={inputClass} value={lesson.step3.mascot} onChange={event => updateConfig({ mascot: event.target.value })} /></label>{letters.length > 1 && <div className="flex items-end"><button className={lightButton} onClick={() => setLetters([letters[0]])}><X className="h-3.5 w-3.5" />Убрать вторую</button></div>}</div><div className="flex flex-wrap items-center gap-2"><button className={lightButton} onClick={() => { const pathLetters = letters.length ? letters : [lesson.step3.targetLetter || 'А']; updateConfig({ cells: autoGenerateMazeGrid(lesson.step3.gridRows, lesson.step3.gridCols, pathLetters), mascot: mascotForLetters(pathLetters.join('')) }); }}>✨ Сгенерировать лабиринт</button><span className="text-[10px] font-semibold text-slate-500">Каждая буква стоит в своих клетках; при двух буквах они чередуются на дорожке.</span></div><div className="grid max-w-xs gap-1.5 rounded-xl border border-pink-200 bg-white p-2" style={{ gridTemplateColumns: `repeat(${lesson.step3.gridCols}, minmax(0, 1fr))` }}>{lesson.step3.cells.flatMap((row, rowIndex) => row.map((letter, columnIndex) => <span key={`${rowIndex}-${columnIndex}`} className={`flex aspect-square items-center justify-center rounded-md text-xs font-black ${letter.toLocaleUpperCase('ru-RU') === letters[0]?.toLocaleUpperCase('ru-RU') ? 'bg-sky-100 text-sky-700' : letter.toLocaleUpperCase('ru-RU') === letters[1]?.toLocaleUpperCase('ru-RU') ? 'bg-emerald-100 text-emerald-700' : 'bg-pink-50 text-pink-700'}`}>{letter}</span>))}</div></div>; })()}

        {stepKey === 'step4' && <DrawingPagesEditor config={lesson.step4} onChange={drawingPages => updateConfig({ drawingPages })} onLayoutChange={drawingLayout => updateConfig({ drawingLayout })} />}

        {stepKey === 'step5' && <div className="space-y-2 rounded-2xl bg-pink-50/60 p-4"><div className="flex items-center justify-between"><h3 className="text-xs font-black text-pink-700">Слова и пропущенные буквы</h3><button className={lightButton} onClick={() => updateConfig({ words: [...lesson.step5.words, { id: `w_${crypto.randomUUID()}`, before: 'СА', missing: lesson.step5.targetLetter || 'А', after: '', fullWord: `СА${lesson.step5.targetLetter || 'А'}` }] })}><Plus className="h-3.5 w-3.5" />Добавить слово</button></div>{lesson.step5.words.map((word, index) => <div key={word.id} className="grid grid-cols-[1fr_70px_1fr_auto] items-end gap-2"><label className="text-[10px] font-bold text-slate-500">Начало<input className={inputClass} value={word.before} onChange={event => updateWord(index, { before: event.target.value })} /></label><label className="text-[10px] font-bold text-pink-600">Буква<input className={inputClass} maxLength={1} value={word.missing} onChange={event => updateWord(index, { missing: event.target.value })} /></label><label className="text-[10px] font-bold text-slate-500">Конец<input className={inputClass} value={word.after} onChange={event => updateWord(index, { after: event.target.value })} /></label><button className="mb-0.5 rounded-lg bg-rose-50 p-2 text-rose-500" title="Удалить слово" onClick={() => updateConfig({ words: lesson.step5.words.filter((_, wordIndex) => wordIndex !== index) })}><Trash2 className="h-4 w-4" /></button></div>)}</div>}

        {stepKey === 'step6' && <div className="space-y-3 rounded-2xl bg-pink-50/60 p-4">
          <div className="flex items-center justify-between gap-2"><div><h3 className="text-xs font-black text-pink-700">Карточки для чтения</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Значок подбирается сам по слову. Нажмите на него, чтобы выбрать другой, или загрузите картинки пачкой и перетащите их к словам.</p></div><button className={lightButton} onClick={() => updateConfig({ cards: [...lesson.step6.cards, { id: `c_${crypto.randomUUID()}`, icon: '🌟', displayWord: 'Новое слово', speakWord: 'Новое слово' }] })}><Plus className="h-3.5 w-3.5" />Добавить карточку</button></div>
          <label className="block text-[11px] font-bold text-slate-600">Показывать все слова<select className={inputClass} value={lesson.step6.displayMode || 'syllables'} onChange={event => updateConfig({ displayMode: event.target.value as 'whole' | 'syllables' })}><option value="syllables">По слогам</option><option value="whole">Целым словом</option></select></label>
          <div className="rounded-xl border border-dashed border-violet-300 bg-violet-50/70 p-3"><label className="cursor-pointer text-[11px] font-black text-violet-700 hover:underline">🖼️ Загрузить несколько картинок<input type="file" accept="image/*" multiple className="hidden" onChange={event => { void handleReadingCardImageBatch(event.target.files); event.currentTarget.value = ''; }} /></label><p className="mt-1 text-[10px] font-semibold text-slate-500">После загрузки перетащите картинку из лотка на нужное слово.</p>{readingCardImagePool.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{readingCardImagePool.map((image, imageIndex) => <img key={`${image.slice(-24)}-${imageIndex}`} draggable src={image} alt={`Картинка ${imageIndex + 1}`} title="Перетащите к слову" onDragStart={event => event.dataTransfer.setData('text/plain', image)} className="h-14 w-14 cursor-grab rounded-lg border border-violet-200 bg-white object-contain p-1 active:cursor-grabbing" />)}</div>}</div>
          {lesson.step6.cards.map((card, index) => {
            const word = card.displayWord || card.speakWord;
            const suggestedEmoji = emojiOptionsForWord(word);
            const search = emojiSearch.trim().toLocaleLowerCase('ru-RU');
            const catalog = standardEmojiOptions.filter(([, label]) => !search || label.includes(search)).slice(0, 96);
            const selectEmoji = (emoji: string) => { updateCard(index, { icon: emoji, imageDataUrl: undefined }); setEmojiPickerCardId(null); setEmojiSearch(''); };
            return <div key={card.id} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const image = event.dataTransfer.getData('text/plain'); if (!image.startsWith('data:image/')) return; updateCard(index, { imageDataUrl: image }); setReadingCardImagePool(current => current.filter(item => item !== image)); }} className="grid gap-2 rounded-xl bg-white p-2 ring-1 ring-transparent transition hover:ring-violet-200 sm:grid-cols-[76px_1fr_auto]">
              <div className="relative"><span className="text-[10px] font-bold text-slate-500">Значок</span><button type="button" title="Выбрать эмодзи" onClick={() => { setEmojiPickerCardId(current => current === card.id ? null : card.id); setEmojiSearch(''); }} className="mt-1 flex h-11 w-full items-center justify-center overflow-hidden rounded-xl border border-pink-200 bg-pink-50 text-2xl">{card.imageDataUrl ? <img src={card.imageDataUrl} alt="Загруженная картинка" className="h-full w-full object-contain" /> : card.icon || emojiForWord(word)}</button>{emojiPickerCardId === card.id && <div className="absolute left-0 z-20 mt-1 w-72 rounded-xl border border-pink-200 bg-white p-2 shadow-xl"><p className="px-1 text-[10px] font-black text-pink-700">Подходят к слову</p><div className="mt-1 flex flex-wrap gap-1">{suggestedEmoji.map(emoji => <button key={emoji} type="button" className="rounded-lg p-1 text-xl hover:bg-pink-50" onClick={() => selectEmoji(emoji)}>{emoji}</button>)}</div><input value={emojiSearch} onChange={event => setEmojiSearch(event.target.value)} placeholder="Поиск: кот, мяч, еда…" className="mt-2 w-full rounded-lg border border-pink-100 px-2 py-1.5 text-xs outline-none focus:border-pink-400" /><p className="mt-2 px-1 text-[10px] font-black text-slate-500">Все эмодзи</p><div className="mt-1 grid max-h-48 grid-cols-8 gap-1 overflow-y-auto">{catalog.map(([emoji, label]) => <button key={emoji} type="button" title={label} className="rounded-lg p-1 text-xl hover:bg-pink-50" onClick={() => selectEmoji(emoji)}>{emoji}</button>)}</div></div>}</div>
              <label className="text-[10px] font-bold text-slate-500">Слово<input className={inputClass} value={word} onChange={event => { const nextWord = event.target.value; updateCard(index, { icon: emojiForWord(nextWord), speakWord: nextWord, displayWord: nextWord }); }} /></label>
              <div className="flex items-end gap-1"><label className="mb-0.5 cursor-pointer rounded-lg bg-violet-50 px-2 py-2 text-[10px] font-black text-violet-700 hover:bg-violet-100">{card.imageDataUrl ? 'Заменить' : 'Картинка'}<input type="file" accept="image/*" className="hidden" onChange={event => { void handleReadingCardImageUpload(card.id, event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>{card.imageDataUrl && <button className="mb-0.5 rounded-lg bg-slate-100 p-2 text-slate-500" title="Вернуться к эмоджи" onClick={() => updateCard(index, { imageDataUrl: undefined })}>🙂</button>}<button className="mb-0.5 rounded-lg bg-rose-50 p-2 text-rose-500" title="Удалить карточку" onClick={() => updateConfig({ cards: lesson.step6.cards.filter((_, cardIndex) => cardIndex !== index) })}><Trash2 className="h-4 w-4" /></button></div>
            </div>;
          })}
          {imageError && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-600">{imageError}</p>}
        </div>}

        {stepKey === 'step7' && activeTextPage && <div className="space-y-3 rounded-2xl bg-pink-50/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-xs font-black text-pink-700">Страницы текста</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Для каждой страницы можно добавить свою картинку и отдельный текст.</p></div><button className={lightButton} onClick={() => { const page: ReadingTextPage = { id: `reading-page-${crypto.randomUUID()}`, imageDataUrl: '', plainText: '', syllabifiedText: '' }; updateConfig({ pages: [...lesson.step7.pages, page] }); setActiveTextPageId(page.id); setImageError(''); }}><Plus className="h-3.5 w-3.5" />Добавить страницу</button></div>
          <div className="grid gap-2 rounded-xl border border-pink-200 bg-white p-3 sm:grid-cols-[1fr_auto]"><label className="text-[10px] font-bold text-slate-600">Буквы для мини-текста<input className={inputClass} value={lesson.step7.practiceLetters || ''} onChange={event => updateConfig({ practiceLetters: event.target.value })} placeholder="Например, Е или Щ, Ч" /><span className="mt-1 block text-[9px] text-slate-400">Текст будет насыщен словами с этими буквами.</span></label><button className={`${lightButton} self-end`} onClick={() => { const text = makePreschoolText(lesson.step7.practiceLetters || ''); updateTextPage(activeTextPage.id, text); }}>✨ Составить текст</button></div>
          <div className="flex flex-wrap gap-2">{lesson.step7.pages.map((page, index) => <button key={page.id} className={`rounded-xl px-3 py-2 text-xs font-black ${page.id === activeTextPage.id ? 'bg-pink-500 text-white' : 'bg-white text-slate-600 ring-1 ring-pink-100'}`} onClick={() => { setActiveTextPageId(page.id); setImageError(''); }}>Страница {index + 1}</button>)}</div>
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] font-black text-slate-500">Иллюстрация к странице {lesson.step7.pages.findIndex(page => page.id === activeTextPage.id) + 1}</span>{lesson.step7.pages.length > 1 && <button className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600" onClick={() => { const pages = lesson.step7.pages.filter(page => page.id !== activeTextPage.id); updateConfig({ pages }); setActiveTextPageId(pages[0].id); setImageError(''); }}>Удалить страницу</button>}</div>
          <div className="flex flex-wrap gap-2"><label className={`${lightButton} cursor-pointer`}><Upload className="h-3.5 w-3.5" />Загрузить картинку<input type="file" accept="image/*" className="hidden" onChange={event => { void handleImageUpload(activeTextPage.id, event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>{activeTextPage.imageDataUrl && <button className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600" onClick={() => updateTextPage(activeTextPage.id, { imageDataUrl: '' })}>Убрать картинку</button>}</div>
          {activeTextPage.imageDataUrl && <img src={activeTextPage.imageDataUrl} alt={`Иллюстрация страницы ${lesson.step7.pages.findIndex(page => page.id === activeTextPage.id) + 1}`} className="max-h-52 w-full rounded-xl border border-pink-200 bg-white object-contain" />}{imageError && <p className="text-xs font-bold text-rose-600">{imageError}</p>}
          <label className="block text-[11px] font-bold text-slate-600">Текст для чтения на этой странице<textarea className={inputClass} rows={3} value={activeTextPage.plainText} onChange={event => updateTextPage(activeTextPage.id, { plainText: event.target.value })} placeholder="Введите рассказ обычным текстом" /></label><label className="block text-[11px] font-bold text-slate-600">Вариант по слогам · заполняется автоматически<textarea className={inputClass} rows={3} value={activeTextPage.syllabifiedText} onChange={event => updateTextPage(activeTextPage.id, { syllabifiedText: event.target.value })} placeholder="Текст с дефисами между слогами появится здесь" /></label><p className="text-[10px] font-semibold text-slate-400">Вариант заполняется автоматически для каждой страницы. При необходимости можно скорректировать деление на слоги вручную.</p>
        </div>}

        {stepKey === 'step8' && <div className="space-y-3 rounded-2xl bg-amber-50/70 p-4"><div className="flex items-center justify-between gap-2"><div><h3 className="text-xs font-black text-amber-800">Слова на кирпичиках</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Добавьте слова, которые ученик будет читать, чтобы построить дом.</p></div><button className={lightButton} onClick={() => updateConfig({ words: [...lesson.step8.words, 'НОВОЕ СЛОВО'] })}><Plus className="h-3.5 w-3.5" />Добавить слово</button></div>{lesson.step8.words.map((word, index) => <div key={`house-word-${index}`} className="flex items-end gap-2"><label className="flex-1 text-[10px] font-bold text-slate-500">Кирпичик {index + 1}<input className={inputClass} value={word} onChange={event => updateConfig({ words: lesson.step8.words.map((item, wordIndex) => wordIndex === index ? event.target.value : item) })} placeholder="Например, КИРПИЧ" /></label><button className="mb-0.5 rounded-lg bg-rose-50 p-2 text-rose-500" title="Удалить слово" onClick={() => updateConfig({ words: lesson.step8.words.filter((_, wordIndex) => wordIndex !== index) })}><Trash2 className="h-4 w-4" /></button></div>)}{lesson.step8.words.length === 0 && <p className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-500">Добавьте хотя бы одно слово, чтобы ребёнок мог построить дом.</p>}</div>}

        {stepKey === 'step9' && <div className="space-y-3 rounded-2xl bg-violet-50/70 p-4"><div><h3 className="text-xs font-black text-violet-800">Настройки игры «Мемори»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Добавляйте сколько нужно пар. Поле расширится, звёздочка останется в центре.</p></div><div className="flex flex-wrap gap-2"><button className={lesson.step9.mode === 'symbols' ? pinkButton : lightButton} onClick={() => updateConfig({ mode: 'symbols' })}>Буквы и слоги</button><button className={lesson.step9.mode === 'word-picture' ? pinkButton : lightButton} onClick={() => updateConfig({ mode: 'word-picture', pairs: lesson.step9.pairs.map(pair => ({ ...pair, word: pair.word || pair.first, emoji: pair.emoji || emojiForWord(pair.word || pair.first) })) })}>Слово и картинка</button></div><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold text-slate-600">{lesson.step9.mode === 'symbols' ? 'Буквы или слоги для поиска пар' : 'Слова и изображения для поиска пар'}</span><button className={lightButton} onClick={() => { const value = lesson.step9.mode === 'word-picture' ? 'КОТ' : 'НОВЫЙ СЛОГ'; const pair: MemoryPair = { id: `memory-${crypto.randomUUID()}`, first: value, second: value, word: lesson.step9.mode === 'word-picture' ? value : undefined, emoji: lesson.step9.mode === 'word-picture' ? emojiForWord(value) : undefined }; updateConfig({ pairs: [...lesson.step9.pairs, pair] }); }}><Plus className="h-3.5 w-3.5" />Добавить пару</button></div>{lesson.step9.pairs.map((pair, index) => lesson.step9.mode === 'symbols' ? <div key={pair.id} className="grid grid-cols-[1fr_auto] items-end gap-2 rounded-xl bg-white p-2"><label className="text-[10px] font-bold text-slate-500">Пара {index + 1} · буква/слог<input className={inputClass} value={pair.first} onChange={event => updateConfig({ pairs: lesson.step9.pairs.map((item, pairIndex) => pairIndex === index ? { ...item, first: event.target.value, second: event.target.value } : item) })} placeholder="Например, МА" /></label><button className="mb-0.5 rounded-lg bg-rose-50 p-2 text-rose-500" title="Удалить пару" onClick={() => updateConfig({ pairs: lesson.step9.pairs.filter((_, pairIndex) => pairIndex !== index) })}><Trash2 className="h-4 w-4" /></button></div> : <div key={pair.id} className="grid gap-2 rounded-xl bg-white p-2 sm:grid-cols-[1fr_70px_auto]"><label className="text-[10px] font-bold text-slate-500">Слово<input className={inputClass} value={pair.word || pair.first} onChange={event => { const word = event.target.value; updateConfig({ pairs: lesson.step9.pairs.map((item, pairIndex) => pairIndex === index ? { ...item, word, first: word, second: word, emoji: emojiForWord(word) } : item) }); }} placeholder="Например, КОТ" /></label><label className="text-[10px] font-bold text-slate-500">Эмоджи · подбирается сам<input className={inputClass} value={pair.emoji || emojiForWord(pair.word || pair.first)} onChange={event => updateConfig({ pairs: lesson.step9.pairs.map((item, pairIndex) => pairIndex === index ? { ...item, emoji: event.target.value } : item) })} /></label><div className="flex items-end gap-2"><label className={`${lightButton} cursor-pointer`}><Upload className="h-3.5 w-3.5" />Картинка<input type="file" accept="image/*" className="hidden" onChange={event => { void handleMemoryImageUpload(pair.id, event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>{pair.imageDataUrl && <button className="mb-0.5 rounded-lg bg-rose-50 p-2 text-rose-500" title="Убрать картинку" onClick={() => updateConfig({ pairs: lesson.step9.pairs.map(item => item.id === pair.id ? { ...item, imageDataUrl: '' } : item) })}><Trash2 className="h-4 w-4" /></button>}<button className="mb-0.5 rounded-lg bg-rose-50 p-2 text-rose-500" title="Удалить пару" onClick={() => updateConfig({ pairs: lesson.step9.pairs.filter((_, pairIndex) => pairIndex !== index) })}><X className="h-4 w-4" /></button></div>{pair.imageDataUrl && <img src={pair.imageDataUrl} alt={`Картинка к слову ${pair.word || pair.first}`} className="h-16 rounded-lg object-cover" />}</div>)}{imageError && <p className="text-xs font-bold text-rose-600">{imageError}</p>}{lesson.step9.pairs.length === 0 && <p className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-500">Добавьте пары карточек, чтобы начать игру.</p>}</div>}

        {stepKey === 'step10' && <div className="space-y-3 rounded-2xl bg-sky-50/70 p-4"><div><h3 className="text-xs font-black text-sky-800">Настройки игры «Заполни банку»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Буквы на поле создаются автоматически. Искомые буквы всегда есть в рассыпи, в заглавном и строчном вариантах.</p></div><label className="block text-[10px] font-bold text-slate-600">Какие буквы найти?<input className={inputClass} value={(lesson.step10.targetLetters?.length ? lesson.step10.targetLetters : [lesson.step10.targetLetter]).join(', ')} onChange={event => { const targetLetters = [...new Set(event.target.value.match(/[А-Яа-яЁё]/g) || [])]; const targetLetter = targetLetters[0] || ''; updateConfig({ targetLetter, targetLetters, instruction: `Найди буквы ${targetLetters.join(', ')} среди остальных и перетащи их в банку.` }); }} placeholder="Например, А, О, М" /></label><label className="block text-[10px] font-bold text-slate-600">Сколько нужных букв собрать?<input type="number" min={2} max={30} className={inputClass} value={lesson.step10.targetCount} onChange={event => updateConfig({ targetCount: Math.max(2, Math.min(30, Number(event.target.value) || 2)) })} /></label><p className="text-[10px] font-semibold text-slate-400">В рассыпи будут вперемешку нужные и отвлекающие буквы русского алфавита.</p></div>}

        {stepKey === 'step11' && (() => {
          const targetCount = Math.max(2, Math.min(16, lesson.step11.targetCount || 2));
          const parseSyllables = (value: string) => value.split(/[,;\s]+/).map(item => item.trim()).filter(Boolean);
          const regenerate = () => {
            const syllables = generateSyllablesPreservingCase(lesson.step11.practiceLetters || '', targetCount);
            setSpeedSyllableDraft(syllables.join(', '));
            updateConfig({ syllables });
          };
          const syncSyllableDraft = (value: string) => {
            setSpeedSyllableDraft(value);
            updateConfig({ syllables: parseSyllables(value) });
          };
          const addSyllableSeparator = (event?: React.KeyboardEvent<HTMLInputElement>) => {
            event?.preventDefault();
            const input = event?.currentTarget;
            const start = input?.selectionStart ?? speedSyllableDraft.length;
            const end = input?.selectionEnd ?? start;
            const before = speedSyllableDraft.slice(0, start).replace(/[\s,;]+$/, '');
            const after = speedSyllableDraft.slice(end).replace(/^[\s,;]+/, '');
            if (!before) return;
            const next = `${before}, ${after}`;
            syncSyllableDraft(next);
            window.requestAnimationFrame(() => input?.setSelectionRange(before.length + 2, before.length + 2));
          };
          return <div className="space-y-3 rounded-2xl bg-violet-50/70 p-4"><div><h3 className="text-xs font-black text-violet-800">Настройки игры «Найди слог на время»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Ребёнок ищет учебные слоги среди карточек: часть — другие изучаемые слоги, остальные — случайные отвлекающие.</p></div><label className="block text-[10px] font-bold text-slate-600">Буквы для автоматических слогов<input className={inputClass} value={lesson.step11.practiceLetters || ''} onChange={event => updateConfig({ practiceLetters: event.target.value })} placeholder="Например, м, а, о" /></label><p className="text-[10px] font-semibold text-violet-700">Регистр сохраняется: «м, а, о» → «ма, мо», а «М, А, О» → «МА, МО».</p><div className="grid gap-3 sm:grid-cols-2"><label className="block text-[10px] font-bold text-slate-600">Время на всю игру, секунд<input type="number" min={5} max={180} className={inputClass} value={lesson.step11.timeLimit} onChange={event => updateConfig({ timeLimit: Math.max(5, Math.min(180, Number(event.target.value) || 5)) })} /></label><label className="block text-[10px] font-bold text-slate-600">Слогов на поле<input type="number" min={3} max={12} className={inputClass} value={lesson.step11.optionsPerRound} onChange={event => updateConfig({ optionsPerRound: Math.max(3, Math.min(12, Number(event.target.value) || 3)) })} /></label><label className="block text-[10px] font-bold text-slate-600">Сколько слогов сгенерировать<input type="number" min={2} max={16} className={inputClass} value={targetCount} onChange={event => updateConfig({ targetCount: Math.max(2, Math.min(16, Number(event.target.value) || 2)) })} /></label><div className="flex items-end"><button className={lightButton} onClick={regenerate}>✨ Сгенерировать слоги</button></div></div><label className="block rounded-xl bg-white p-3 text-[10px] font-bold text-slate-600">Учебные слоги · {lesson.step11.syllables.length} из {targetCount}<input className={inputClass} value={speedSyllableDraft} onKeyDown={event => { if (event.key === ' ') addSyllableSeparator(event); }} onChange={event => syncSyllableDraft(event.target.value)} placeholder="Например, МА, МО, МУ" /><span className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-400">Нажмите пробел после слога — он сразу станет запятой.<button type="button" className="font-black text-violet-700 hover:underline" onClick={() => addSyllableSeparator()}>+ Добавить слог</button></span></label><p className="text-[10px] font-semibold text-slate-400">На поле остаётся выбранное число карточек. Число учебных слогов задаётся отдельно и генерируется ровно по кнопке.</p></div>;
        })()}

        {stepKey === 'step12' && (() => {
          const refreshRocket = (vowels = lesson.step12.vowels, consonants = lesson.step12.consonants) => updateConfig({ vowels, consonants, stages: generateRocketStages(vowels, consonants) });
          const consonantSlots = lesson.step12.consonants.length < 4 ? [...lesson.step12.consonants, ''] : lesson.step12.consonants;
          return <div className="space-y-3 rounded-2xl bg-sky-50/70 p-4"><div><h3 className="text-xs font-black text-sky-900">Настройки игры «Ракета слогов»</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">Сначала ребёнок читает гласные. Затем вводите по одной согласной: каждая сразу создаёт новый уровень и добавляется слева — Т → СТ → ВСТ.</p></div><label className="block text-[10px] font-bold text-slate-600">Гласные в первом столбике<input className={inputClass} value={lesson.step12.vowels.join(', ')} onChange={event => refreshRocket(parseRocketVowels(event.target.value))} placeholder="А, О, У, Ы, Э, Е, Ё, Ю, Я, И" /></label><div className="grid gap-2 sm:grid-cols-2">{consonantSlots.map((letter, index) => <label key={`rocket-consonant-${index}`} className="block rounded-xl bg-white p-2 text-[10px] font-bold text-slate-600">Уровень {index + 2} · добавить слева<input maxLength={1} className={inputClass} value={letter} onChange={event => { const nextLetter = parseRocketConsonants(event.target.value)[0] || ''; const consonants = [...lesson.step12.consonants]; if (index < consonants.length) { if (nextLetter) consonants[index] = nextLetter; else consonants.splice(index, 1); } else if (nextLetter) consonants.push(nextLetter); refreshRocket(lesson.step12.vowels, consonants); }} placeholder="Например, Т" /></label>)}</div><p className="text-[10px] font-semibold text-sky-700">Столбики обновляются сразу после изменения букв. При необходимости их можно подправить вручную ниже; следующее изменение букв снова построит их автоматически.</p><div className="space-y-2">{lesson.step12.stages.map((stage, index) => <label key={`rocket-stage-${index}`} className="block rounded-xl bg-white p-2 text-[10px] font-bold text-slate-600">Ступень {index + 1}{index === 0 ? ' · только гласные' : ` · ${lesson.step12.consonants.slice(0, index).reverse().join('')}`}<input className={inputClass} value={stage.join(', ')} onChange={event => updateConfig({ stages: lesson.step12.stages.map((item, stageIndex) => stageIndex === index ? event.target.value.split(/[,;\s]+/).map(value => value.trim()).filter(Boolean) : item) })} placeholder="Слоги через запятую" /></label>)}</div><p className="text-[10px] font-semibold text-sky-700">Регистр остаётся таким, как его ввёл учитель. В полёте за подтверждённую ступень начисляется 1 балл.</p></div>;
        })()}
        {stepKey === 'step13' && <ColoringEditor config={lesson.step13} onChange={updateConfig} />}
        {stepKey === 'step14' && <ReadAndChooseEditor config={lesson.step14} onChange={updateConfig} />}
        {stepKey === 'step15' && <div className="space-y-3 rounded-2xl bg-emerald-50/70 p-4"><div><h3 className="text-xs font-black text-emerald-800">Видео для активной разминки</h3><p className="mt-1 text-[10px] font-semibold text-slate-500">MP4 или WebM до 50 МБ. Ролик сразу сохраняется в облаке, поэтому в урок и совместную комнату попадёт только быстрая ссылка.</p></div><label className={`${lightButton} w-fit cursor-pointer ${warmupUpload ? 'pointer-events-none opacity-60' : ''}`}><Upload className="h-3.5 w-3.5" />{warmupUpload ? 'Загружаем видео…' : lesson.step15.videoDataUrl ? 'Заменить видео' : 'Загрузить видео'}<input type="file" accept="video/mp4,video/webm" disabled={Boolean(warmupUpload)} className="hidden" onChange={event => { void handleWarmupVideoUpload(event.target.files?.[0]); event.currentTarget.value = ''; }} /></label>{warmupUpload && <div className="rounded-xl bg-white p-3"><div className="flex items-center justify-between gap-3 text-[10px] font-black text-emerald-700"><span className="truncate">Загружаем: {warmupUpload.name}</span><span>{warmupUpload.progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${warmupUpload.progress}%` }} /></div><p className="mt-2 text-[10px] font-semibold text-slate-500">Не закрывайте страницу: при кратком обрыве сети загрузка продолжится.</p></div>}{lesson.step15.videoDataUrl && <div className="space-y-2 rounded-xl bg-white p-3"><video src={lesson.step15.videoDataUrl} controls preload="metadata" className="max-h-56 w-full rounded-lg bg-black" /><div className="flex items-center justify-between gap-2"><span className="truncate text-[10px] font-bold text-slate-500">{lesson.step15.videoName || 'Видео загружено'}</span><button disabled={Boolean(warmupUpload)} className="rounded-lg bg-rose-50 px-2 py-1.5 text-[10px] font-black text-rose-600 disabled:opacity-50" onClick={() => updateConfig({ videoDataUrl: '', videoName: '' })}>Убрать видео</button></div></div>}</div>}
        {stepKey === 'step16' && <SentencePictureMatchEditor config={lesson.step16} onChange={updateConfig} />}
        {stepKey === 'step17' && <WordSearchEditor config={lesson.step17} onChange={updateConfig} />}
        {(stepKey === 'step13' || stepKey === 'step14' || stepKey === 'step15' || stepKey === 'step16') && imageError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-600">{imageError}</p>}
        <details className="rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50 to-violet-50 p-4"><summary className="cursor-pointer text-xs font-black text-pink-700">👀 Предпросмотр для ученика</summary><div className="mt-3 flex flex-col items-center gap-3"><h3 className="text-center text-base font-black text-pink-600">{lesson[stepKey].title}</h3>{preview}</div></details>
      </div>
      <footer className="flex justify-end gap-2 border-t border-pink-100 bg-slate-50 p-4"><button disabled={Boolean(warmupUpload)} className={lightButton} onClick={onCancel}>Отмена</button><button disabled={Boolean(warmupUpload)} className={`${pinkButton} disabled:cursor-not-allowed disabled:opacity-50`} onClick={() => { if (stepKey === 'step13' && (!lesson.step13.imageDataUrl || !lesson.step13.regionMapDataUrl || !lesson.step13.sentences.some(sentence => sentence.trim()) || !lesson.step13.regions.some(region => region.enabled) || lesson.step13.regions.some(region => region.enabled && !region.targetColor))) { setImageError('Добавьте картинку и текст, затем задайте правильный цвет каждой включённой области.'); return; } if (stepKey === 'step14' && (!lesson.step14.tasks.length || lesson.step14.tasks.some(task => !task.plainText.trim() || (task.displayMode === 'syllables' && !task.syllabifiedText.trim()) || task.answers.length < 2 || task.answers.length > 6 || task.answers.some(answer => !answer.imageDataUrl) || task.answers.filter(answer => answer.isCorrect).length !== 1))) { setImageError('Заполните предложение, добавьте 2–6 картинок и отметьте один правильный ответ в каждом задании.'); return; } if (stepKey === 'step15' && !lesson.step15.videoDataUrl) { setImageError('Загрузите видео для активной разминки.'); return; } if (stepKey === 'step16' && (lesson.step16.pairs.length < 2 || lesson.step16.pairs.length > 6 || lesson.step16.pairs.some(pair => !pair.plainText.trim() || !pair.imageDataUrl || (lesson.step16.displayMode === 'syllables' && !pair.syllabifiedText.trim())))) { setImageError('Добавьте от 2 до 6 пар: в каждой нужны предложение и картинка. Для режима по слогам заполните слоговый вариант.'); return; } if (stepKey === 'step17' && (lesson.step17.grid.length !== lesson.step17.rows || lesson.step17.grid.some(row => row.length !== lesson.step17.columns) || validateWordSearch(lesson.step17))) { setImageError(validateWordSearch(lesson.step17) || 'Сгенерируйте поле нужного размера.'); return; } onSave(); }}><Check className="h-4 w-4" />Сохранить в урок</button></footer>
    </section>
  </div>;
}

