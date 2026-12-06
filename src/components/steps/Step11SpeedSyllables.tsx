import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, TimerReset } from 'lucide-react';
import { Step11Config } from '../../types';
import { phonemeCharacterColor } from '../../utils/lessonContent';
import { playChime } from '../../utils/phonetics';
import { createSeededRandom } from '../../utils/seededRandom';

export type SpeedSyllablesSharedState = { seed: string; round: number; deadline: number; message: string; finished: boolean; revision: number };

type Props = {
  config: Step11Config;
  onPrev: () => void;
  onNext: () => void;
  isLastGame: boolean;
  onCorrectAnswer?: (answerId: string, points?: number) => void;
  sharedSeed?: string;
  sharedState?: SpeedSyllablesSharedState;
  isTeacher?: boolean;
  paused?: boolean;
  onStateChange?: (state: SpeedSyllablesSharedState) => void;
};

function shuffle<T>(items: T[], random = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

const vowelLetters = new Set(['А', 'О', 'У', 'Ы', 'Э', 'Е', 'Ё', 'Ю', 'Я', 'И']);
const fallbackConsonants = ['М', 'Н', 'Л', 'Р', 'С', 'Т', 'К', 'П'];

function makeRandomSyllables(targets: string[], count: number, random: () => number) {
  const lowercase = targets.some(value => value === value.toLocaleLowerCase('ru-RU'));
  const normalize = (value: string) => value.toLocaleUpperCase('ru-RU');
  const characters = targets.flatMap(value => [...value]);
  const vowels = [...new Set(characters.filter(character => vowelLetters.has(normalize(character))))];
  const consonants = [...new Set(characters.filter(character => /[А-Яа-яЁё]/u.test(character) && !vowelLetters.has(normalize(character)) && !['Ь', 'Ъ'].includes(normalize(character))))];
  const fallbackVowels = (lowercase ? ['а', 'о', 'у', 'ы', 'э', 'е', 'ё', 'ю', 'я', 'и'] : ['А', 'О', 'У', 'Ы', 'Э', 'Е', 'Ё', 'Ю', 'Я', 'И']);
  const fallbackConsonantPool = lowercase ? fallbackConsonants.map(letter => letter.toLocaleLowerCase('ru-RU')) : fallbackConsonants;
  const pool = [...new Set([...(consonants.length ? consonants : fallbackConsonantPool), ...fallbackConsonantPool].flatMap(consonant => [...(vowels.length ? vowels : fallbackVowels), ...fallbackVowels].map(vowel => `${consonant}${vowel}`)))];
  const targetSet = new Set(targets.map(normalize));
  return shuffle(pool.filter(item => !targetSet.has(normalize(item))), random).slice(0, count);
}

export function Step11SpeedSyllables({ config, onPrev, onNext, isLastGame, onCorrectAnswer, sharedSeed, sharedState, isTeacher, onStateChange, paused = false }: Props) {
  const syllables = useMemo(() => config.syllables.map(item => item.trim()).filter(Boolean), [config.syllables]);
  const configKey = `${syllables.join('|')}:${config.timeLimit}:${config.optionsPerRound}`;
  const [queue, setQueue] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [message, setMessage] = useState('');
  const [finished, setFinished] = useState(false);
  const [session, setSession] = useState<SpeedSyllablesSharedState | null>(null);
  const sessionRef = useRef<SpeedSyllablesSharedState | null>(null);
  const pauseStartedRef = useRef<number | null>(null);
  const publishRef = useRef(onStateChange);
  publishRef.current = onStateChange;
  const applySession = useCallback((next: SpeedSyllablesSharedState, publish = false) => {
    sessionRef.current = next;
    setSession(next);
    setQueue(shuffle(config.syllables.map(item => item.trim()).filter(Boolean), createSeededRandom(next.seed)));
    setRound(next.round);
    setFinished(next.finished);
    setMessage(next.message);
    setTimeLeft(Math.max(0, Math.ceil((next.deadline - Date.now()) / 1000)));
    if (publish) publishRef.current?.(next);
  }, [config.syllables]);

  useEffect(() => {
    if (paused) { if (pauseStartedRef.current === null) pauseStartedRef.current = Date.now(); return; }
    const started = pauseStartedRef.current;
    pauseStartedRef.current = null;
    if (started !== null && sharedSeed && isTeacher && sessionRef.current && !sessionRef.current.finished) {
      const now = Date.now();
      applySession({ ...sessionRef.current, deadline: sessionRef.current.deadline + now - started, revision: Math.max(now, sessionRef.current.revision + 1) }, true);
    }
  }, [paused, sharedSeed, isTeacher, applySession]);

  const restart = useCallback(() => {
    if (sharedSeed) {
      const now = Date.now();
      applySession({ seed: `${sharedSeed}:${now}:${Math.random()}`, round: 0, deadline: now + Math.max(5, config.timeLimit || 30) * 1000, message: '', finished: false, revision: now }, true);
      return;
    }
    setQueue(shuffle(config.syllables.map(item => item.trim()).filter(Boolean)));
    setRound(0);
    setTimeLeft(Math.max(5, config.timeLimit || 30));
    setMessage('');
    setFinished(false);
  }, [config.syllables, config.timeLimit, sharedSeed, applySession]);

  useEffect(() => { if (!sharedSeed || isTeacher) restart(); }, [configKey, restart, sharedSeed, isTeacher]);
  useEffect(() => {
    if (sharedState && (!sessionRef.current || sharedState.revision > sessionRef.current.revision)) applySession(sharedState);
  }, [sharedState, applySession]);
  useEffect(() => {
    if (!sharedSeed || !isTeacher) return;
    const timer = window.setInterval(() => { if (sessionRef.current) publishRef.current?.(sessionRef.current); }, 1500);
    return () => window.clearInterval(timer);
  }, [sharedSeed, isTeacher]);

  const target = queue[round] || '';
  const complete = finished || (queue.length > 0 && round >= queue.length);
  const options = useMemo(() => {
    if (!target) return [];
    const desiredCount = Math.max(2, config.optionsPerRound || 8);
    const random = session ? createSeededRandom(`${session.seed}:${round}`) : Math.random;
    const otherStudySyllables = shuffle(syllables.filter(item => item.toLocaleUpperCase('ru-RU') !== target.toLocaleUpperCase('ru-RU')), random).slice(0, Math.min(2, desiredCount - 1));
    const randomSyllables = makeRandomSyllables(syllables, Math.max(0, desiredCount - 1 - otherStudySyllables.length), random);
    return shuffle([target, ...otherStudySyllables, ...randomSyllables], random);
  }, [target, syllables, config.optionsPerRound, session, round]);

  useEffect(() => {
    if (paused || complete || queue.length === 0) return;
    const timer = window.setInterval(() => {
      if (sessionRef.current && sharedSeed) {
        const left = Math.max(0, Math.ceil((sessionRef.current.deadline - Date.now()) / 1000));
        setTimeLeft(left);
        if (!left && !sessionRef.current.finished && isTeacher) applySession({ ...sessionRef.current, finished: true, message: '⏰ Время вышло. Попробуйте ещё раз!', revision: Date.now() }, true);
        return;
      }
      setTimeLeft(previous => {
        if (previous <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          setMessage('⏰ Время вышло. Попробуйте ещё раз!');
          playChime('wrong');
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [complete, queue.length, target, sharedSeed, isTeacher, applySession, paused]);

  const choose = (syllable: string) => {
    if (complete || !target) return;
    if (syllable !== target) {
      if (sessionRef.current && sharedSeed) { applySession({ ...sessionRef.current, message: `❌ Не тот слог. Ищем «${target}».`, revision: Date.now() }, true); playChime('wrong'); return; }
      setMessage(`❌ Не тот слог. Ищем «${target}».`);
      playChime('wrong');
      return;
    }
    playChime('catch');
    onCorrectAnswer?.(`speed-syllable-${round}-${target}`);
    const nextRound = round + 1;
    if (sessionRef.current && sharedSeed) {
      const done = nextRound >= queue.length;
      applySession({ ...sessionRef.current, round: nextRound, finished: done, message: done ? '🎉 Все слоги найдены! Отличная скорость!' : `✨ Верно, это «${target}»!`, revision: Date.now() }, true);
      if (done) playChime('celebrate');
      return;
    }
    if (nextRound >= queue.length) {
      setRound(nextRound);
      setFinished(true);
      setMessage('🎉 Все слоги найдены! Отличная скорость!');
      playChime('celebrate');
      return;
    }
    setRound(nextRound);
    setMessage(`✨ Верно, это «${target}»!`);
  };

  const coloredSyllable = (value: string) => <>{[...value].map((character, index) => <span key={`${character}-${index}`} className={phonemeCharacterColor(value, index)}>{character}</span>)}</>;

  if (syllables.length < 2) {
    return <div className="mx-auto flex w-full max-w-lg flex-col items-center text-center"><h2 className="text-xl font-black text-pink-600">{config.title}</h2><p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">Добавьте в настройках игры хотя бы два слога.</p><button onClick={onPrev} className="mt-4 inline-flex items-center gap-1 rounded-xl bg-slate-100 px-4 py-2 text-xs font-black text-slate-600"><ArrowLeft className="h-4 w-4" />Назад</button></div>;
  }

  return <div className="mx-auto flex w-full max-w-lg flex-col items-center text-center">
    <h2 className="text-xl font-black text-pink-600 md:text-2xl">{config.title}</h2>
    <p className="mb-3 mt-1 text-sm font-semibold text-slate-600">{config.instruction}</p>
    <div className="flex w-full items-center justify-between rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs font-black text-violet-800"><span className="inline-flex items-center gap-1"><TimerReset className="h-4 w-4" />Осталось: {timeLeft} сек.</span><span>⭐ Найдено: {Math.min(round, queue.length)} / {queue.length}</span></div>
    {!complete ? <>
      <div className="mt-4 rounded-3xl border-2 border-pink-200 bg-pink-50 px-8 py-5 shadow-sm"><div className="text-[10px] font-black tracking-wider text-slate-500">ИЩЕМ СЛОГ</div><div className="mt-1 text-5xl font-black tracking-wide">{coloredSyllable(target)}</div></div>
      <div className="mt-4 grid w-full grid-cols-2 gap-3 sm:grid-cols-3">{options.map((syllable, index) => <button key={`${syllable}-${index}`} onClick={() => choose(syllable)} className="rounded-2xl border-2 border-sky-200 bg-white px-3 py-5 text-2xl font-black shadow-sm transition hover:-translate-y-0.5 hover:border-pink-400 hover:bg-pink-50 active:scale-95">{coloredSyllable(syllable)}</button>)}</div>
      {message && <p className={`mt-3 text-sm font-bold ${message.startsWith('❌') ? 'text-rose-600' : 'text-emerald-600'}`}>{message}</p>}
    </> : <div className={`mt-5 w-full rounded-3xl px-5 py-6 text-sm font-black ${timeLeft === 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{message || '🎉 Все слоги найдены!'}</div>}
    <div className="mt-5 flex flex-wrap justify-center gap-2"><button onClick={onPrev} className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-4 py-2 text-xs font-black text-slate-600"><ArrowLeft className="h-4 w-4" />Назад</button><button onClick={restart} className="inline-flex items-center gap-1 rounded-xl bg-violet-50 px-4 py-2 text-xs font-black text-violet-700"><RotateCcw className="h-4 w-4" />Заново</button>{complete && !isLastGame && <button onClick={onNext} className="inline-flex items-center gap-1 rounded-xl bg-pink-500 px-4 py-2 text-xs font-black text-white">Дальше<ArrowRight className="h-4 w-4" /></button>}</div>
  </div>;
}
