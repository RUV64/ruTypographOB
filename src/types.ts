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
	// Числа и валюта
	enableNumberFormatting: boolean;
	enableCurrency: boolean;
	enableOrdinals: boolean;
	enableIsoDates: boolean;
	// Кавычки и тире
	enableQuotes: boolean;
	enableDialogueDashes: boolean;
	enableExtendedDashes: boolean;
	// Дополнительно
	enableCustomReplacements: boolean;
	customReplacements: string;
	useUnicodeEntities: boolean;
	showPreview: boolean;
}

export interface TransformResult {
	text: string;
	count: number;
}

export interface TransformContext {
	settings: RushyfenSettings;
	hypher: Hypher;
}

export type Transform = (text: string, ctx: TransformContext) => TransformResult;

export interface StatEntry {
	name: string;
	count: number;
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
	| 'enableQuotes'
	| 'enableDialogueDashes'
	| 'enableCustomReplacements'
	| 'enableNumberFormatting'
	| 'enableCurrency'
	| 'enableOrdinals'
	| 'enableIsoDates'
	| 'enablePunctuation'
	| 'enableSpaceCleanup'
	| 'enableExtendedDashes';
