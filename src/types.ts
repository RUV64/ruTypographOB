/**
 * Типы, общие для плагина.
 *
 * Файл — только декларации, без исполняемого кода. TypeScript стирает
 * его целиком при компиляции, поэтому в coverage он показывает 0%
 * и исключён из порога в vitest.config.ts.
 */
import type { Hypher } from './vendor/hypher';
import type { LanguageSetting } from './i18n';

/**
 * Настройки плагина. Плоская структура намеренно:
 *   • удобно для Object.assign({}, DEFAULT, loaded) при загрузке;
 *   • удобно для keyof в createToggle;
 *   • вложенные объекты потребовали бы deep merge при апгрейде
 *     (а иначе загруженное перезаписало бы дефолт целиком).
 *
 * Поля сгруппированы по логическим блокам через комментарии —
 * реальной группировки на уровне типа нет.
 */
export interface RushyfenSettings {
	// ─── Переносы ───────────────────────────────────────────────────────
	enableSoftHyphens: boolean;
	/**
	 * Не ставить мягкие переносы в заголовках Markdown (h1..h6,
	 * ATX и Setext) и удалять переносы, которые уже есть в заголовке.
	 *
	 * Опция не входит в TransformToggleKey намеренно: TransformToggleKey
	 * используется режимами, и hyphens-only выключает все такие ключи.
	 * Правило очистки заголовков должно работать и в hyphens-only.
	 */
	enableNoHyphensInHeadings: boolean;
	/**
	 * Минимальная длина слова для расстановки мягких переносов.
	 * Стандарт русского — 5 (2 символа слева + 3 справа или наоборот).
	 * Слова короче не разбиваются (Hypher сам это делает, но плагин
	 * дополнительно проверяет для экономии циклов).
	 */
	minWordLength: number;
	/** Исключения переносов: слова (через запятую/пробел), которые не переносятся. */
	hyphenExceptions: string;

	// ─── Пробелы и склейки ──────────────────────────────────────────────
	enableFunctionWords: boolean;
	enableParticles: boolean;
	enableAddressParts: boolean;
	enableReferences: boolean;
	enableUnits: boolean;
	enableNumberWords: boolean;
	enableParentheses: boolean;
	/** Удаление двойных пробелов, пробелов перед пунктуацией и т.п. */
	enableSpaceCleanup: boolean;

	// ─── Символы ────────────────────────────────────────────────────────
	enableEllipsis: boolean;
	enablePunctuation: boolean;
	enableArrows: boolean;
	enableMathSymbols: boolean;
	enableCopyright: boolean;
	enableFractions: boolean;
	enableApostrophe: boolean;
	enableSymbolsMisc: boolean;

	// ─── Опечатки ───────────────────────────────────────────────────────
	/** Исправление слов, набранных в неверной раскладке клавиатуры. */
	enableKeyboardLayout: boolean;

	// ─── Числа и валюта ─────────────────────────────────────────────────
	enableNumberFormatting: boolean;
	enableCurrency: boolean;
	enableOrdinals: boolean;
	enableIsoDates: boolean;
	enableMillionsNbsp: boolean;
	enablePhones: boolean;

	// ─── Кавычки и тире ─────────────────────────────────────────────────
	enableQuotes: boolean;
	enableDialogueDashes: boolean;
	enableExtendedDashes: boolean;

	// ─── Расширенные NBSP (A9) ──────────────────────────────────────────
	enableExtendedNbsp: boolean;

	// ─── Ёфикатор (A11) ─────────────────────────────────────────────────
	enableYo: boolean;
	/** Контекстные фразы ёфикатора («все равно» → «всё равно»). */
	enableYoContext: boolean;

	// ─── Волна 2 ────────────────────────────────────────────────────────
	enableRomanNumerals: boolean;
	enableWordRepeats: boolean;
	enableForceSpaces: boolean;
	enableNumberAnyWord: boolean;
	enableSentenceEndNbsp: boolean;
	enableCommaBeforeConj: boolean;
	enableNormalizeNbsp: boolean;

	// ─── Дополнительно ──────────────────────────────────────────────────
	enableCustomReplacements: boolean;
	/** Устаревший (v1) формат пользовательских правил. Сохранён для отката; мигрируется в *_text. */
	customReplacements: string;
	/** Секция «Замены»: `текст -> замена`, `~regex/flags -> замена`, `# комментарий`. */
	customRulesText: string;
	/** Секция «Защита»: `фраза` или `фраза -> замена` (по строке). */
	protectedPhrasesText: string;
	/** Секция «Свои ё-слова»: `елка -> ёлка` (по строке). */
	yoWordsText: string;
	/** true = Unicode-символы (\u00A0), false = HTML-сущности (&nbsp;). */
	useUnicodeEntities: boolean;
	/** Показывать превью-модалку перед применением. */
	showPreview: boolean;
	/** Путь к папке с yo.json относительно папки плагина. */
	yoDictionaryPath: string;
	/**
	 * URL для загрузки словаря по кнопке в настройках.
	 * Пустая строка → адрес релиза текущей версии (см. constants.ts).
	 */
	yoDictionaryUrl: string;
	/** ISO-дата последней успешной загрузки словаря (для UI). */
	yoDictionaryDownloadedAt: string;

	// ─── Live-режим ─────────────────────────────────────────────────────
	enableLiveMode: boolean;
	/**
	 * Символы, после ввода которых срабатывает live-обработка.
	 * Строка, а не массив — удобнее хранить в data.json.
	 * Каждый символ строки — триггер. Пробел в начале — самый частый.
	 */
	liveTriggerChars: string;
	/** Неразрушающая подсветка невидимых символов (NBSP/SHY) в редакторе. */
	enableLiveDecorations: boolean;
	/** Неразрушающие подсказки: подсветка мест, которые изменила бы типографика. */
	enableLiveHints: boolean;

	// ─── Paste ──────────────────────────────────────────────────────────
	enablePasteTypograph: boolean;
	/** Paste-правила: обрезка пробелов, схлопывание пустых строк, дедуп маркера. */
	enablePasteCleanup: boolean;
	/**
	 * Уступать плагинам, которые сами обрабатывают вставку (Paste Table,
	 * NamedLinks и т. п.): пока такой плагин включён, paste-типографика молчит.
	 * Список — в `src/paste-conflicts.ts`.
	 */
	pasteRespectOtherPlugins: boolean;

	// ─── Welcome ────────────────────────────────────────────────────────
	welcomeShown: boolean;
	/** Версия, для которой пользователю уже показали «Что нового». */
	lastSeenVersion: string;

	// ─── Структурные правила (релиз 3.0) ────────────────────────────────
	enableStructTrailingSpaces: boolean;
	enableStructBlankLines: boolean;
	enableStructFinalNewline: boolean;
	enableStructHeadingPunctuation: boolean;
	enableStructBulletMarkers: boolean;
	enableStructEmptyListMarkers: boolean;
	enableStructFootnotePunctuation: boolean;
	enableStructLinkSpacing: boolean;
	enableStructUnorderedStyle: boolean;
	enableStructListMarkerSpace: boolean;
	enableStructConsecutiveListMarkers: boolean;
	enableStructListBlankLines: boolean;
	enableStructSpaceAroundChars: boolean;
	/** Набор символов для правила «Пробелы вокруг символов». */
	spaceAroundChars: string;
	enableStructHyphenatedLineBreaks: boolean;
	enableStructBlockquoteStyle: boolean;

	// ─── Опции правил (релиз 3.0, §2) ───────────────────────────────────
	/** Разделитель разрядов в числах. */
	numberSeparator: 'nbsp' | 'narrow' | 'space';
	/** Десятичный знак в числах. */
	decimalMark: 'comma' | 'point';
	/** Стиль длинного тире. */
	dashStyle: 'em' | 'en';
	/** Стиль кавычек. */
	quoteStyle: 'guillemets' | 'german' | 'english';
	/** Профили заметок через frontmatter (`rutypograph: <preset|off>`). */
	enableFrontmatterProfiles: boolean;
	/** JSON пользовательских профилей: имя → частичные настройки. */
	customProfilesJson: string;
	/** JSON областей: папка → профиль. */
	folderProfilesJson: string;
	/** Области по тегам: JSON «тег → профиль». */
	tagProfilesJson: string;

	// ─── Знак минус и неразрывный дефис (релиз 3.0) ─────────────────────
	/** Замена дефис-минуса на типографский минус (U+2212). */
	enableMinusSign: boolean;
	/** Контекст замены дефис-минуса на U+2212. */
	minusMode: 'negative' | 'subtraction' | 'both';
	/** Форма неразрывного пробела, расставляемого правилами склеек. */
	nbspSymbol: 'nbsp' | 'narrow' | 'space';
	/** Целевой формат дат: локальный «дд.мм.гггг» или ISO «гггг-мм-дд». */
	dateFormat: 'local' | 'iso';
	/** Целевая форма кода телефона: «+7» или «8». */
	phoneFormat: 'plus7' | 'eight';
	/** Включённые замены стрелок (пусто — все): `->`, `=>`, `<->`, `<=>`, `-->`, `<-`. */
	arrowsEnabled: string;
	/** Включённые матем. замены (пусто — все): `!=`, `<=`, `>=`, `+-`. */
	mathEnabled: string;
	/** Неразрывный дефис (U+2011) в словах и обозначениях. */
	enableNonBreakingHyphen: boolean;
	/** Пользовательский список слов для неразрывного дефиса (по строке). */
	nbHyphenList: string;
	/** «Настоящий» дефис U+2010 внутри слов. */
	enableHyphenU2010: boolean;
	/** Цифровое тире U+2012 между цифрами. */
	enableFigureDash: boolean;

	// ─── Волна 2 (продолжение) ──────────────────────────────────────────
	enableShortWordsJoin: boolean;

	// ─── Пакетная обработка папки (Фаза 7) ──────────────────────────────
	folderBatchMode: 'full' | 'typography-only' | 'hyphens-only';
	folderBatchRecursive: boolean;
	folderBatchOnlyChanged: boolean;
	folderBatchBackups: boolean;
	folderBatchSkipFrontmatterOff: boolean;
	folderBatchExclude: string;
	folderBatchMaxRuns: number;
	folderBatchMaxBytes: number;

	// ─── Локализация ────────────────────────────────────────────────────
	language: LanguageSetting;
}

/**
 * Результат одной трансформации.
 *
 *   text  — новый текст (может совпадать со входным)
 *   count — сколько замен сделано (0 — не трогал)
 *
 * Единый формат для всех transforms позволяет applyPipeline собирать
 * статистику без дублирования логики подсчёта.
 */
export interface TransformResult {
	text: string;
	count: number;
}

/**
 * Контекст, доступный каждой трансформации.
 * Передаётся как второй аргумент в Transform.
 */
/**
 * Словарь ёфикатора: слово с «е» → слово с «ё».
 *
 * Именно Map (а не обычный объект) — это структура для O(1)-поиска,
 * которую использует трансформация ёфикатора. Встроенный словарь
 * разбирается сразу в Map, без промежуточного объекта.
 */
export type YoDictionary = Map<string, string>;

/**
 * Контекст одной трансформации.
 */
export interface TransformContext {
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: YoDictionary;
	/** Сообщить об ошибке правила (например, некорректная регулярка). */
	onError?: (detail: string) => void;
	/** Правила, которые нужно пропустить (интерактивное превью). */
	disabledRuleIds?: ReadonlySet<string>;
}

/**
 * Сигнатура transform-функции.
 * Простые трансформации могут игнорировать ctx — TS позволяет
 * функции с меньшим числом параметров там, где ожидается большее.
 */
export type Transform = (text: string, ctx: TransformContext) => TransformResult;

/** Запись статистики для превью-модалки. */
export interface StatEntry {
	name: string;
	count: number;
}

/** Состояние загрузки словаря ёфикатора (для UI). */
export interface YoDictionaryStatus {
	loaded: boolean;
	count: number;
	path: string;
	error: string | null;
	/** Откуда взят словарь: файл в папке плагина, встроенный бандл или ничего. */
	source: 'file' | 'builtin' | 'none';
}

/**
 * Ключи настроек, которые управляют трансформациями.
 *
 * Явный union вместо mapped type: читаемее в IDE, не включает
 * служебные поля (language, welcomeShown, showPreview, useUnicodeEntities
 * — это UI-настройки, а не трансформации).
 *
 * Проверка при компиляции: если добавили новое поле в PIPELINE, но
 * забыли добавить в этот union — TS ругнётся.
 */
export type TransformToggleKey =
	| 'enableSoftHyphens' | 'enableFunctionWords' | 'enableParticles'
	| 'enableAddressParts' | 'enableReferences' | 'enableUnits'
	| 'enableNumberWords' | 'enableParentheses' | 'enableEllipsis'
	| 'enableArrows' | 'enableMathSymbols' | 'enableCopyright'
	| 'enableQuotes' | 'enableDialogueDashes' | 'enableCustomReplacements'
	| 'enableNumberFormatting' | 'enableCurrency' | 'enableOrdinals'
	| 'enableIsoDates' | 'enablePunctuation' | 'enableSpaceCleanup'
	| 'enableExtendedDashes' | 'enableExtendedNbsp' | 'enableYo'
	| 'enableFractions' | 'enableApostrophe' | 'enableSymbolsMisc'
	| 'enableMillionsNbsp' | 'enablePhones'
	| 'enableKeyboardLayout'
	| 'enableRomanNumerals' | 'enableWordRepeats' | 'enableForceSpaces'
	| 'enableNumberAnyWord' | 'enableSentenceEndNbsp' | 'enableCommaBeforeConj'
	| 'enableNormalizeNbsp' | 'enableShortWordsJoin'
	| 'enableYoContext'
	| 'enableMinusSign' | 'enableNonBreakingHyphen'
	| 'enableHyphenU2010' | 'enableFigureDash'
	// Структурные правила (релиз 3.0, отдельный проход)
	| 'enableStructTrailingSpaces' | 'enableStructBlankLines'
	| 'enableStructFinalNewline' | 'enableStructHeadingPunctuation'
	| 'enableStructBulletMarkers' | 'enableStructEmptyListMarkers'
	| 'enableStructFootnotePunctuation' | 'enableStructLinkSpacing'
	| 'enableStructUnorderedStyle' | 'enableStructHyphenatedLineBreaks'
	| 'enableStructListMarkerSpace' | 'enableStructConsecutiveListMarkers'
	| 'enableStructListBlankLines'
	| 'enableStructSpaceAroundChars'
	| 'enableStructBlockquoteStyle';
