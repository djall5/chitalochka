import { defaultLetterColoring } from './utils/letterColoring';
import { LessonData } from './types';
import { defaultRocketSyllables } from './utils/rocketSyllables';
import { defaultColoringStep } from './utils/coloringImage';
import { defaultReadAndChooseStep } from './utils/readAndChoose';
import { defaultMovementWarmup } from './utils/movementWarmup';
import { defaultSentencePictureMatch } from './utils/sentencePictureMatch';
import { defaultWordSearch } from './utils/wordSearch';

export const defaultLessonY: LessonData = {
  id: 'lesson-y',
  title: '🌟 Увлекательный урок по обучению грамоте: Буква Й',
  subtitle: 'Изучаем букву Й: слоги, лабиринт, рисование, пропущенные буквы и чтение слов',
  themeColor: '#ec4899',
  bgGradient: 'from-pink-100 via-rose-50 to-purple-100',
  targetLetter: 'Й',
  step1: {
    title: '🎨 1. Раскрась слоги по образцу',
    instruction: 'Выберите цвет в палитре сверху и раскрасьте слоги на карточках!',
    palette: [
      { id: 'p1', syllable: 'ЛЕ', color: '#3b82f6' },
      { id: 'p2', syllable: 'ЧЁ', color: '#eab308', textColor: '#713f12' },
      { id: 'p3', syllable: 'ТИ', color: '#22c55e' },
      { id: 'p4', syllable: 'ЩЕ', color: '#ef4444' },
    ],
    gridRows: 4,
    gridCols: 4,
    cells: [
      'ЧЁ', 'ЩЕ', 'ТИ', 'ЛЕ',
      'ЛЕ', 'ТИ', 'ЧЁ', 'ЩЕ',
      'ТИ', 'ЧЁ', 'ЩЕ', 'ЛЕ',
      'ЩЕ', 'ЛЕ', 'ТИ', 'ЧЁ',
    ],
  },
  step2: {
    title: '🎯 2. Поймай слоги!',
    instruction: 'Читайте слог вслух и успевайте нажать на него до того, как он упадёт на травку!',
    syllables: [
      'ЧЕ', 'ЧЁ', 'ЧИ', 'ЧУ', 'ПИ', 'ЛИ',
      'ТЕ', 'ТЮ', 'МЕ', 'МЁ', 'ЛЕ', 'ЛЁ', 'ТИ',
    ],
    targetCatchCount: 10,
    speed: 'slow',
  },
  step3: {
    title: '🧘 3. Дорожка к Йогу',
    instruction: 'Начните в левом верхнем углу (СТАРТ) с буквы Й и ведите непрерывную дорожку к финишу!',
    mascot: '🧘',
    targetLetter: 'Й',
    gridRows: 8,
    gridCols: 7,
    cells: [
      ['Й', 'Ё', 'Е', 'С', 'Б', 'Ф', 'Ы'],
      ['Й', 'И', 'Ё', 'С', 'Г', 'Р', 'С'],
      ['Й', 'Й', 'Й', 'Ё', 'Е', 'Б', 'С'],
      ['Р', 'И', 'Й', 'Й', 'Й', 'Ш', 'Ы'],
      ['А', 'О', 'Р', 'К', 'Й', 'Д', 'А'],
      ['Л', 'И', 'О', 'Й', 'Й', 'И', 'Н'],
      ['Ю', 'Ш', 'А', 'Й', 'Е', 'Б', 'Е'],
      ['В', 'О', 'П', 'Й', 'Й', 'ФИНИШ'],
    ],
    start: { row: 0, col: 0, label: 'СТАРТ' },
    goal: { row: 7, col: 5, label: 'Й ФИНИШ', span: 2 },
  },
  step4: {
    title: '🎨 4. Поле для рисования',
    instruction: 'Выберите цвет в палитре и нарисуйте предмет на букву Й (чайник, йогурт, попугай или йог)!',
    canvasBg: '#334155',
    promptWord: 'ЙОГУРТ / ЧАЙНИК',
    paletteColors: [
      '#ef4444', '#f97316', '#eab308', '#22c55e',
      '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff'
    ],
  },
  step5: {
    title: '✍️ 5. Впиши букву Й и прочти слова!',
    instruction: 'Впишите пропущенную букву пальчиком или стилусом в квадрат и прочитайте получившиеся слова!',
    targetLetter: 'Й',
    words: [
      { id: 'w1', before: 'ЛА', missing: 'Й', after: '', fullWord: 'ЛАЙ' },
      { id: 'w2', before: '', missing: 'Й', after: 'ОД', fullWord: 'ЙОД' },
      { id: 'w3', before: 'ЧА', missing: 'Й', after: '', fullWord: 'ЧАЙ' },
      { id: 'w4', before: '', missing: 'Й', after: 'ОГА', fullWord: 'ЙОГА' },
      { id: 'w5', before: 'МА', missing: 'Й', after: '', fullWord: 'МАЙ' },
      { id: 'w6', before: '', missing: 'Й', after: 'ОГУРТ', fullWord: 'ЙОГУРТ' },
    ],
  },
  step6: {
    title: '📖 6. Читаем слова!',
    instruction: 'Нажимайте на карточки со словами и читайте их вслух!',
    displayMode: 'syllables',
    cards: [
      { id: 'c1', icon: '🌊', displayWord: 'РУ-ЧЕЙ', speakWord: 'ручей' },
      { id: 'c2', icon: '🦹', displayWord: 'ЗЛО-ДЕЙ', speakWord: 'злодей' },
      { id: 'c3', icon: '🧙', displayWord: 'ЧА-РО-ДЕЙ', speakWord: 'чародей' },
      { id: 'c4', icon: '👿', displayWord: 'НЕ-ГО-ДЯЙ', speakWord: 'негодяй' },
      { id: 'c5', icon: '🦜', displayWord: 'ПО-ПУ-ГАЙ', speakWord: 'попугай' },
      { id: 'c6', icon: '🍵', displayWord: 'ГОРЯ-ЧИЙ ЧАЙ', speakWord: 'горячий чай' },
    ],
  },
  step7: {
    title: '📖 Прочитай предложение!',
    instruction: 'Внимательно посмотрите на картинку и прочитайте текст вслух:',
    pages: [{ id: 'reading-page-y-1', imageDataUrl: '', plainText: 'Ребёнок часто плачет, ведь он теряет мячик.', syllabifiedText: 'Ре-бё-нок час-то пла-чет, ведь он те-ря-ет мя-чик.' }],
  },
  step8: { title: '🏠 Построй дом!', instruction: 'Прочитай слово вслух и нажми на кирпичик, чтобы поставить его в дом. Можно проверить чтение через микрофон.', words: ['ДОМ', 'ОКНО', 'КРЫША', 'СТЕНА', 'ДВЕРЬ', 'ТРУБА'] },
  step9: { title: '🃏 Мемори', instruction: 'Открывай карточки по две и ищи одинаковые буквы или слоги.', mode: 'symbols', pairs: [{ id: 'mem-y-1', first: 'Й', second: 'Й' }, { id: 'mem-y-2', first: 'ЙО', second: 'ЙО' }, { id: 'mem-y-3', first: 'АЙ', second: 'АЙ' }, { id: 'mem-y-4', first: 'ОЙ', second: 'ОЙ' }] },
  step10: { title: '🫙 Заполни банку', instruction: 'Найди букву Й среди остальных и перетащи её в банку. Заглавная и строчная буквы подходят.', targetLetter: 'Й', targetCount: 16 },
  step11: { title: '⚡ Найди слог на время!', instruction: 'Смотри на большой слог и быстро найди его среди карточек.', practiceLetters: 'Й, А, О, И', syllables: ['ЙА', 'ЙО', 'АЙ', 'ОЙ'], targetCount: 4, timeLimit: 30, optionsPerRound: 8 },
  step12: defaultRocketSyllables(),
  step13: defaultColoringStep(),
  step14: defaultReadAndChooseStep(),
  step15: defaultMovementWarmup(),
  step16: defaultSentencePictureMatch(),
  step17: defaultWordSearch(),
  step18: defaultLetterColoring(),
};

export const defaultLessonS: LessonData = {
  id: 'lesson-s',
  title: '☀️ Урок грамоты: Буква С и солнечный сад',
  subtitle: 'Изучаем букву С: слоги СА, СО, СУ, СИ, лабиринт к солнцу, рисование и чтение',
  themeColor: '#0284c7',
  bgGradient: 'from-sky-100 via-amber-50 to-emerald-100',
  targetLetter: 'С',
  step1: {
    title: '🎨 1. Раскрась слоги по образцу: СА, СО, СУ, СИ',
    instruction: 'Выберите слог в палитре и раскрасьте все соответствующие карточки!',
    palette: [
      { id: 'ps1', syllable: 'СА', color: '#f59e0b', textColor: '#78350f' },
      { id: 'ps2', syllable: 'СО', color: '#ef4444' },
      { id: 'ps3', syllable: 'СУ', color: '#3b82f6' },
      { id: 'ps4', syllable: 'СИ', color: '#10b981' },
    ],
    gridRows: 4,
    gridCols: 4,
    cells: [
      'СА', 'СО', 'СУ', 'СИ',
      'СИ', 'СУ', 'СО', 'СА',
      'СО', 'СА', 'СИ', 'СУ',
      'СУ', 'СИ', 'СА', 'СО',
    ],
  },
  step2: {
    title: '🎯 2. Поймай слоги с буквой С!',
    instruction: 'Поймайте слоги до падения на землю и назовите их вслух!',
    syllables: ['СА', 'СО', 'СУ', 'СЫ', 'СЕ', 'СИ', 'СЯ', 'СЁ', 'АС', 'ОС', 'УС'],
    targetCatchCount: 8,
    speed: 'medium',
  },
  step3: {
    title: '🦊 3. Дорожка к Лисичке',
    instruction: 'Проложите дорожку из буквы С от СТАРТА к ЛИСИЧКЕ!',
    mascot: '🦊',
    targetLetter: 'С',
    gridRows: 6,
    gridCols: 6,
    cells: [
      ['С', 'С', 'О', 'М', 'К', 'Л'],
      ['П', 'С', 'С', 'С', 'А', 'Т'],
      ['В', 'Р', 'Д', 'С', 'О', 'Н'],
      ['Б', 'Г', 'С', 'С', 'С', 'У'],
      ['К', 'О', 'С', 'Е', 'С', 'С'],
      ['М', 'Л', 'С', 'С', 'С', 'ФИНИШ'],
    ],
    start: { row: 0, col: 0, label: 'СТАРТ' },
    goal: { row: 5, col: 5, label: '🦊 ФИНИШ', span: 1 },
  },
  step4: {
    title: '🎨 4. Рисуем солнышко или сад',
    instruction: 'Нарисуйте красивое солнышко, самолёт или собачку на букву С!',
    canvasBg: '#1e293b',
    promptWord: 'СОЛНЦЕ / САМОЛЁТ',
    paletteColors: ['#f59e0b', '#ef4444', '#3b82f6', '#10b981', '#ec4899', '#ffffff'],
  },
  step5: {
    title: '✍️ 5. Впиши букву С и прочти слова!',
    instruction: 'Впишите букву С на место пропуска и прочитайте полученные слова!',
    targetLetter: 'С',
    words: [
      { id: 'ws1', before: '', missing: 'С', after: 'АД', fullWord: 'САД' },
      { id: 'ws2', before: '', missing: 'С', after: 'ОК', fullWord: 'СОК' },
      { id: 'ws3', before: '', missing: 'С', after: 'ЫР', fullWord: 'СЫР' },
      { id: 'ws4', before: 'НО', missing: 'С', after: '', fullWord: 'НОС' },
      { id: 'ws5', before: 'ЛЕ', missing: 'С', after: '', fullWord: 'ЛЕС' },
      { id: 'ws6', before: 'КО', missing: 'С', after: 'А', fullWord: 'КОСА' },
    ],
  },
  step6: {
    title: '📖 6. Читаем слова со звуком [С]!',
    instruction: 'Нажимайте на карточки со словами и читайте их вслух!',
    displayMode: 'syllables',
    cards: [
      { id: 'cs1', icon: '☀️', displayWord: 'СОЛН-ЦЕ', speakWord: 'солнце' },
      { id: 'cs2', icon: '✈️', displayWord: 'СА-МО-ЛЁТ', speakWord: 'самолёт' },
      { id: 'cs3', icon: '🐶', displayWord: 'СО-БА-КА', speakWord: 'собака' },
      { id: 'cs4', icon: '🧀', displayWord: 'КУ-СОК СЫ-РА', speakWord: 'кусок сыра' },
    ],
  },
  step7: {
    title: '📖 Прочитай предложение!',
    instruction: 'Прочитайте предложение вслух сначала по слогам, затем целиком.',
    pages: [{ id: 'reading-page-s-1', imageDataUrl: '', plainText: 'Соня несёт домой большой букет цветов.', syllabifiedText: 'Со-ня не-сёт до-мой боль-шой бу-кет цве-тов.' }],
  },
  step8: { title: '🏠 Построй дом!', instruction: 'Прочитай слово вслух и нажми на кирпичик, чтобы поставить его в дом. Можно проверить чтение через микрофон.', words: ['САД', 'СОК', 'СЫР', 'НОС', 'ЛЕС', 'КОСА'] },
  step9: { title: '🃏 Мемори', instruction: 'Открывай карточки по две и ищи одинаковые буквы или слоги.', mode: 'symbols', pairs: [{ id: 'mem-s-1', first: 'СА', second: 'СА' }, { id: 'mem-s-2', first: 'СО', second: 'СО' }, { id: 'mem-s-3', first: 'СУ', second: 'СУ' }, { id: 'mem-s-4', first: 'СИ', second: 'СИ' }] },
  step10: { title: '🫙 Заполни банку', instruction: 'Найди букву С среди остальных и перетащи её в банку. Заглавная и строчная буквы подходят.', targetLetter: 'С', targetCount: 16 },
  step11: { title: '⚡ Найди слог на время!', instruction: 'Смотри на большой слог и быстро найди его среди карточек.', practiceLetters: 'С, А, О, У, И', syllables: ['СА', 'СО', 'СУ', 'СИ'], targetCount: 4, timeLimit: 30, optionsPerRound: 8 },
  step12: defaultRocketSyllables(),
  step13: defaultColoringStep(),
  step14: defaultReadAndChooseStep(),
  step15: defaultMovementWarmup(),
  step16: defaultSentencePictureMatch(),
  step17: defaultWordSearch(),
  step18: defaultLetterColoring(),
};

export const PRESET_LESSONS = [defaultLessonY, defaultLessonS];
