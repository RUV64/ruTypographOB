declare module 'hypher' {
	interface HypherOptions {
		minPrefix?: number;
		minSuffix?: number;
		hyphenChar?: string;
	}

	interface Pattern {
		[key: string]: number[];
	}

	class Hypher {
		constructor(patterns: Pattern, options?: HypherOptions);
		hyphenate(word: string): string[];
		hyphenateText(text: string, minLength?: number): string;
	}

	export = Hypher;
}

declare module 'hyphenation.ru' {
	import { Pattern } from 'hypher';
	const patterns: Pattern;
	export default patterns;
}
