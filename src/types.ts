import type Hypher from 'hypher';

export interface RushyfenSettings {
	// Переносы
	enableSoftHyphens: boolean;
	minWordLength: number;
	// Пробелы и склейки
	enableFunctionWords: boolean;
	enableParticles: boolean;
	enableAddressParts: boolean;
	enableReferences: boolean;
	enableUnits: boolean;
	enableNumberWords: boolean;
	enableParentheses: boolean;
	enableSpaceCleanup: boolean;
	// Символы
	enableEllipsis: boolean;
	enablePunctuation: boolean;
	enableArrows: boolean;
	enableMathSymbols: boolean;
	enableCopyright: boolean;
	enableFractions: boolean;   // ← новое
	// Числа и валюта
	enableNumberFormatting: boolean;
	enableCurrency: boolean;
	enableOrdinals: boolean;
	enableIsoDates: boolean;
	// Кавычки и тире
	enableQuotes: boolean;
	enableDialogueDashes: boolean;
	enableExtendedDashes: boolean;
	// A9: расширенные NBSP
	enableExtendedNbsp: boolean;
	// A11: ёфикатор
	enableYo: boolean;
	// Дополнительно
	enableCustomReplacements: boolean;
	customReplacements: string;
	useUnicodeEntities: boolean;
	showPreview: boolean;
	// Путь к папке с yo.json (относительно папки плагина; пусто = «data/»)
	yoDictionaryPath: string;

	/**
	 * Live-режим: применять типографику автоматически при вводе.
	 * Мягкие переносы в live-режиме НЕ ставятся (принудительно).
	 * Обрабатывается только текущая строка — многострочные
	 * code-блоки/math/frontmatter не защищены на уровне файла.
	 */
	enableLiveMode: boolean;
	/**
	 * Символы, после ввода которых срабатывает live-обработка.
	 * Пробел в начале — по умолчанию, самый частый триггер.
	 */
	liveTriggerChars: string;
}

export interface TransformResult {
	text: string;
	count: number;
}

export interface TransformContext {
	settings: RushyfenSettings;
	hypher: Hypher;
	/** A11: словарь ёфикатора, загруженный из yo.json (может быть пустым). */
	yoDictionary: Record<string, string>;
}

export type Transform = (text: string, ctx: TransformContext) => TransformResult;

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
}

export type TransformToggleKey =
	| 'enableSoftHyphens'
	| 'enableFunctionWords'
	| 'enableParticles'
	| 'enableAddressParts'
	| 'enableReferences'
	| 'enableUnits'
	| 'enableNumberWords'
	| 'enableParentheses'
	| 'enableEllipsis'
	| 'enableArrows'
	| 'enableMathSymbols'
	| 'enableCopyright'
	| 'enableFractions'          // ← новое
	| 'enableQuotes'
	| 'enableDialogueDashes'
	| 'enableCustomReplacements'
	| 'enableNumberFormatting'
	| 'enableCurrency'
	| 'enableOrdinals'
	| 'enableIsoDates'
	| 'enablePunctuation'
	| 'enableSpaceCleanup'
	| 'enableExtendedDashes'
	| 'enableExtendedNbsp'
	| 'enableYo'
	| 'enableLiveMode';
