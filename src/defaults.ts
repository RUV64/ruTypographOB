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

	enableNumberFormatting: true,
	enableCurrency: true,
	enableOrdinals: true,
	enableIsoDates: true,

	enableQuotes: true,
	enableDialogueDashes: false,
	enableExtendedDashes: true,

	enableLiveMode: false,
	liveTriggerChars: ' .,!?;:…—–"»)]}',

	// A9: расширенные NBSP — включены
	enableExtendedNbsp: true,
	// A11: ёфикатор — выключен по умолчанию (агрессивная замена е→ё)
	enableYo: false,

	enableCustomReplacements: false,
	customReplacements: '',
	useUnicodeEntities: true,
	showPreview: true,
	yoDictionaryPath: ''
};
