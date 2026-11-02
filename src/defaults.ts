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
	enableEllipsis: true,
	enableArrows: false,
	enableMathSymbols: false,
	enableCopyright: true,
	enableQuotes: true,
	enableDialogueDashes: false,
	enableCustomReplacements: false,
	customReplacements: '',
	useUnicodeEntities: true,
	showPreview: true
};
