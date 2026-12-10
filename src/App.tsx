import { CityRoomSync, type CityRoomWorld } from './realtime/cityRoomSync';
import { cityRequest } from './cloud/cityWorkspace';
import type { CityAction } from './city/cityModel';
import { Step18LetterColoring } from './components/steps/Step18LetterColoring';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, BookOpen, Check, Edit3, Library, Loader2, LogOut, MousePointer2, Play, Volume2, VolumeX } from 'lucide-react';
import { LessonData, LessonStatus } from './types';
import { defaultLessonY } from './defaultLessons';
import { Step1Coloring } from './components/steps/Step1Coloring';
import { Step2Falling } from './components/steps/Step2Falling';
import { Step3Maze } from './components/steps/Step3Maze';
import { DrawingSyncEvent, Step4Drawing } from './components/steps/Step4Drawing';
import { Step5WordFill } from './components/steps/Step5WordFill';
import { Step6ReadingCards } from './components/steps/Step6ReadingCards';
import { Step7TextReading } from './components/steps/Step7TextReading';
import { Step8BuildHouse } from './components/steps/Step8BuildHouse';
import { Step9Memory } from './components/steps/Step9Memory';
import { FillJarSharedState, Step10FillJar } from './components/steps/Step10FillJar';
import { Step11SpeedSyllables, type SpeedSyllablesSharedState } from './components/steps/Step11SpeedSyllables';
import { Step12RocketSyllables } from './components/steps/Step12RocketSyllables';
import { Step13ReadAndColor } from './components/steps/Step13ReadAndColor';
import { Step14ReadAndChoose, type ReadChooseSharedState } from './components/steps/Step14ReadAndChoose';
import { Step15MovementWarmup } from './components/steps/Step15MovementWarmup';
import { Step16SentencePictureMatch } from './components/steps/Step16SentencePictureMatch';
import { Step17WordSearch } from './components/steps/Step17WordSearch';
import { LessonEditor } from './components/editor/LessonEditor';
import { LessonBuilder, TeacherWorkspace } from './components/TeacherWorkspace';
import { collectLessonLearningProgress, createParentReport, LessonAttempt, mergeLearningProgress, StudentProfile, StudentRecord } from './components/StudentProfile';
import { StudentSelection } from './components/StudentSelection';
import { cloneLesson, DEFAULT_GAME_LIBRARY, GameLibraryItem, GameStepKey, gameStepIndex, lessonGameOrder } from './gameLibrary';
import { playTransitionSound, isSoundMuted, toggleSound } from './utils/audio';
import { ClassroomPanel } from './realtime/ClassroomPanel';
import { RoomInteraction, RoomRole } from './realtime/lessonRoom';
import { useLessonRoom } from './realtime/useLessonRoom';
import { CloudLogin, CloudWorkspace, WorkspaceSnapshot, createStudentPortalLink, loadStudentPortal, loadStudentDesert, mutateStudentDesert, saveStudentPortalAttempt, useCloudWorkspace } from './cloud/cloudWorkspace';
import { LessonRoomSession, createLessonRoomSession, loadLessonRoomSession, saveLessonRoomView, closeLessonRoomSession } from './cloud/lessonRoomSession';
import { StudentPortalDashboard } from './components/StudentPortalDashboard';
import { DesertGame } from './components/DesertGame';
import { CityGame } from './components/CityGame';
import { TeacherWhiteboard, type BoardItem, type BoardPoint } from './components/TeacherWhiteboard';
import { ReadingCover, type ReadingCoverRect } from './components/ReadingCover';
import { applyDesertAction, blankDesert, DesertAction, DesertState, desertBalance } from './desert/desertModel';

const ACTIVE_LESSON_KEY = 'literacy_game_lesson_v2';
const LESSON_LIBRARY_KEY = 'literacy_teacher_lessons_v1';
const GAME_LIBRARY_KEY = 'literacy_teacher_games_v1';
const STUDENT_ATTEMPTS_KEY = 'literacy_student_attempts_v1';
const STUDENT_NAME_KEY = 'literacy_student_name_v1';
const STUDENTS_KEY = 'literacy_students_v1';
const ACTIVE_STUDENT_KEY = 'literacy_active_student_v1';

function readAttempts(): LessonAttempt[] {
  try {
    const saved = localStorage.getItem(STUDENT_ATTEMPTS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function readStudents(): StudentRecord[] {
  try {
    const stored = localStorage.getItem(STUDENTS_KEY);
    const legacyLibrary = localStorage.getItem(LESSON_LIBRARY_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        let changed = false;
        const normalized = parsed.map((student, index) => {
          const lessons = Array.isArray(student.lessons)
            ? student.lessons.map((item: LessonData) => cloneLesson(item))
            : (index === 0 && legacyLibrary ? readLessons() : []);
          if (!Array.isArray(student.lessons)) changed = true;
          return { ...student, attempts: Array.isArray(student.attempts) ? student.attempts : [], lessons } as StudentRecord;
        });
        if (changed) {
          try { localStorage.setItem(STUDENTS_KEY, JSON.stringify(normalized)); } catch { /* migration remains available in memory */ }
        }
        return normalized;
      }
    }
    const oldAttempts = readAttempts();
    const oldName = localStorage.getItem(STUDENT_NAME_KEY);
    if (oldAttempts.length || oldName || legacyLibrary) {
      return [{ id: 'student-migrated', name: oldName || 'Мой ученик', attempts: oldAttempts, lessons: legacyLibrary ? readLessons().map(cloneLesson) : [] }];
    }
  } catch { /* create a clean student list */ }
  return [];
}

function readLessons(): LessonData[] {
  try {
    const stored = localStorage.getItem(LESSON_LIBRARY_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
    const oldActive = localStorage.getItem(ACTIVE_LESSON_KEY);
    const imported = oldActive ? JSON.parse(oldActive) as LessonData : null;
    return imported ? [imported] : [];
  } catch {
    return [];
  }
}

function readActiveLesson(): LessonData {
  try {
    const saved = localStorage.getItem(ACTIVE_LESSON_KEY);
    if (saved) return JSON.parse(saved) as LessonData;
  } catch { /* use the starter lesson */ }
  return cloneLesson(defaultLessonY);
}

function readActiveStudentId(): string | null {
  try { return localStorage.getItem(ACTIVE_STUDENT_KEY); } catch { return null; }
}

function readGames(): GameLibraryItem[] {
  try {
    const stored = localStorage.getItem(GAME_LIBRARY_KEY);
    if (stored) {
      const saved = JSON.parse(stored) as GameLibraryItem[];
      if (Array.isArray(saved)) return mergeGameLibrary(saved);
    }
  } catch { /* use the built-in activity catalog */ }
  return DEFAULT_GAME_LIBRARY;
}

/** New built-in games must appear even when an older cloud snapshot is restored. */
function mergeGameLibrary(savedGames: GameLibraryItem[] | undefined | null): GameLibraryItem[] {
  const customGames = (savedGames || []).filter(game => game?.custom);
  return [...DEFAULT_GAME_LIBRARY, ...customGames];
}

function readLocalWorkspace(): WorkspaceSnapshot {
  return {
    students: readStudents(),
    games: readGames(),
    lesson: readActiveLesson(),
    activeStudentId: readActiveStudentId(),
  };
}

function lessonCount(students: StudentRecord[]) {
  return students.reduce((total, student) => total + (student.lessons?.length || 0), 0);
}

/** Keeps a just-saved browser copy when an older cloud snapshot arrives after a refresh. */
function mergeLocalWorkspace(cloudSnapshot: WorkspaceSnapshot, localSnapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  const cloudStudents = new Map(cloudSnapshot.students.map(student => [student.id, student]));
  const students = localSnapshot.students.map(localStudent => {
    const cloudStudent = cloudStudents.get(localStudent.id);
    if (!cloudStudent) return localStudent;
    cloudStudents.delete(localStudent.id);
    const localLessonIds = new Set((localStudent.lessons || []).map(item => item.id));
    const lessons = [...(localStudent.lessons || []), ...(cloudStudent.lessons || []).filter(item => !localLessonIds.has(item.id))];
    return { ...cloudStudent, ...localStudent, lessons };
  });
  return {
    students: [...students, ...cloudStudents.values()],
    games: mergeGameLibrary([...(cloudSnapshot.games || []), ...(localSnapshot.games || [])]),
    lesson: localSnapshot.lesson || cloudSnapshot.lesson,
    activeStudentId: localSnapshot.activeStudentId || cloudSnapshot.activeStudentId,
  };
}

function getElementPath(root: Element, target: Element): number[] | null {
  const path: number[] = [];
  let current: Element | null = target;
  while (current && current !== root) {
    const parent: Element | null = current.parentElement;
    if (!parent) return null;
    path.unshift(Array.prototype.indexOf.call(parent.children, current) as number);
    current = parent;
  }
  return current === root ? path : null;
}

function findElementAtPath(root: Element, path: number[]) {
  let current = root;
  for (const index of path) {
    const next = current.children.item(index);
    if (!next) return null;
    current = next;
  }
  return current;
}

type Screen = 'library' | 'builder' | 'preview' | 'play' | 'edit' | 'student' | 'student-select' | 'student-portal' | 'desert' | 'city';

type ActiveRoomSession = LessonRoomSession & { role: RoomRole };
type BoardPatch = { id: string; upserts: BoardItem[]; deletes: string[] };
function mergeBoardPatch(items: BoardItem[], patch: BoardPatch): BoardItem[] {
  const updates = new Map(patch.upserts.map(item => [item.id, item]));
  const removed = new Set(patch.deletes);
  const result = items.filter(item => !removed.has(item.id)).map(item => { const newer = updates.get(item.id); updates.delete(item.id); return newer || item; });
  result.push(...updates.values());
  return result;
}

function WorkspaceApp({ cloud, studentPortalToken = '', initialRoomSession }: { cloud: CloudWorkspace; studentPortalToken?: string; initialRoomSession?: ActiveRoomSession }) {
  const [roomSession, setRoomSession] = useState<ActiveRoomSession | null>(initialRoomSession || null);
  const localWorkspaceAtLoadRef = useRef<WorkspaceSnapshot | null>(null);
  if (!localWorkspaceAtLoadRef.current) localWorkspaceAtLoadRef.current = readLocalWorkspace();
  const localWorkspaceAtLoad = localWorkspaceAtLoadRef.current;
  const [games, setGames] = useState<GameLibraryItem[]>(() => mergeGameLibrary(initialRoomSession?.games || cloud.snapshot?.games || localWorkspaceAtLoad.games));
  const [students, setStudents] = useState<StudentRecord[]>(() => cloud.snapshot?.students || localWorkspaceAtLoad.students);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(() => cloud.snapshot?.activeStudentId ?? localWorkspaceAtLoad.activeStudentId);
  const [lesson, setLesson] = useState<LessonData>(() => {
    if (initialRoomSession?.lesson) return initialRoomSession.lesson;
    if (cloud.snapshot?.lesson) return cloud.snapshot.lesson;
    const portalLesson = studentPortalToken && cloud.snapshot?.students[0]?.lessons[0];
    if (portalLesson) return portalLesson;
    return localWorkspaceAtLoad.lesson;
  });
  const [screen, setScreen] = useState<Screen>(initialRoomSession ? 'play' : studentPortalToken ? 'student-portal' : 'student-select');
  const [builderEditing, setBuilderEditing] = useState(false);
  const [currentStep, setCurrentStep] = useState(initialRoomSession?.view.currentStep || 0);
  const [score, setScore] = useState(initialRoomSession?.view.score || 0);
  const [showCompletion, setShowCompletion] = useState(Boolean(initialRoomSession?.view.showCompletion));
  const [desertSnapshot, setDesertSnapshot] = useState<{ studentId: string; desert: DesertState; earned: number } | null>(null);
  const [desertReturnScreen, setDesertReturnScreen] = useState<Screen>('student');
  const [desertLoading, setDesertLoading] = useState(false);
  const [cityReturnScreen, setCityReturnScreen] = useState<Screen>('student');
  const [cityWorld, setCityWorld] = useState<CityRoomWorld | null>(null);
  const [cityLoading, setCityLoading] = useState(false);
  const citySyncRef = useRef<CityRoomSync | null>(null);
  const cityOpenRef = useRef(false);
  const openCity = async () => {
    if (cityLoading) return;
    setCityLoading(true);
    try {
      if (collaboration.roomId) await citySyncRef.current!.request('open');
      else {
        if (!activeStudent) throw new Error('Сначала выберите карточку ученика.');
        const snapshot = await cityRequest(activeStudent.id, studentPortalToken);
        setCityWorld({ studentId: activeStudent.id, snapshot });
        setCityReturnScreen(screen); setShowCompletion(false); setScreen('city');
      }
    } catch (error) { showToast(error instanceof Error ? error.message : 'Не удалось открыть город.'); }
    finally { setCityLoading(false); }
  };
  const closeCity = () => {
    if (collaboration.roomId) { void citySyncRef.current!.request('close').catch(error => showToast(error.message)); return; }
    setScreen(cityReturnScreen);
    if (activeStudent) void loadStudentDesert(activeStudent.id, studentPortalToken).then(result => setDesertSnapshot({ studentId: activeStudent.id, ...result })).catch(() => setDesertSnapshot(null));
  };
  // A read that began before a mutation must never overwrite the newer world.
  // This matters when the same student opens the desert on two devices.
  const desertRevisionRef = useRef(0);
  const desertMutationsInFlightRef = useRef(0);
  const answeredKeys = useRef(new Set<string>());
  const completedRun = useRef(false);
  const [editorStartTab, setEditorStartTab] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [roomStudentName, setRoomStudentName] = useState(initialRoomSession?.studentName || '');
  const [roomCharacter, setRoomCharacter] = useState<StudentRecord['character']>(initialRoomSession?.character as StudentRecord['character']);
  const [studentReadyStep, setStudentReadyStep] = useState<number | null>(initialRoomSession?.view.studentReadyStep ?? null);
  const [sharedGameStates, setSharedGameStates] = useState<Record<string, unknown>>({});
  const [boardOpen, setBoardOpen] = useState(false);
  const [boardItems, setBoardItems] = useState<BoardItem[]>([]);
  const [boardRemotePointer, setBoardRemotePointer] = useState<BoardPoint | null>(null);
  const [readingCover, setReadingCover] = useState<ReadingCoverRect | null>(null);
  const readingCoverRef = useRef<ReadingCoverRect | null>(null);
  const boardPointerTimerRef = useRef<number | null>(null);
  const boardRef = useRef<{ open: boolean; items: BoardItem[] }>({ open: false, items: [] });
  const boardChunksRef = useRef<{ id: string; parts: string[]; total: number; epoch: string; revision: number } | null>(null);
  const boardEpochRef = useRef(crypto.randomUUID());
  const boardSeenEpochRef = useRef('');
  const boardRevisionRef = useRef(0);
  const boardSeenRevisionRef = useRef(0);
  const boardAcknowledgedRef = useRef<string[]>([]);
  const boardPendingRef = useRef<BoardPatch[]>([]);
  const publishBoardRef = useRef<() => void>(() => {});
  const lessonSurfaceRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const cloudSnapshotRef = useRef<WorkspaceSnapshot | null>(null);
  const localRecoveryAppliedRef = useRef(false);
  const localStudentEditVersionRef = useRef(0);
  const savedStudentEditVersionRef = useRef(0);
  const [cloudSaveState, setCloudSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [saveRetryKey, setSaveRetryKey] = useState(0);
  const [lessonSaveInProgress, setLessonSaveInProgress] = useState(false);
  const [lessonSaveMessage, setLessonSaveMessage] = useState('Отправляем изменения в облако.');
  const lessonSaveInProgressRef = useRef(false);

  const collaboration = useLessonRoom({
    onProgress: setScore,
    onStep: () => {},
    onView: incoming => {
      if (collaboration.role !== 'student') return;
      setCurrentStep(incoming.currentStep);
      setScore(incoming.score);
      setShowCompletion(incoming.showCompletion);
      setStudentReadyStep(Number.isInteger(incoming.studentReadyStep) ? incoming.studentReadyStep! : null);
    },
    onAction: action => {
      if (action.role !== 'student') return;
      const readyMatch = /^готово-задание:(\d+)$/.exec(action.label);
      if (readyMatch && collaboration.role === 'teacher') {
        if (Number(readyMatch[1]) !== currentStep) return;
        setStudentReadyStep(Number(readyMatch[1]));
        showToast('Ученик выполнил задание и ждёт перехода.');
        return;
      }
      if (action.label === 'завершил урок' && collaboration.role === 'teacher') void handleFinishLesson();
      if (action.label === 'открыть пустыню' && collaboration.role === 'teacher') void openDesert();
      if (action.label === 'закрыть пустыню' && collaboration.role === 'teacher') closeDesert();
    },
    onClosed: () => {
      showToast('Учитель завершил совместный урок.');
      void collaboration.leave();
      setRoomSession(null);
      setScreen('student-select');
    },
    onDesertAction: action => {
      if (collaboration.role === 'teacher') void performDesertAction(action).catch(error => showToast(error instanceof Error ? error.message : 'Не удалось сохранить оазис.'));
    },
    onInteraction: interaction => {
      if (boardRef.current.open) return;
      const surface = lessonSurfaceRef.current;
      if (!surface) return;
      if (Number.isInteger(interaction.step) && interaction.step !== currentStep) return;
      const controls = Array.from(surface.querySelectorAll<HTMLElement>('button,[role="button"]'));
      const fallbackControl = Number.isInteger(interaction.controlIndex) ? controls[interaction.controlIndex!] : null;
      const target = fallbackControl || findElementAtPath(surface, interaction.path);
      if (!(target instanceof HTMLElement)) return;
      if (target.closest('[data-reading-cover]')) return;
      if (currentGame?.stepKey === 'step14' && target.closest('[data-room-state="read-choose"]')) return;
      if (currentGame?.stepKey === 'step11') return;
      if (interaction.role === 'student' && currentGame?.stepKey === 'step10') return;
      if (interaction.role === 'student' && currentGame?.stepKey === 'step4' && target instanceof HTMLCanvasElement) return;
      const control = target.closest<HTMLElement>('button,[role="button"]') || target;
      if (collaboration.role === 'teacher' && interaction.role === 'student' && /^(дальше|пропустить|завершить|следующее)/i.test(control.textContent?.trim() || '')) return;
      const bounds = surface.getBoundingClientRect();
      const targetBounds = target.getBoundingClientRect();
      const targetX = Number.isFinite(interaction.targetX) ? interaction.targetX : interaction.x;
      const targetY = Number.isFinite(interaction.targetY) ? interaction.targetY : interaction.y;
      const clientX = targetBounds.width > 0 ? targetBounds.left + targetX * targetBounds.width : bounds.left + interaction.x * bounds.width;
      const clientY = targetBounds.height > 0 ? targetBounds.top + targetY * targetBounds.height : bounds.top + interaction.y * bounds.height;
      const isDown = interaction.type === 'pointerdown';
      const isUp = interaction.type === 'pointerup';
      const buttons = isDown || (!isUp && interaction.type === 'pointermove') ? 1 : 0;
      const eventOptions = { bubbles: true, cancelable: true, clientX, clientY, pointerId: 1, pointerType: interaction.pointerType, button: interaction.button, buttons, isPrimary: true };
      control.dispatchEvent(new PointerEvent(interaction.type, eventOptions));
      const mouseType = interaction.type === 'pointerdown' ? 'mousedown' : interaction.type === 'pointermove' ? 'mousemove' : 'mouseup';
      control.dispatchEvent(new MouseEvent(mouseType, { bubbles: true, cancelable: true, clientX, clientY, button: interaction.button, buttons }));
      if (isUp) control.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, button: interaction.button }));
    },
    onGameState: update => {
      if (update.game === 'city-room') { citySyncRef.current?.receive(update.state, update.role); return; }
      if (update.game === 'reading-cover' && update.role === 'teacher' && collaboration.role === 'student') {
        const next = update.state as ReadingCoverRect | null;
        if (next === null || (next && Number.isFinite(next.x) && Number.isFinite(next.y) && Number.isFinite(next.width) && Number.isFinite(next.height) && next.x >= 0 && next.y >= 0 && next.width > 0 && next.height > 0 && next.x + next.width <= 1.001 && next.y + next.height <= 1.001)) {
          readingCoverRef.current = next; setReadingCover(next);
        }
        return;
      }
      if (update.game === 'whiteboard-pointer' && update.role !== collaboration.role) {
        const point = update.state as BoardPoint | null;
        if (boardPointerTimerRef.current !== null) window.clearTimeout(boardPointerTimerRef.current);
        if (point && Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 0 && point.x <= 1000 && point.y >= 0 && point.y <= 600 && boardRef.current.open) {
          setBoardRemotePointer(point);
          boardPointerTimerRef.current = window.setTimeout(() => setBoardRemotePointer(null), 8000);
        } else setBoardRemotePointer(null);
        return;
      }
      if (update.game === 'whiteboard-patch' && update.role === 'student' && collaboration.role === 'teacher' && boardRef.current.open) {
        const patch = update.state as BoardPatch;
        if (typeof patch?.id !== 'string' || !Array.isArray(patch.upserts) || !Array.isArray(patch.deletes)) return;
        if (boardAcknowledgedRef.current.includes(patch.id)) { publishBoardRef.current(); return; }
        const items = mergeBoardPatch(boardRef.current.items, patch);
        boardAcknowledgedRef.current = [...boardAcknowledgedRef.current.slice(-199), patch.id];
        boardRef.current = { ...boardRef.current, items };
        setBoardItems(items);
        publishBoardRef.current();
        return;
      }
      if (update.game === 'whiteboard-snapshot' && update.role === 'teacher' && collaboration.role === 'student') {
        const part = update.state as { id: string; epoch: string; revision: number; index: number; total: number; text: string };
        if (!part || typeof part.id !== 'string' || typeof part.epoch !== 'string' || !Number.isInteger(part.revision) || !Number.isInteger(part.index) || !Number.isInteger(part.total) || part.total < 1 || part.total > 100 || part.index < 0 || part.index >= part.total || typeof part.text !== 'string') return;
        if (part.epoch === boardSeenEpochRef.current && part.revision <= boardSeenRevisionRef.current) return;
        if (boardChunksRef.current?.epoch === part.epoch && boardChunksRef.current.revision > part.revision) return;
        if (!boardChunksRef.current || boardChunksRef.current.id !== part.id) boardChunksRef.current = { id: part.id, parts: new Array(part.total).fill(''), total: part.total, epoch: part.epoch, revision: part.revision };
        const pending = boardChunksRef.current;
        pending.parts[part.index] = part.text;
        if (pending.parts.every(Boolean)) {
          try {
            const snapshot = JSON.parse(pending.parts.join('')) as { open: boolean; items: BoardItem[]; epoch: string; acknowledged: string[]; cover?: ReadingCoverRect | null };
            if (typeof snapshot.open === 'boolean' && Array.isArray(snapshot.items) && typeof snapshot.epoch === 'string' && Array.isArray(snapshot.acknowledged)) {
              if (boardSeenEpochRef.current && boardSeenEpochRef.current !== snapshot.epoch) boardPendingRef.current = [];
              boardSeenEpochRef.current = snapshot.epoch;
              boardSeenRevisionRef.current = part.revision;
              boardPendingRef.current = boardPendingRef.current.filter(patch => !snapshot.acknowledged.includes(patch.id));
              const items = boardPendingRef.current.reduce(mergeBoardPatch, snapshot.items);
              boardRef.current = { open: snapshot.open, items }; setBoardOpen(snapshot.open); setBoardItems(items);
              if (snapshot.cover === null || (snapshot.cover && Number.isFinite(snapshot.cover.x) && Number.isFinite(snapshot.cover.y) && Number.isFinite(snapshot.cover.width) && Number.isFinite(snapshot.cover.height))) { readingCoverRef.current = snapshot.cover; setReadingCover(snapshot.cover); }
            }
          } catch { /* Ignore incomplete or invalid snapshots. */ }
          boardChunksRef.current = null;
        }
        return;
      }
      if (update.game === 'desert' && update.role === 'teacher' && collaboration.role === 'student') {
        const desertState = update.state as { open?: boolean; snapshot?: { studentId: string; desert: DesertState; earned: number } } | null;
        if (!desertState?.open) {
          setShowCompletion(false);
          setScreen('play');
          return;
        }
        if (!desertState.snapshot) return;
        setDesertSnapshot(desertState.snapshot);
        setDesertReturnScreen('play');
        setShowCompletion(false);
        setScreen('desert');
        return;
      }
      if (update.step !== currentStep) return;
      setSharedGameStates(previous => ({ ...previous, [`${update.step}:${update.game}`]: update.state }));
    },
  });

  const cityOptions = {
    role: collaboration.role,
    send: (message: unknown) => collaboration.publishGameState(-3, 'city-room', message),
    read: async (action?: CityAction): Promise<CityRoomWorld> => {
      if (!activeStudent) throw new Error('Сначала выберите карточку ученика.');
      return { studentId: activeStudent.id, snapshot: await cityRequest(activeStudent.id, studentPortalToken, action) };
    },
    onState: (open: boolean, world: CityRoomWorld | null) => {
      setCityWorld(world);
      if (open && world) { cityOpenRef.current = true; setShowCompletion(false); setScreen('city'); }
      else if (cityOpenRef.current) { cityOpenRef.current = false; setShowCompletion(false); setScreen('play'); }
    },
  };
  if (!citySyncRef.current) citySyncRef.current = new CityRoomSync(cityOptions);
  citySyncRef.current.options = cityOptions;
  useEffect(() => {
    if (!collaboration.roomId) return;
    // Presence changes and a heartbeat restore the world after reconnection.
    citySyncRef.current?.broadcast();
    const timer = window.setInterval(() => citySyncRef.current?.broadcast(), 3000);
    return () => window.clearInterval(timer);
  }, [collaboration.roomId, collaboration.status, collaboration.members.length]);
  useEffect(() => () => citySyncRef.current?.dispose(), [collaboration.roomId]);

  publishBoardRef.current = () => {
    if (collaboration.role !== 'teacher' || !collaboration.roomId) return;
    const text = JSON.stringify({ ...boardRef.current, epoch: boardEpochRef.current, acknowledged: boardAcknowledgedRef.current, cover: readingCoverRef.current });
    const total = Math.max(1, Math.ceil(text.length / 16000));
    if (total > 100) { showToast('Доска слишком большая для передачи. Очистите часть рисунков.'); return; }
    const id = crypto.randomUUID();
    const revision = ++boardRevisionRef.current;
    for (let index = 0; index < total; index += 1) collaboration.publishGameState(-2, 'whiteboard-snapshot', { id, epoch: boardEpochRef.current, revision, index, total, text: text.slice(index * 16000, (index + 1) * 16000) });
  };
  useEffect(() => {
    if (collaboration.role !== 'teacher' || collaboration.status !== 'connected') return;
    publishBoardRef.current();
    const timer = window.setInterval(() => publishBoardRef.current(), 4000);
    return () => window.clearInterval(timer);
  }, [collaboration.role, collaboration.status, collaboration.roomId]);
  useEffect(() => {
    if (collaboration.role !== 'student' || collaboration.status !== 'connected') return;
    const timer = window.setInterval(() => {
      for (const patch of boardPendingRef.current) collaboration.publishGameState(-2, 'whiteboard-patch', patch);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [collaboration.role, collaboration.status, collaboration.roomId]);
  useEffect(() => {
    if (screen === 'play') return;
    boardRef.current = { open: false, items: [] };
    setBoardOpen(false);
    setBoardItems([]);
    setBoardRemotePointer(null);
    readingCoverRef.current = null;
    setReadingCover(null);
  }, [screen]);
  useEffect(() => () => { if (boardPointerTimerRef.current !== null) window.clearTimeout(boardPointerTimerRef.current); }, []);

  const changeBoard = (items: BoardItem[]) => {
    const previous = boardRef.current.items;
    boardRef.current = { ...boardRef.current, items };
    setBoardItems(items);
    if (collaboration.role === 'student') {
      const old = new Map(previous.map(item => [item.id, JSON.stringify(item)]));
      const nextIds = new Set(items.map(item => item.id));
      const patch: BoardPatch = { id: crypto.randomUUID(), upserts: items.filter(item => old.get(item.id) !== JSON.stringify(item)), deletes: previous.filter(item => !nextIds.has(item.id)).map(item => item.id) };
      boardPendingRef.current.push(patch);
      collaboration.publishGameState(-2, 'whiteboard-patch', patch);
    } else publishBoardRef.current();
  };
  const toggleBoard = (open: boolean) => {
    boardRef.current = { ...boardRef.current, open };
    setBoardOpen(open);
    if (!open) { setBoardRemotePointer(null); collaboration.publishGameState(-2, 'whiteboard-pointer', null); }
    publishBoardRef.current();
  };
  const changeReadingCover = (next: ReadingCoverRect | null, final = true) => {
    readingCoverRef.current = next;
    setReadingCover(next);
    if (collaboration.role === 'teacher') collaboration.publishGameState(-2, 'reading-cover', next, !final);
  };

  const order = lessonGameOrder(lesson);
  const orderedGames = useMemo(() => order.map(id => {
    const sourceGameId = lesson.gameInstances?.[id]?.sourceGameId || id;
    const source = games.find(game => game.id === sourceGameId) || DEFAULT_GAME_LIBRARY.find(game => game.id === sourceGameId);
    return source ? { ...source, id } : undefined;
  }).filter(Boolean) as GameLibraryItem[], [order.join('|'), games, lesson.gameInstances]);
  const currentGame = orderedGames[currentStep];
  const currentGameConfig = currentGame ? lesson.gameInstances?.[currentGame.id]?.config[currentGame.stepKey] : undefined;
  const activeLesson = currentGameConfig ? { ...lesson, [currentGame.stepKey]: currentGameConfig } as LessonData : lesson;
  const activeStudent = students.find(student => student.id === activeStudentId);
  const lessons = activeStudent?.lessons || [];
  const studentAttempts = activeStudent?.attempts || [];
  const studentName = activeStudent?.name || 'Ученик';
  const displayStudentName = collaboration.role === 'student' ? roomStudentName || 'Ученик' : studentName;

  useEffect(() => {
    if (!activeStudent || (screen !== 'student' && screen !== 'student-portal')) return;
    let cancelled = false;
    void loadStudentDesert(activeStudent.id, studentPortalToken).then(result => {
      if (!cancelled) setDesertSnapshot({ studentId: activeStudent.id, ...result });
    }).catch(() => { if (!cancelled) setDesertSnapshot(null); });
    return () => { cancelled = true; };
  }, [activeStudent?.id, activeStudent?.attempts.length, screen, studentPortalToken]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => setToastMessage(null), 2500);
  };

  useEffect(() => {
    if (screen !== 'desert' || !activeStudent || (collaboration.role === 'student' && !studentPortalToken)) return;
    let cancelled = false;
    const studentId = activeStudent.id;
    const syncDesert = async () => {
      if (desertMutationsInFlightRef.current) return;
      const revision = desertRevisionRef.current;
      try {
        const result = await loadStudentDesert(studentId, studentPortalToken);
        if (!cancelled && !desertMutationsInFlightRef.current && revision === desertRevisionRef.current) {
          setDesertSnapshot({ studentId, ...result });
        }
      } catch {
        // A later action or manual refresh will show an actionable error. Do not
        // interrupt the child with a toast just because a background check failed.
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void syncDesert(); };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    const interval = window.setInterval(() => void syncDesert(), 15000);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(interval);
    };
  }, [screen, activeStudent?.id, studentPortalToken, collaboration.role]);

  /** The lesson used to be written three times in browser storage. Media-heavy lessons can exceed its quota. */
  const saveStudentsLocally = (next: StudentRecord[]) => {
    try {
      localStorage.setItem(STUDENTS_KEY, JSON.stringify(next));
      // The student library is now the canonical local copy; remove obsolete duplicate caches.
      localStorage.removeItem(LESSON_LIBRARY_KEY);
      localStorage.removeItem(ACTIVE_LESSON_KEY);
      return true;
    } catch {
      try {
        // Free only the legacy duplicate copies, then retry the canonical copy once.
        localStorage.removeItem(LESSON_LIBRARY_KEY);
        localStorage.removeItem(ACTIVE_LESSON_KEY);
        localStorage.setItem(STUDENTS_KEY, JSON.stringify(next));
        return true;
      } catch (error) {
        console.warn('Browser storage is full; the cloud copy remains available.', error);
        return false;
      }
    }
  };

  const persistStudents = (next: StudentRecord[]) => {
    localStudentEditVersionRef.current += 1;
    setCloudSaveState('saving');
    setStudents(next);
    if (studentPortalToken) return;
    saveStudentsLocally(next);
  };

  const saveWorkspaceNow = async (snapshot: WorkspaceSnapshot) => {
    if (studentPortalToken || !cloud.session) return true;
    try {
      await cloud.save(snapshot);
      savedStudentEditVersionRef.current = Math.max(savedStudentEditVersionRef.current, localStudentEditVersionRef.current);
      setCloudSaveState('saved');
      return true;
    } catch (error) {
      console.error('Не удалось сразу сохранить урок в облако', error);
      setCloudSaveState('error');
      showToast('Урок сохранён на этом устройстве, но облако не ответило. Не закрывайте страницу и попробуйте ещё раз.');
      return false;
    }
  };

  useEffect(() => {
    if (studentPortalToken || roomSession || !cloud.snapshot || cloud.snapshot === cloudSnapshotRef.current) return;
    if (localStudentEditVersionRef.current !== savedStudentEditVersionRef.current) return;
    const localSnapshot = localWorkspaceAtLoadRef.current;
    const sharedStudent = localSnapshot?.students.some(student => cloud.snapshot?.students.some(cloudStudent => cloudStudent.id === student.id));
    const needsRecovery = Boolean(!localRecoveryAppliedRef.current && localSnapshot && lessonCount(localSnapshot.students) > 0 && (cloud.snapshot.students.length === 0 || (sharedStudent && lessonCount(localSnapshot.students) > lessonCount(cloud.snapshot.students))));
    const snapshot = needsRecovery && localSnapshot ? mergeLocalWorkspace(cloud.snapshot, localSnapshot) : cloud.snapshot;
    cloudSnapshotRef.current = cloud.snapshot;
    if (needsRecovery) {
      localRecoveryAppliedRef.current = true;
      localStudentEditVersionRef.current += 1;
      setCloudSaveState('saving');
      saveStudentsLocally(snapshot.students);
      showToast('Восстановили сохранённые на этом устройстве уроки. Синхронизируем их с облаком…');
    }
    setStudents(snapshot.students);
    setGames(mergeGameLibrary(snapshot.games));
    setLesson(snapshot.lesson);
    setActiveStudentId(snapshot.activeStudentId);
  }, [studentPortalToken, roomSession, cloud.snapshot]);

  useEffect(() => {
    if (studentPortalToken || roomSession || !cloud.session) return;
    const refreshWorkspace = () => {
      if (document.visibilityState === 'visible') void cloud.refresh().catch(() => {});
    };
    const interval = window.setInterval(refreshWorkspace, 10000);
    window.addEventListener('focus', refreshWorkspace);
    document.addEventListener('visibilitychange', refreshWorkspace);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshWorkspace);
      document.removeEventListener('visibilitychange', refreshWorkspace);
    };
  }, [studentPortalToken, roomSession, cloud.session?.user.id, cloud.refresh]);

  useEffect(() => {
    if (roomSession?.role === 'student' || !cloud.session || !cloud.ready) return;
    const snapshot = { students, games, lesson, activeStudentId };
    const editVersion = localStudentEditVersionRef.current;
    let cancelled = false;
    let retryTimer = 0;
    const timer = window.setTimeout(() => {
      void cloud.save(snapshot).then(() => {
        savedStudentEditVersionRef.current = Math.max(savedStudentEditVersionRef.current, editVersion);
        if (editVersion === localStudentEditVersionRef.current) setCloudSaveState('saved');
      }).catch(error => {
        if (cancelled || editVersion !== localStudentEditVersionRef.current) return;
        console.error('Не удалось сохранить данные в облако', error);
        setCloudSaveState('error');
        retryTimer = window.setTimeout(() => setSaveRetryKey(current => current + 1), 5000);
      });
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timer); window.clearTimeout(retryTimer); };
  }, [students, games, lesson, activeStudentId, roomSession?.role, cloud.session?.user.id, cloud.ready, saveRetryKey]);

  useEffect(() => {
    if (!roomSession || collaboration.roomId) return;
    const connect = roomSession.role === 'teacher'
      ? collaboration.host(roomSession.roomId, 'Учитель')
      : collaboration.join(roomSession.roomId, roomSession.studentName || 'Ученик');
    void connect.catch(error => showToast(error instanceof Error ? error.message : 'Не удалось подключиться к комнате.'));
  }, [roomSession, collaboration.roomId]);

  useEffect(() => {
    if (!roomSession || collaboration.role !== 'teacher' || collaboration.status !== 'connected') return;
    const timer = window.setTimeout(() => {
      void saveLessonRoomView(roomSession.roomId, { currentStep, score, showCompletion, studentReadyStep })
        .catch(error => showToast(error instanceof Error ? error.message : 'Не удалось сохранить состояние комнаты.'));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [roomSession, collaboration.role, collaboration.status, currentStep, score, showCompletion, studentReadyStep]);

  useEffect(() => {
    if (!roomSession) return;
    const remaining = new Date(roomSession.expiresAt).getTime() - Date.now();
    if (remaining <= 0) {
      void collaboration.leave();
      setRoomSession(null);
      showToast('Срок действия комнаты закончился.');
      return;
    }
    const timer = window.setTimeout(() => {
      void collaboration.leave();
      setRoomSession(null);
      showToast('Срок действия комнаты закончился.');
      setScreen('student-select');
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [roomSession]);

  useEffect(() => {
    const surface = lessonSurfaceRef.current;
    if (!surface || !collaboration.roomId || collaboration.status !== 'connected') return;
    const publishPointer = (event: PointerEvent, clickAt?: number) => {
      const bounds = surface.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      collaboration.publishCursor(x, y, clickAt);
    };
    const publishInteraction = (event: PointerEvent, type: RoomInteraction['type']) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      if (event.target.closest('[data-reading-cover]')) return;
      const bounds = surface.getBoundingClientRect();
      const path = getElementPath(surface, event.target);
      if (!path) return;
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const control = event.target.closest<HTMLElement>('button,[role="button"]');
      const targetBounds = (control || event.target).getBoundingClientRect();
      const targetX = (event.clientX - targetBounds.left) / targetBounds.width;
      const targetY = (event.clientY - targetBounds.top) / targetBounds.height;
      const controls = Array.from(surface.querySelectorAll('button,[role="button"]'));
      const controlIndex = control ? controls.indexOf(control) : -1;
      collaboration.publishInteraction({ type, path, x, y, targetX, targetY, pointerType: event.pointerType, button: event.button, step: currentStep, controlIndex: controlIndex >= 0 ? controlIndex : undefined });
    };
    const onMove = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      publishPointer(event);
      if (activePointerId.current === event.pointerId) publishInteraction(event, 'pointermove');
    };
    const onDown = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      activePointerId.current = event.pointerId;
      publishPointer(event, Date.now());
      publishInteraction(event, 'pointerdown');
      const target = event.target instanceof Element ? event.target.closest('button,[role="button"]') : null;
      const label = target?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 70);
      if (label) collaboration.publishAction(label);
    };
    const onUp = (event: PointerEvent) => {
      if (!event.isTrusted || activePointerId.current !== event.pointerId) return;
      publishInteraction(event, 'pointerup');
      activePointerId.current = null;
    };
    const onLeave = () => collaboration.publishCursor(-1, -1);
    surface.addEventListener('pointermove', onMove, { passive: true });
    surface.addEventListener('pointerdown', onDown, { passive: true });
    surface.addEventListener('pointerup', onUp, { passive: true });
    surface.addEventListener('pointercancel', onUp, { passive: true });
    surface.addEventListener('pointerleave', onLeave, { passive: true });
    return () => {
      surface.removeEventListener('pointermove', onMove);
      surface.removeEventListener('pointerdown', onDown);
      surface.removeEventListener('pointerup', onUp);
      surface.removeEventListener('pointercancel', onUp);
      surface.removeEventListener('pointerleave', onLeave);
    };
  }, [collaboration.roomId, collaboration.status, screen, currentStep]);

  useEffect(() => {
    if (collaboration.role !== 'teacher' || !collaboration.roomId || collaboration.status !== 'connected' || screen !== 'play') return;
    const publish = () => collaboration.publishView({ currentStep, score, showCompletion, studentReadyStep });
    publish();
    const timer = window.setInterval(publish, 1500);
    return () => window.clearInterval(timer);
  }, [collaboration.role, collaboration.roomId, collaboration.status, collaboration.members.length, screen, currentStep, score, showCompletion, studentReadyStep]);

  const updateActiveStudentLessons = (nextLessons: LessonData[]) => {
    if (!activeStudent) return null;
    const nextStudents = students.map(student => student.id === activeStudent.id
      ? { ...student, lessons: nextLessons.map(cloneLesson) }
      : student);
    persistStudents(nextStudents);
    return nextStudents;
  };

  const getLessonStatus = (item: LessonData): LessonStatus => {
    if (item.manualStatus) return item.manualStatus;
    return studentAttempts.some(attempt => attempt.lessonId === item.id) ? 'completed' : 'in-progress';
  };

  const getLessonCompletedAt = (item: LessonData) => studentAttempts
    .filter(attempt => attempt.lessonId === item.id)
    .map(attempt => attempt.completedAt)
    .filter(Boolean)
    .sort((first, second) => new Date(second).getTime() - new Date(first).getTime())[0];

  const handleLessonStatusChange = (lessonId: string, status?: LessonStatus) => {
    updateActiveStudentLessons(lessons.map(item => {
      if (item.id !== lessonId) return item;
      if (status) return { ...item, manualStatus: status };
      const { manualStatus: _manualStatus, ...automaticLesson } = item;
      return automaticLesson;
    }));
  };

  const prepareLessonSave = async (updated: LessonData) => {
    const pendingLesson = { ...updated, isDraft: updated.isDraft && !updated.title.trim() };
    const exists = lessons.some(item => item.id === pendingLesson.id);
    const pendingLessons = exists
      ? lessons.map(item => item.id === pendingLesson.id ? cloneLesson(pendingLesson) : item)
      : [cloneLesson(pendingLesson), ...lessons];
    const pendingStudents = activeStudent
      ? students.map(student => student.id === activeStudent.id ? { ...student, lessons: pendingLessons.map(cloneLesson) } : student)
      : students;
    setLessonSaveMessage('Проверяем файлы урока…');
    try {
      return await cloud.prepareMedia({ students: pendingStudents, games, lesson: pendingLesson, activeStudentId }, progress => {
        setLessonSaveMessage(progress.total
          ? `Загружаем файлы урока: ${progress.completed} из ${progress.total}…`
          : 'Отправляем изменения в облако…');
      });
    } catch (error) {
      console.warn('Не удалось вынести файлы урока в отдельное хранилище', error);
      setLessonSaveMessage('Сохраняем урок обычным способом…');
      showToast('Файлы пока сохраняются обычным способом — данные урока не потеряны.');
      return { students: pendingStudents, games, lesson: pendingLesson, activeStudentId };
    }
  };

  const handleSaveLesson = async (updated: LessonData) => {
    if (lessonSaveInProgressRef.current) return;
    lessonSaveInProgressRef.current = true;
    setLessonSaveInProgress(true);
    try {
      const prepared = await prepareLessonSave(updated);
      const savedLesson = prepared.lesson;
      setLesson(savedLesson);
      if (activeStudent) persistStudents(prepared.students);
      setLessonSaveMessage('Сохраняем урок в облаке…');
      const synced = await saveWorkspaceNow(prepared);
      showToast(synced ? 'Урок сохранён в библиотеку и облако' : 'Урок сохранён в библиотеку');
    } finally {
      lessonSaveInProgressRef.current = false;
      setLessonSaveInProgress(false);
    }
  };

  const handleSaveBuiltLesson = async (updated: LessonData, playAfterSave: boolean) => {
    if (lessonSaveInProgressRef.current) return;
    lessonSaveInProgressRef.current = true;
    setLessonSaveInProgress(true);
    try {
      const prepared = await prepareLessonSave(updated);
      const savedLesson = prepared.lesson;
      setLesson(savedLesson);
      setCurrentStep(0);
      if (activeStudent) persistStudents(prepared.students);
      setLessonSaveMessage('Сохраняем урок в облаке…');
      const synced = await saveWorkspaceNow(prepared);
      showToast(synced ? 'Урок добавлен в библиотеку и облако' : 'Урок добавлен в библиотеку');
      if (playAfterSave) resetSessionScore();
      setScreen(playAfterSave ? 'play' : 'library');
    } finally {
      lessonSaveInProgressRef.current = false;
      setLessonSaveInProgress(false);
    }
  };

  const handlePreviewBuiltLesson = (updated: LessonData) => {
    setLesson(cloneLesson(updated));
    setCurrentStep(0);
    resetSessionScore();
    setScreen('preview');
  };

  const handleOpenLesson = (item: LessonData, destination: 'play' | 'edit') => {
    const active = cloneLesson(item);
    setLesson(active);
    setCurrentStep(0);
    setEditorStartTab(0);
    if (destination === 'play') resetSessionScore();
    try { localStorage.setItem(ACTIVE_LESSON_KEY, JSON.stringify(active)); } catch { /* use the in-memory lesson */ }
    setBuilderEditing(destination === 'edit');
    setScreen(destination === 'edit' ? 'builder' : 'play');
  };

  const handleNewLesson = (preselectedGameId?: string) => {
    const draft = cloneLesson(defaultLessonY);
    draft.id = `lesson-${crypto.randomUUID()}`;
    draft.title = 'Новый урок';
    draft.subtitle = '';
    draft.targetLetter = '';
    draft.gameOrder = preselectedGameId ? [preselectedGameId] : [];
    draft.isDraft = false;
    setLesson(draft);
    setBuilderEditing(false);
    setCurrentStep(0);
    setScreen('builder');
  };

  const handleUseGameInLesson = (gameId: string) => {
    const existingDraft = lessons.find(item => item.isDraft);
    const draft = existingDraft ? cloneLesson(existingDraft) : cloneLesson(defaultLessonY);
    if (!existingDraft) {
      draft.id = `lesson-${crypto.randomUUID()}`;
      draft.title = '';
      draft.subtitle = '';
      draft.targetLetter = '';
      draft.gameOrder = [];
      draft.isDraft = true;
    }
    if (draft.gameOrder?.includes(gameId)) {
      showToast('Эта игра уже добавлена в черновик урока');
      return;
    }
    draft.gameOrder = [...(draft.gameOrder || []), gameId];
    setLesson(draft);
    setCurrentStep(0);
    try { localStorage.setItem(ACTIVE_LESSON_KEY, JSON.stringify(draft)); } catch { /* library copy is still saved below */ }
    updateActiveStudentLessons(existingDraft
      ? lessons.map(item => item.id === draft.id ? cloneLesson(draft) : item)
      : [cloneLesson(draft), ...lessons]);
    showToast(existingDraft ? 'Игра добавлена в черновик урока' : 'Создан черновик урока — добавляйте в него другие игры');
  };

  const handleCreateGame = (game: GameLibraryItem) => {
    const custom = [...games.filter(item => item.custom), game];
    const next = [...DEFAULT_GAME_LIBRARY, ...custom];
    setGames(next);
    try { localStorage.setItem(GAME_LIBRARY_KEY, JSON.stringify(custom)); } catch { showToast('Не удалось сохранить игру в библиотеку'); }
    showToast('Новая игра добавлена в библиотеку');
  };

  const handleDeleteLesson = (id: string) => {
    const next = lessons.filter(item => item.id !== id);
    updateActiveStudentLessons(next);
    showToast('Урок удалён из библиотеки');
  };

  const handleOpenStepInEditor = (index: number) => {
    const game = orderedGames[index];
    if (game?.stepKey === 'step13' || game?.stepKey === 'step14' || game?.stepKey === 'step15' || game?.stepKey === 'step16' || game?.stepKey === 'step17' || game?.stepKey === 'step18') { setBuilderEditing(true); setScreen('builder'); return; }
    setEditorStartTab(game ? gameStepIndex(game.stepKey as GameStepKey) + 1 : 0);
    setScreen('edit');
  };

  const handleGoToStep = (index: number) => {
    if (roomSession?.role === 'student') {
      if (index > currentStep) {
        void collaboration.publishAction(`готово-задание:${currentStep}`);
        setStudentReadyStep(currentStep);
        showToast('Учителю отправлен сигнал: задание выполнено. Он переключит урок, когда будет готов.');
      } else showToast('Переходами между заданиями управляет учитель.');
      return;
    }
    const next = Math.max(0, Math.min(index, orderedGames.length - 1));
    if (next !== currentStep) playTransitionSound();
    if (next !== currentStep) setStudentReadyStep(null);
    setCurrentStep(next);
    if (collaboration.role === 'student') void collaboration.publishStep(next);
  };

  const handleToggleSound = () => {
    const isNowActive = toggleSound();
    setMuted(!isNowActive);
    showToast(isNowActive ? '🔊 Звуковые эффекты включены' : '🔇 Звуковые эффекты выключены');
  };

  const goNext = () => handleGoToStep(currentStep + 1);
  const goPrevious = () => handleGoToStep(currentStep - 1);
  const wide = screen === 'library' || screen === 'builder' || screen === 'student' || screen === 'student-select' || screen === 'student-portal';

  const resetSessionScore = () => {
    setScore(0);
    answeredKeys.current = new Set();
    completedRun.current = false;
    setShowCompletion(false);
  };

  const handleSelectStudent = (id: string) => {
    setActiveStudentId(id);
    try { localStorage.setItem(ACTIVE_STUDENT_KEY, id); } catch { /* selection remains active until the page closes */ }
    resetSessionScore();
    setScreen('library');
  };

  const handleCreateStudent = (name: string) => {
    const student: StudentRecord = { id: `student-${crypto.randomUUID()}`, name, attempts: [], lessons: [] };
    persistStudents([...students, student]);
    setActiveStudentId(student.id);
    try { localStorage.setItem(ACTIVE_STUDENT_KEY, student.id); } catch { /* keep selected in memory */ }
    resetSessionScore();
    setScreen('library');
  };

  const handleCorrectAnswer = (answerId: string, points = 10) => {
    const key = `${lesson.id}:${currentGame?.id || currentStep}:${answerId}`;
    if (answeredKeys.current.has(key)) return;
    answeredKeys.current.add(key);
    setScore(previous => previous + points);
    if (collaboration.role === 'student') void collaboration.publishProgress(score + points);
  };

  const handleFinishLesson = async () => {
    if (roomSession?.role === 'student') {
      collaboration.publishAction('завершил урок');
      showToast('Учитель завершит урок, когда будет готово.');
      return;
    }
    if (!completedRun.current && activeStudent) {
      completedRun.current = true;
      const learningProgress = collectLessonLearningProgress(lesson, orderedGames.map(game => ({
        stepKey: game.stepKey,
        config: lesson.gameInstances?.[game.id]?.config[game.stepKey],
      })));
      if (studentPortalToken) {
        try {
          const attempt = await saveStudentPortalAttempt(studentPortalToken, lesson.id, score, learningProgress);
          const next = students.map(student => student.id === activeStudent.id ? { ...student, attempts: [...student.attempts, attempt], learningProgress: mergeLearningProgress(student.learningProgress, learningProgress) } : student);
          persistStudents(next);
          showToast('Результат сохранён в кабинете');
        } catch (error) {
          completedRun.current = false;
          showToast(error instanceof Error ? error.message : 'Не удалось сохранить результат');
          return;
        }
      } else {
        const attempt: LessonAttempt = { id: crypto.randomUUID(), lessonId: lesson.id, lessonTitle: lesson.title, points: score, completedAt: new Date().toISOString() };
        const next = students.map(student => student.id === activeStudent.id ? { ...student, attempts: [...student.attempts, attempt], learningProgress: mergeLearningProgress(student.learningProgress, learningProgress), parentReports: [...(student.parentReports || []), createParentReport(lesson, attempt, games)] } : student);
        persistStudents(next);
        if (cloud.session) {
          try { await cloud.save({ students: next, games, lesson, activeStudentId }); }
          catch (error) {
            completedRun.current = false;
            showToast(error instanceof Error ? error.message : 'Не удалось сохранить результат урока.');
            return;
          }
        }
      }
    }
    setShowCompletion(true);
  };

  const openDesert = async () => {
    if (collaboration.role === 'student' && !studentPortalToken) {
      collaboration.publishAction('открыть пустыню');
      showToast('Открываем пустыню вместе с учителем…');
      return;
    }
    if (!activeStudent || desertLoading) { if (!activeStudent) showToast('Сначала выберите карточку ученика.'); return; }
    setDesertLoading(true);
    const revision = ++desertRevisionRef.current;
    try {
      const result = await loadStudentDesert(activeStudent.id, studentPortalToken);
      if (revision !== desertRevisionRef.current) return;
      setDesertSnapshot({ studentId: activeStudent.id, ...result });
      setDesertReturnScreen(screen === 'student' ? 'student' : studentPortalToken ? 'student-portal' : 'play');
      setShowCompletion(false);
      setScreen('desert');
      if (collaboration.role === 'teacher') {
        collaboration.publishGameState(-1, 'desert', {
          open: true,
          snapshot: { studentId: activeStudent.id, ...result },
        });
      }
    } catch (error) { showToast(error instanceof Error ? error.message : 'Не удалось открыть пустыню.'); }
    finally { setDesertLoading(false); }
  };

  const refreshDesertWorld = async (): Promise<DesertState> => {
    const studentId = desertSnapshot?.studentId || activeStudent?.id;
    if (!studentId) throw new Error('Карточка ученика не найдена.');
    if (collaboration.role === 'student' && !studentPortalToken) {
      throw new Error('Мир обновляет учитель в комнате.');
    }
    const revision = desertRevisionRef.current;
    const result = await loadStudentDesert(studentId, studentPortalToken);
    if (desertMutationsInFlightRef.current || revision !== desertRevisionRef.current) {
      return desertSnapshot?.desert || result.desert;
    }
    setDesertSnapshot({ studentId, ...result });
    return result.desert;
  };

  const performDesertAction = async (action: DesertAction): Promise<DesertState> => {
    if (collaboration.role === 'student' && !studentPortalToken) {
      if (!desertSnapshot) throw new Error('Дождись, пока учитель откроет пустыню.');
      const preview = applyDesertAction(desertSnapshot.desert, desertSnapshot.earned, action);
      collaboration.publishDesertAction(action);
      return preview;
    }
    const studentId = desertSnapshot?.studentId || activeStudent?.id;
    if (!studentId) throw new Error('Карточка ученика не найдена.');
    ++desertRevisionRef.current;
    desertMutationsInFlightRef.current += 1;
    try {
      const result = await mutateStudentDesert(studentId, studentPortalToken, action);
      setDesertSnapshot({ studentId, ...result });
      if (collaboration.role === 'teacher') {
        collaboration.publishGameState(-1, 'desert', {
          open: true,
          snapshot: { studentId, ...result },
        });
      }
      return result.desert;
    } finally {
      desertMutationsInFlightRef.current = Math.max(0, desertMutationsInFlightRef.current - 1);
    }
  };

  const closeDesert = () => {
    if (collaboration.role === 'student' && !studentPortalToken) collaboration.publishAction('закрыть пустыню');
    if (collaboration.role === 'teacher') collaboration.publishGameState(-1, 'desert', { open: false });
    setScreen(collaboration.roomId ? 'play' : desertReturnScreen);
    setShowCompletion(false);
  };

  const handleStudentName = (name: string) => {
    if (!activeStudent) return;
    persistStudents(students.map(student => student.id === activeStudent.id ? { ...student, name } : student));
  };

  const awardStudentPoints = async (points: number) => {
    if (!activeStudent || !cloud.session || !Number.isInteger(points) || points < 1 || points > 5000) throw new Error('Введите от 1 до 5000 баллов.');
    const studentId = activeStudent.id;
    const award: LessonAttempt = { id: crypto.randomUUID(), lessonId: 'teacher-award', lessonTitle: 'Начислено учителем', points, completedAt: new Date().toISOString(), source: 'teacher' };
    const next = students.map(student => student.id === studentId ? { ...student, attempts: [...student.attempts, award] } : student);
    await cloud.save({ students: next, games, lesson, activeStudentId });
    persistStudents(next);
    setDesertSnapshot(previous => previous?.studentId === studentId ? { ...previous, earned: previous.earned + points } : previous);
    try {
      const result = await loadStudentDesert(studentId);
      setDesertSnapshot({ studentId, ...result });
    } catch { showToast('Баллы сохранены. Обновите страницу, чтобы проверить баланс пустыни.'); }
  };

  const createClassroom = async (name: string) => {
    if (!cloud.session) throw new Error('Чтобы создать комнату, войдите в кабинет учителя.');
    setLessonSaveInProgress(true);
    try {
      setLessonSaveMessage('Подготавливаем изображения и видео для ученика…');
      const prepared = await cloud.prepareMedia({ students, games, lesson, activeStudentId }, progress => {
        setLessonSaveMessage(`Подготавливаем файлы урока: ${progress.completed} из ${progress.total}.`);
      });
      setStudents(prepared.students);
      setGames(mergeGameLibrary(prepared.games));
      setLesson(prepared.lesson);
      setLessonSaveMessage('Создаём защищённую комнату…');
      const session = await createLessonRoomSession({
        lesson: prepared.lesson,
        games: prepared.games,
        view: { currentStep, score, showCompletion },
        studentName,
        studentId: activeStudentId || undefined,
        character: activeStudent?.character,
      });
      const active: ActiveRoomSession = { ...session, role: 'teacher' };
      setRoomSession(active);
      await collaboration.host(session.roomId, name || 'Учитель');
      const url = new URL(window.location.href);
      url.search = new URLSearchParams({ room: session.roomId, token: session.token, role: 'teacher' }).toString();
      window.history.replaceState(null, '', url.toString());
      return session.roomId;
    } finally {
      setLessonSaveInProgress(false);
    }
  };

  const roomLink = roomSession ? `${window.location.origin}${window.location.pathname}?${new URLSearchParams({ room: roomSession.roomId, token: roomSession.token, role: 'student' }).toString()}` : undefined;
  const leaveClassroom = async () => {
    if (roomSession?.role === 'teacher') {
      collaboration.publishClosed();
      await closeLessonRoomSession(roomSession.roomId);
    }
    await collaboration.leave();
    setRoomSession(null);
    const url = new URL(window.location.href);
    url.search = '';
    window.history.replaceState(null, '', url.toString());
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-between p-3 md:p-6 bg-cover bg-center bg-no-repeat relative font-sans text-slate-800" style={{ backgroundImage: `linear-gradient(rgba(253, 232, 244, 0.75), rgba(245, 235, 255, 0.82)), url('https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1920&q=80')`, backgroundAttachment: 'fixed' }}>
      {lessonSaveInProgress && <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/45 p-5 backdrop-blur-sm" role="status" aria-live="assertive" aria-label="Сохраняем урок">
        <div className="w-full max-w-sm rounded-3xl border-2 border-pink-100 bg-white px-7 py-8 text-center shadow-2xl">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-pink-50 text-pink-600"><Loader2 className="h-7 w-7 animate-spin" /></div>
          <h2 className="mt-4 text-lg font-black text-slate-800">Сохраняем урок…</h2>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-500">{lessonSaveMessage} Пожалуйста, не закрывайте страницу и не нажимайте кнопки — это может занять несколько секунд.</p>
        </div>
      </div>}
      {toastMessage && <div className="fixed top-4 right-4 z-50 bg-slate-900/90 text-white font-bold text-xs md:text-sm px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-white/20"><Check className="w-4 h-4 text-emerald-400" />{toastMessage}</div>}

      <header className={`w-full ${wide ? 'max-w-6xl' : 'max-w-2xl'} bg-white/90 backdrop-blur-md rounded-2xl px-3 py-2 md:px-5 md:py-2.5 shadow-md border-2 border-pink-200 flex flex-wrap items-center justify-between gap-2 mb-4`}>
        <div className="flex min-w-0 items-center gap-2"><div className="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-400 text-white flex items-center justify-center font-black text-sm shadow-xs">{screen === 'library' || screen === 'student-select' || screen === 'student-portal' ? <BookOpen className="w-4 h-4" /> : screen === 'builder' ? <Edit3 className="w-4 h-4" /> : lesson.targetLetter || 'Й'}</div><div className="min-w-0"><div className="truncate max-w-[210px] sm:max-w-sm font-black text-xs md:text-sm text-slate-800">{screen === 'library' ? `Уроки · ${studentName}` : screen === 'student-select' ? 'Выбор ученика' : screen === 'student-portal' ? `Кабинет · ${studentName}` : screen === 'builder' ? 'Создание нового урока' : screen === 'preview' ? `Предпросмотр: ${lesson.title || 'Новый урок'}` : lesson.title}</div><div className="text-[10px] text-pink-600 font-bold hidden sm:block">{screen === 'play' ? `🎮 Ученик: ${displayStudentName}` : screen === 'preview' ? '👀 Проверка урока до сохранения' : screen === 'edit' ? '✏️ Режим конструктора' : screen === 'builder' ? 'Соберите занятие из игр' : screen === 'student-select' ? 'Выберите или создайте карточку' : screen === 'student-portal' ? 'Твои занятия и успехи' : 'Пространство учителя'}</div></div></div>
        <div className="flex items-center gap-1.5">
          {screen === 'play' && <button onClick={handleToggleSound} title={muted ? 'Включить звуковые эффекты' : 'Выключить звуковые эффекты'} className="p-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200">{muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-pink-600" />}</button>}
          {screen === 'play' && !studentPortalToken && roomSession?.role !== 'student' && <button onClick={() => toggleBoard(true)} className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-black text-white">Открыть доску</button>}
          {screen === 'play' && roomSession?.role !== 'student' && <button onClick={handleFinishLesson} className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-white shadow"><Award className="h-3.5 w-3.5" />Завершить урок</button>}
          {screen === 'play' && <button onClick={() => { setShowCompletion(false); void (roomSession ? leaveClassroom() : collaboration.leave()); setScreen(studentPortalToken ? 'student-portal' : 'library'); }} aria-label={studentPortalToken ? 'Вернуться в кабинет ученика' : 'Выйти из урока к списку уроков'} className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600"><Library className="h-3.5 w-3.5" />{studentPortalToken ? 'В кабинет' : 'Из урока'}</button>}
          {(screen === 'edit' || screen === 'builder') && <button onClick={() => setScreen('library')} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 font-black text-xs border border-pink-200"><Library className="w-3.5 h-3.5" /><span className="hidden sm:inline">Мои уроки</span></button>}
          {screen === 'play' && !studentPortalToken && roomSession?.role !== 'student' && <button onClick={() => handleOpenStepInEditor(currentStep)} title="Редактировать текущее задание" className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 font-black text-xs border border-pink-200"><Edit3 className="w-3.5 h-3.5" /><span className="hidden sm:inline">Редактировать шаг</span></button>}
          {screen === 'preview' && <button onClick={() => setScreen('builder')} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 font-black text-xs border border-pink-200"><Edit3 className="w-3.5 h-3.5" />Вернуться к редактированию</button>}
          {screen === 'edit' && <button onClick={() => { playTransitionSound(); setScreen('play'); }} className="flex items-center gap-1 px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs shadow-md"><Play className="w-3.5 h-3.5 fill-white" />В игру ▶</button>}
        </div>
      </header>

      <main className={`w-full ${wide ? 'max-w-6xl' : 'max-w-2xl'} flex-1 flex flex-col items-center justify-center`}>
        {screen === 'play' && !studentPortalToken && (!roomSession || roomSession.role === 'teacher') && <ClassroomPanel configured={collaboration.configured} roomId={collaboration.roomId} roomLink={roomLink} expiresAt={roomSession?.expiresAt} role={collaboration.role} status={collaboration.status} statusMessage={collaboration.statusMessage} members={collaboration.members} lastAction={collaboration.lastAction} onCreate={createClassroom} onJoin={collaboration.join} onLeave={leaveClassroom} />}
        {screen === 'student-select' && <StudentSelection students={students} onSelect={handleSelectStudent} onCreate={handleCreateStudent} />}
        {screen === 'student-portal' && activeStudent && <StudentPortalDashboard onOpenCity={() => void openCity()} student={activeStudent} availablePoints={desertSnapshot?.studentId === activeStudent.id ? desertBalance(desertSnapshot.earned, desertSnapshot.desert) : null} onStart={item => handleOpenLesson(item, 'play')} />}
        {screen === 'library' && <TeacherWorkspace lessons={lessons} games={games} onNewLesson={handleNewLesson} onUseGameInLesson={handleUseGameInLesson} onOpenLesson={handleOpenLesson} onDeleteLesson={handleDeleteLesson} getLessonStatus={getLessonStatus} getLessonCompletedAt={getLessonCompletedAt} onLessonStatusChange={handleLessonStatusChange} onCreateGame={handleCreateGame} onOpenStudent={() => setScreen('student')} studentName={studentName} onSwitchStudent={() => setScreen('student-select')} />}
        {screen === 'student' && activeStudent && <StudentProfile studentId={activeStudent.id} name={studentName} attempts={studentAttempts} lessons={lessons} games={games} learningProgress={activeStudent.learningProgress} teacherNotes={activeStudent.teacherNotes || ''} parentReports={activeStudent.parentReports || []} saveState={cloudSaveState} onNameChange={handleStudentName} onLearningProgressChange={learningProgress => persistStudents(students.map(student => student.id === activeStudent.id ? { ...student, learningProgress } : student))} onTeacherNotesChange={teacherNotes => persistStudents(students.map(student => student.id === activeStudent.id ? { ...student, teacherNotes } : student))} onParentReportsChange={parentReports => persistStudents(students.map(student => student.id === activeStudent.id ? { ...student, parentReports } : student))} onBack={() => setScreen('library')} onCreatePortalLink={createStudentPortalLink} character={activeStudent.character} onCharacterChange={character => persistStudents(students.map(student => student.id === activeStudent.id ? { ...student, character } : student))} desertBalance={desertSnapshot?.studentId === activeStudent.id ? desertBalance(desertSnapshot.earned, desertSnapshot.desert) : null} onAwardPoints={awardStudentPoints} onOpenCity={() => void openCity()} onOpenDesert={() => void openDesert()} />}
        {screen === 'builder' && <LessonBuilder key={lesson.id} initialLesson={lesson} games={games} student={activeStudent} isEditing={builderEditing} onBack={() => setScreen('library')} onSave={handleSaveBuiltLesson} onPreview={handlePreviewBuiltLesson} />}
        {screen === 'edit' && <LessonEditor lesson={lesson} onSave={handleSaveLesson} onClose={() => setScreen('play')} activeStepTab={editorStartTab} />}
        {(screen === 'play' || screen === 'preview') && <div ref={lessonSurfaceRef} data-lesson-paused={boardOpen || undefined} className={`w-full ${currentGame?.stepKey === 'step18' ? 'max-w-[1100px]' : 'max-w-[650px]'} bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl border-2 border-pink-200 p-4 md:p-7 relative text-center`}>
          {readingCover && <ReadingCover rect={readingCover} surfaceRef={lessonSurfaceRef} editable={roomSession?.role !== 'student'} onChange={(rect, final) => changeReadingCover(rect, final)} />}
          {collaboration.remoteCursors.filter(cursor => cursor.x >= 0 && cursor.x <= 1 && cursor.y >= 0 && cursor.y <= 1).map(cursor => <div key={cursor.id} className={`pointer-events-none absolute z-[60] transition-[left,top] duration-75 ${cursor.role === 'teacher' ? 'text-violet-700' : 'text-emerald-700'}`} style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}>
            {cursor.role === 'teacher'
              ? <svg aria-label="Указка учителя" viewBox="0 0 28 42" className="block h-10 w-7 drop-shadow-md" style={{ transform: 'translate(-2px, -2px)' }}>
                  <path d="M2 2v31l8-8 6 15 6-2-6-15 10-1L2 2Z" fill="#f97316" stroke="#7c2d12" strokeWidth="2.5" strokeLinejoin="round" />
                  <path d="m6 8 13 12-7 .7-6 6.2V8Z" fill="#fed7aa" opacity=".95" />
                </svg>
              : <><MousePointer2 className="h-6 w-6 fill-emerald-300 drop-shadow" /><span className="ml-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white shadow">{cursor.name || 'Ученик'}</span></>}
          </div>)}
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700">⭐ {score} баллов</div>
          <div className="flex justify-center items-center gap-2 mb-5">{orderedGames.map((game, idx) => { const isActive = currentStep === idx; const isCompleted = currentStep > idx; return <button key={`${game.id}-${idx}`} onClick={() => handleGoToStep(idx)} title={`${idx + 1}. ${game.title}`} className={`w-7 h-7 md:w-8 md:h-8 rounded-full font-black text-xs md:text-sm flex items-center justify-center transition-all duration-200 ${isActive ? 'bg-pink-500 text-white scale-110 shadow-md ring-3 ring-pink-200' : isCompleted ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600 hover:bg-pink-100'}`}>{idx + 1}</button>; })}</div>
          <div className="min-h-[360px] flex flex-col items-center justify-center">
            {currentGame?.stepKey === 'step1' && <Step1Coloring config={activeLesson.step1} onNext={goNext} onCorrectAnswer={(id, count) => handleCorrectAnswer(id, (count || 1) * 10)} onEditStep={() => handleOpenStepInEditor(currentStep)} />}
            {currentGame?.stepKey === 'step2' && <Step2Falling config={activeLesson.step2} onPrev={goPrevious} onNext={goNext} onCorrectAnswer={handleCorrectAnswer} sharedSeed={collaboration.roomId || undefined} paused={boardOpen} />}
            {currentGame?.stepKey === 'step3' && <Step3Maze config={activeLesson.step3} onPrev={goPrevious} onNext={goNext} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step4' && <Step4Drawing config={activeLesson.step4} onPrev={goPrevious} onNext={goNext} remoteEvent={sharedGameStates[`${currentStep}:drawing`] as DrawingSyncEvent | undefined} onDrawingEvent={event => collaboration.publishGameState(currentStep, 'drawing', event)} />}
            {currentGame?.stepKey === 'step5' && <Step5WordFill config={activeLesson.step5} onPrev={goPrevious} onNext={goNext} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step6' && <Step6ReadingCards config={activeLesson.step6} onPrev={goPrevious} onNext={goNext} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step7' && <Step7TextReading config={activeLesson.step7} onPrev={goPrevious} onNext={goNext} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step8' && <Step8BuildHouse config={activeLesson.step8} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step9' && <Step9Memory config={activeLesson.step9} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} sharedSeed={collaboration.roomId || undefined} paused={boardOpen} />}
            {currentGame?.stepKey === 'step10' && <Step10FillJar config={activeLesson.step10} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} sharedSeed={collaboration.roomId || undefined} sharedState={sharedGameStates[`${currentStep}:fill-jar`] as FillJarSharedState | undefined} onStateChange={(state, throttle) => collaboration.publishGameState(currentStep, 'fill-jar', state, throttle)} />}
            {currentGame?.stepKey === 'step11' && <Step11SpeedSyllables config={activeLesson.step11} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} sharedSeed={collaboration.roomId ? `${collaboration.roomId}:${currentStep}` : undefined} sharedState={sharedGameStates[`${currentStep}:speed-syllables`] as SpeedSyllablesSharedState | undefined} isTeacher={collaboration.role === 'teacher'} onStateChange={state => collaboration.publishGameState(currentStep, 'speed-syllables', state)} paused={boardOpen} />}
            {currentGame?.stepKey === 'step12' && <Step12RocketSyllables config={activeLesson.step12} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step13' && <Step13ReadAndColor config={activeLesson.step13} onPrev={goPrevious} onNext={goNext} onCorrectAnswer={handleCorrectAnswer} />}
            {currentGame?.stepKey === 'step14' && <Step14ReadAndChoose config={activeLesson.step14} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} inRoom={Boolean(collaboration.roomId)} sharedState={sharedGameStates[`${currentStep}:read-choose`] as ReadChooseSharedState | undefined} onStateChange={state => collaboration.publishGameState(currentStep, 'read-choose', state)} />}
            {currentGame?.stepKey === 'step15' && <Step15MovementWarmup config={activeLesson.step15} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} paused={boardOpen} />}
            {currentGame?.stepKey === 'step16' && <Step16SentencePictureMatch config={activeLesson.step16} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} sharedSeed={collaboration.roomId || undefined} paused={boardOpen} />}
            {currentGame?.stepKey === 'step18' && <Step18LetterColoring letter={activeLesson.step18.targetLetter || activeLesson.targetLetter} config={activeLesson.step18} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} />}
            {currentGame?.stepKey === 'step17' && <Step17WordSearch config={activeLesson.step17} onPrev={goPrevious} onNext={goNext} isLastGame={currentStep === orderedGames.length - 1} onCorrectAnswer={handleCorrectAnswer} paused={boardOpen} />}
          </div>
          {currentGame && roomSession?.role === 'teacher' && studentReadyStep === currentStep && <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center"><p className="text-xs font-black text-emerald-800">✓ Ученик выполнил это задание и ждёт вас.</p>{currentStep < orderedGames.length - 1 ? <button onClick={goNext} className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-white shadow transition hover:bg-emerald-600">Перейти к следующему заданию →</button> : <button onClick={handleFinishLesson} className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-white shadow transition hover:bg-emerald-600">Завершить урок</button>}</div>}
          {currentGame && currentStep < orderedGames.length - 1 && <div className="mt-4 flex justify-center"><button onClick={goNext} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-black text-slate-500 transition hover:border-pink-200 hover:bg-pink-50 hover:text-pink-700">Пропустить задание <span aria-hidden="true">→</span></button></div>}
          {currentGame && currentStep === orderedGames.length - 1 && <div className="mt-4 flex justify-center">{screen === 'preview' ? <button onClick={() => setScreen('builder')} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 px-6 py-3 text-sm font-black text-white shadow-md transition hover:brightness-105 active:scale-[.98]"><Edit3 className="h-4 w-4" />Вернуться к редактированию</button> : <button onClick={handleFinishLesson} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-3 text-sm font-black text-white shadow-md transition hover:brightness-105 active:scale-[.98]"><Award className="h-4 w-4" />Завершить урок</button>}</div>}
          {currentGame && <div className="mt-4 text-[10px] font-bold text-slate-400">{currentStep + 1} из {orderedGames.length} · {currentGame.title}</div>}
        </div>}
      </main>

      {showCompletion && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"><div className="w-full max-w-sm rounded-3xl border-4 border-pink-200 bg-white p-7 text-center shadow-2xl"><div className="text-5xl">🏆</div><h2 className="mt-3 text-2xl font-black text-pink-600">Урок завершён!</h2><p className="mt-2 text-sm font-semibold text-slate-600">{displayStudentName} заработал(а) <strong className="text-amber-600">{score} баллов</strong>.</p><button disabled={cityLoading} onClick={() => void openCity()} className="mt-5 w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-black text-white disabled:opacity-50">{cityLoading ? 'Открываем…' : '🏡 Перейти в город'}</button><button disabled={desertLoading} onClick={() => void openDesert()} className="mt-5 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-3 text-sm font-black text-white disabled:opacity-50">{desertLoading ? 'Открываем…' : '🌍 Перейти в пустыню'}</button><button onClick={() => { setShowCompletion(false); void collaboration.leave(); setScreen(studentPortalToken ? 'student-portal' : 'library'); }} className="mt-2 w-full rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-black text-slate-600">Завершить и выйти</button></div></div>}
      {screen === 'play' && !studentPortalToken && roomSession?.role !== 'student' && <aside aria-label="Инструменты урока" className="fixed right-1 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-2 rounded-2xl border border-violet-200 bg-white/95 p-1.5 shadow-lg">
        <button type="button" aria-label="Открыть доску" title="Открыть доску" onClick={() => toggleBoard(true)} className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-lg text-violet-800">▦</button>
        <button type="button" aria-label={readingCover ? 'Убрать шторку' : 'Добавить шторку'} title={readingCover ? 'Убрать шторку' : 'Прикрыть слова'} aria-pressed={Boolean(readingCover)} onClick={() => changeReadingCover(readingCover ? null : { x: 0.2, y: 0.35, width: 0.5, height: 0.13 })} className={`grid h-10 w-10 place-items-center rounded-xl text-xl ${readingCover ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-800'}`}>▰</button>
      </aside>}
      {screen === 'play' && boardOpen && <TeacherWhiteboard items={boardItems} onChange={changeBoard} remotePointer={boardRemotePointer} onPointerChange={point => collaboration.publishGameState(-2, 'whiteboard-pointer', point)} onClose={roomSession?.role === 'student' ? undefined : () => toggleBoard(false)} />}
      {screen === 'city' && cityWorld && <CityGame key={cityWorld.studentId} studentId={cityWorld.studentId} studentName={displayStudentName} token={studentPortalToken} sharedWorld={collaboration.roomId ? cityWorld.snapshot : undefined} requestWorld={collaboration.roomId ? async action => (await citySyncRef.current!.request(action ? 'action' : 'read', action)).snapshot : undefined} onClose={closeCity} />}
      {screen === 'desert' && desertSnapshot && <DesertGame studentName={displayStudentName} earned={desertSnapshot.earned} desert={desertSnapshot.desert} character={activeStudent?.character || roomCharacter} onAction={performDesertAction} onRefresh={collaboration.role === 'student' && !studentPortalToken ? undefined : refreshDesertWorld} onClose={closeDesert} />}

      {(screen === 'play' || cloud.session) && <footer className={`mt-4 flex w-full ${wide ? 'max-w-6xl' : 'max-w-2xl'} flex-wrap items-center justify-between gap-3 rounded-2xl border border-pink-100 bg-white/75 px-4 py-3 text-xs font-semibold text-slate-500 shadow-sm`}>
        {screen === 'play' && <div className="flex flex-wrap items-center gap-2"><span>🌟 Интерактивный урок обучения грамоте и чтению</span>{!studentPortalToken && <><span>•</span><button onClick={() => { const reset = cloneLesson(defaultLessonY); handleSaveLesson(reset); setCurrentStep(0); }} className="text-pink-600 hover:underline">Сбросить к образцу</button></>}</div>}
        {cloud.session && <div className="ml-auto flex flex-wrap items-center justify-end gap-2"><span className="max-w-[180px] truncate text-[10px] text-slate-400" title={cloud.session.user.email}>{cloud.session.user.email}</span><button onClick={() => void cloud.signOut()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:border-rose-200 hover:text-rose-600"><LogOut className="h-3.5 w-3.5" />Выйти из аккаунта</button></div>}
      </footer>}
    </div>
  );
}

function StudentPortalEntry({ token, cloud }: { token: string; cloud: CloudWorkspace }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadStudentPortal>> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void loadStudentPortal(token).then(result => {
      if (active) setData(result);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Не удалось открыть кабинет ученика.');
    });
    return () => { active = false; };
  }, [token]);

  if (error) return <main className="grid min-h-screen place-items-center bg-gradient-to-br from-pink-100 via-violet-50 to-amber-50 p-4 font-sans text-slate-800"><section className="max-w-md rounded-3xl border-2 border-pink-200 bg-white p-7 text-center shadow-xl"><div className="text-4xl">🔗</div><h1 className="mt-3 text-xl font-black">Не удалось открыть кабинет</h1><p className="mt-2 text-sm font-semibold text-slate-500">{error}</p></section></main>;
  if (!data) return <main className="grid min-h-screen place-items-center bg-pink-50 font-sans text-sm font-bold text-pink-700">Открываем кабинет ученика…</main>;

  const snapshot = {
    students: [data.student],
    games: mergeGameLibrary(data.games),
    lesson: data.student.lessons[0] || cloneLesson(defaultLessonY),
    activeStudentId: data.student.id,
  };
  return <WorkspaceApp key={token} cloud={{ ...cloud, session: null, ready: true, snapshot, save: async () => {} }} studentPortalToken={token} />;
}

function ClassroomEntry({ roomId, token, role, cloud }: { roomId: string; token: string; role: RoomRole; cloud: CloudWorkspace }) {
  const [session, setSession] = useState<LessonRoomSession | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError(''); setSession(null);
    void loadLessonRoomSession(roomId, token).then(result => { if (active) setSession(result); }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Не удалось открыть совместный урок.');
    });
    return () => { active = false; };
  }, [roomId, token, retry]);
  if (error) return <main className="grid min-h-screen place-items-center bg-gradient-to-br from-pink-100 via-violet-50 to-amber-50 p-4 font-sans text-slate-800"><section className="max-w-md rounded-3xl border-2 border-pink-200 bg-white p-7 text-center shadow-xl"><div className="text-4xl">🔗</div><h1 className="mt-3 text-xl font-black">Комната недоступна</h1><p className="mt-2 text-sm font-semibold text-slate-500">{error}</p><button onClick={() => setRetry(value => value + 1)} className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 text-sm font-black text-white">Повторить загрузку</button></section></main>;
  if (!session) return <main className="grid min-h-screen place-items-center bg-pink-50 font-sans text-sm font-bold text-pink-700">Открываем совместный урок…</main>;
  return <WorkspaceApp key={`${roomId}-${role}`} cloud={role === 'student' ? { ...cloud, session: null, ready: true, save: async () => {} } : cloud} initialRoomSession={{ ...session, role }} />;
}

export default function App() {
  const cloud = useCloudWorkspace();
  const params = new URLSearchParams(window.location.search);
  const portalToken = params.get('portal') || new URLSearchParams(window.location.hash.slice(1)).get('portal');
  const roomId = params.get('room') || '';
  const roomToken = params.get('token') || '';
  const roomRole: RoomRole = params.get('role') === 'teacher' ? 'teacher' : 'student';
  if (params.get('city') === 'demo') return <CityGame studentId="demo" studentName="Пробный город" token="" demo onClose={() => { window.location.href = window.location.pathname; }} />;
  if (portalToken) return <StudentPortalEntry token={portalToken} cloud={cloud} />;
  if (roomId && roomToken) {
    if (roomRole === 'teacher' && (!cloud.configured || !cloud.session)) return <CloudLogin configured={cloud.configured} signIn={cloud.signIn} signUp={cloud.signUp} />;
    return <ClassroomEntry roomId={roomId} token={roomToken} role={roomRole} cloud={cloud} />;
  }
  if (!cloud.configured || !cloud.session) return <CloudLogin configured={cloud.configured} signIn={cloud.signIn} signUp={cloud.signUp} />;
  if (!cloud.ready && cloud.loadError) return <main className="grid min-h-screen place-items-center bg-gradient-to-br from-pink-100 via-violet-50 to-amber-50 p-4 font-sans text-slate-800"><section className="max-w-md rounded-3xl border-2 border-pink-200 bg-white p-7 text-center shadow-xl"><div className="text-4xl">☁️</div><h1 className="mt-3 text-xl font-black">Не удалось загрузить данные</h1><p className="mt-2 text-sm font-semibold text-slate-500">{cloud.loadError}</p><button onClick={cloud.reload} className="mt-5 w-full rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 px-4 py-3 text-sm font-black text-white">Повторить загрузку</button></section></main>;
  if (!cloud.ready) return <main className="grid min-h-screen place-items-center bg-pink-50 font-sans text-sm font-bold text-pink-700">Загружаем ваши данные…</main>;
  return <WorkspaceApp key={cloud.session.user.id} cloud={cloud} />;
}
