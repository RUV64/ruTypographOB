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

	enableNumberFormatting: true,
	enableCurrency: true,
	enableOrdinals: true,
	enableIsoDates: true,

	enableQuotes: true,
	enableDialogueDashes: false,
	enableExtendedDashes: true,

	enableCustomReplacements: false,
	customReplacements: '',
	useUnicodeEntities: true,
	showPreview: true
};
