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
	enableFractions: boolean;
	enableApostrophe: boolean;
	enableSymbolsMisc: boolean;
	// Числа и валюта
	enableNumberFormatting: boolean;
	enableCurrency: boolean;
	enableOrdinals: boolean;
	enableIsoDates: boolean;
	enableMillionsNbsp: boolean;
	enablePhones: boolean;
	// Кавычки и тире
	enableQuotes: boolean;
	enableDialogueDashes: boolean;
	enableExtendedDashes: boolean;
	// A9
	enableExtendedNbsp: boolean;
	// A11
	enableYo: boolean;
	// Волна 2
	enableRomanNumerals: boolean;
	enableWordRepeats: boolean;
	enableForceSpaces: boolean;
	enableNumberAnyWord: boolean;
	enableSentenceEndNbsp: boolean;
	enableCommaBeforeConj: boolean;
	enableNormalizeNbsp: boolean;
	// Дополнительно
	enableCustomReplacements: boolean;
	customReplacements: string;
	useUnicodeEntities: boolean;
	showPreview: boolean;
	yoDictionaryPath: string;
	// Live-режим
	enableLiveMode: boolean;
	liveTriggerChars: string;
	// Paste
	enablePasteTypograph: boolean;
	// Welcome
	welcomeShown: boolean;
	enableShortWordsJoin: boolean;
}

export interface TransformResult { text: string; count: number; }
export interface TransformContext {
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: Record<string, string>;
}
export type Transform = (text: string, ctx: TransformContext) => TransformResult;
export interface StatEntry { name: string; count: number; }
export interface YoDictionaryStatus { loaded: boolean; count: number; path: string; error: string | null; }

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
	| 'enableRomanNumerals' | 'enableWordRepeats' | 'enableForceSpaces'
	| 'enableNumberAnyWord' | 'enableSentenceEndNbsp' | 'enableCommaBeforeConj'
	| 'enableNormalizeNbsp' | 'enableShortWordsJoin';
