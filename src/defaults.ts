import type { RushyfenSettings } from './types';

export const DEFAULT_SETTINGS: RushyfenSettings = {
	enableSoftHyphens: true,
	minWordLength: 5,

	enableFunctionWords: true,
	enableParticles: true,
	enableAddressParts: true,
	enableReferences: true,
	enableUnits: true,
	enableNumberWords: true,
	enableParentheses: true,
	enableSpaceCleanup: true,

	enableEllipsis: true,
	enablePunctuation: true,
	enableArrows: false,
	enableMathSymbols: false,
	enableCopyright: true,
	enableFractions: true,
	enableApostrophe: true,
	enableSymbolsMisc: true,

	enableNumberFormatting: true,
	enableCurrency: true,
	enableOrdinals: true,
	enableIsoDates: true,
	enableMillionsNbsp: true,
	enablePhones: true,

	enableQuotes: true,
	enableDialogueDashes: false,
	enableExtendedDashes: true,

	enableExtendedNbsp: true,
	enableYo: false,

	// Волна 2
	enableRomanNumerals: true,
	enableWordRepeats: false,
	enableForceSpaces: true,
	enableNumberAnyWord: true,
	enableSentenceEndNbsp: true,
	enableCommaBeforeConj: false,
	enableNormalizeNbsp: false,

	enableCustomReplacements: false,
	customReplacements: '',
	useUnicodeEntities: true,
	showPreview: true,
	yoDictionaryPath: '',

	enableLiveMode: false,
	liveTriggerChars: ' .,!?;:…—–"»)]}',

	enablePasteTypograph: false,
	enableShortWordsJoin: false,
	welcomeShown: false
};
