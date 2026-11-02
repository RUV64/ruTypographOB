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
	// Символы
	enableEllipsis: boolean;
	enableArrows: boolean;
	enableMathSymbols: boolean;
	enableCopyright: boolean;
	// Кавычки и тире
	enableQuotes: boolean;
	enableDialogueDashes: boolean;
	// Дополнительно
	enableCustomReplacements: boolean;
	customReplacements: string;
	useUnicodeEntities: boolean;
	showPreview: boolean;
}

/** Результат одной трансформации: новый текст + сколько замен сделано. */
export interface TransformResult {
	text: string;
	count: number;
}

/** Контекст, доступный каждой трансформации. */
export interface TransformContext {
	settings: RushyfenSettings;
	hypher: Hypher;
}

/**
 * Сигнатура трансформации.
 * Простые трансформации могут игнорировать ctx — TS позволяет
 * функции с меньшим числом параметров там, где ожидается большее.
 */
export type Transform = (text: string, ctx: TransformContext) => TransformResult;

/** Запись статистики для превью-модалки. */
export interface StatEntry {
	name: string;
	count: number;
}

/**
 * Ключи настроек, которые управляют трансформациями.
 * Явный union — читаемее, чем mapped type, и не включает
 * showPreview / useUnicodeEntities (это UI-настройки, а не трансформации).
 */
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
	| 'enableQuotes'
	| 'enableDialogueDashes'
	| 'enableCustomReplacements';
