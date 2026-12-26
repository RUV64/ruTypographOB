/**
 * Значения по умолчанию для всех настроек.
 *
 * Используется в двух местах:
 *   1. Object.assign({}, DEFAULT_SETTINGS, await loadData()) при загрузке
 *      — новые поля из будущих версий автоматически получат дефолт;
 *   2. getPresetValues() в settings-tab.ts — перечисление ключей для
 *      сброса «все включить / все выключить».
 *
 * Принципы выбора дефолтов:
 *   • безопасное по умолчанию: если правило может что-то сломать,
 *     оно выключено (arrows, math, dialogueDashes, wordRepeats);
 *   • частые пожелания включены (softHyphens, quotes, NBSP, даты);
 *   • спорные — выключены (enableYo — агрессивная замена е→ё,
 *     enableCommaBeforeConj — риск ложных срабатываний);
 *   • агрессивные opt-in правила: enableShortWordsJoin, enablePasteTypograph.
 */
import type { RushyfenSettings } from './types';

export const DEFAULT_SETTINGS: RushyfenSettings = {
	// ─── Переносы ───────────────────────────────────────────────────────
	enableSoftHyphens: true,
	// Удаляет уже стоящие в заголовке SHY — это меняет текст вручную,
	// поэтому правило opt-in (как и другие правила с риском потери).
	enableNoHyphensInHeadings: false,
	minWordLength: 5,
	hyphenExceptions: '',

	// ─── Пробелы и склейки ──────────────────────────────────────────────
	enableFunctionWords: true,
	enableParticles: true,
	enableAddressParts: true,
	enableReferences: true,
	enableUnits: true,
	enableNumberWords: true,
	enableParentheses: true,
	enableSpaceCleanup: true,

	// ─── Символы ────────────────────────────────────────────────────────
	enableEllipsis: true,
	enablePunctuation: true,
	// Стрелки и math-символы меняют смысл символов (`<=` → `≤`),
	// поэтому по умолчанию ВЫКЛЮЧЕНЫ — вдруг пользователь пишет код.
	enableArrows: false,
	enableMathSymbols: false,
	enableCopyright: true,
	enableFractions: true,
	enableApostrophe: true,
	enableSymbolsMisc: true,

	// ─── Опечатки ───────────────────────────────────────────────────────
	// Исправление раскладки может задеть английские слова, поэтому opt-in.
	enableKeyboardLayout: false,

	// ─── Числа и валюта ─────────────────────────────────────────────────
	enableNumberFormatting: true,
	enableCurrency: true,
	enableOrdinals: true,
	enableIsoDates: true,
	enableMillionsNbsp: true,
	enablePhones: true,

	// ─── Кавычки и тире ─────────────────────────────────────────────────
	enableQuotes: true,
	// Диалоговые тире — рискованно: ломает markdown-списки
	// с заглавной буквы. По умолчанию выключено.
	enableDialogueDashes: false,
	enableExtendedDashes: true,

	// ─── Расширенные NBSP ───────────────────────────────────────────────
	enableExtendedNbsp: true,

	// ─── Ёфикатор ───────────────────────────────────────────────────────
	// Выключен: агрессивная замена «е» → «ё» может раздражать.
	// Требует словаря yo.json — без него не работает.
	enableYo: false,
	enableYoContext: false,

	// ─── Волна 2 ────────────────────────────────────────────────────────
	enableRomanNumerals: true,
	// Повторы слов — может задеть поэзию («и и» в стихах).
	enableWordRepeats: false,
	enableForceSpaces: true,
	enableNumberAnyWord: true,
	enableSentenceEndNbsp: true,
	// Запятые перед «а»/«но» — это орфография, а не типографика.
	// Не включено в PIPELINE, но флаг есть (для будущего).
	enableCommaBeforeConj: false,
	// Нормализация NBSP — теряет пользовательские NBSP. Выключено.
	enableNormalizeNbsp: false,

	// ─── Дополнительно ──────────────────────────────────────────────────
	enableCustomReplacements: false,
	customReplacements: '',
	customRulesText: '',
	protectedPhrasesText: '',
	yoWordsText: '',
	useUnicodeEntities: true,
	showPreview: true,
	yoDictionaryPath: '',
	yoDictionaryUrl: '',
	yoDictionaryDownloadedAt: '',

	// ─── Live-режим ─────────────────────────────────────────────────────
	enableLiveMode: false,
	liveTriggerChars: ' .,!?;:…—–"»)]}',
	enableLiveDecorations: false,
	enableLiveHints: false,

	// ─── Paste ──────────────────────────────────────────────────────────
	enablePasteTypograph: false,
	enablePasteCleanup: false,
	// Уступать другим плагинам вставки (Paste Table, NamedLinks и т. п.),
	// чтобы не мешать им обрабатывать Ctrl+V.
	pasteRespectOtherPlugins: true,

	// ─── Волна 2 (продолжение) ──────────────────────────────────────────
	enableShortWordsJoin: false,

	// ─── Пакетная обработка папки (Фаза 7) ──────────────────────────────
	folderBatchMode: 'full',
	folderBatchRecursive: true,
	folderBatchOnlyChanged: true,
	folderBatchBackups: true,
	folderBatchSkipFrontmatterOff: true,
	folderBatchExclude: '',
	folderBatchMaxRuns: 5,
	folderBatchMaxBytes: 50 * 1024 * 1024,

	// ─── Локализация ────────────────────────────────────────────────────
	language: 'auto',

	// ─── Welcome ────────────────────────────────────────────────────────
	welcomeShown: false,
	lastSeenVersion: '',

	// Структурные правила (релиз 3.0): независимые тумблеры, по умолчанию выключены.
	enableStructTrailingSpaces: false,
	enableStructBlankLines: false,
	enableStructFinalNewline: false,
	enableStructHeadingPunctuation: false,
	enableStructBulletMarkers: false,
	enableStructEmptyListMarkers: false,
	enableStructFootnotePunctuation: false,
	enableStructLinkSpacing: false,
	enableStructUnorderedStyle: false,
	enableStructListMarkerSpace: false,
	enableStructConsecutiveListMarkers: false,
	enableStructListBlankLines: false,
	enableStructSpaceAroundChars: false,
	spaceAroundChars: '',
	enableStructHyphenatedLineBreaks: false,
	enableStructBlockquoteStyle: false,

	// Опции правил (релиз 3.0, §2)
	numberSeparator: 'nbsp',
	decimalMark: 'comma',
	dashStyle: 'em',
	quoteStyle: 'guillemets',
	enableFrontmatterProfiles: false,
	customProfilesJson: '{}',
	folderProfilesJson: '{}',
	tagProfilesJson: '{}',

	// Знак минус и неразрывный дефис (релиз 3.0)
	enableMinusSign: false,
	minusMode: 'negative',
	nbspSymbol: 'nbsp',
	dateFormat: 'local',
	phoneFormat: 'plus7',
	arrowsEnabled: '',
	mathEnabled: '',
	enableNonBreakingHyphen: false,
	nbHyphenList: '',
	enableHyphenU2010: false,
	enableFigureDash: false,
};
