/**
 * Vendor: hypher@0.2.5 — алгоритм расстановки переносов по Ляну.
 *
 * Источник: https://github.com/bramstein/hypher (MIT)
 * Оригинальный автор: Bram Stein
 *
 * Зачем vendor:
 *   • пакет заброшен с 2017 года, но код чистый и стабильный;
 *   • убираем supply-chain риск (даже минимальный);
 *   • полный контроль над алгоритмом (можно патчить под свои edge-cases);
 *   • API 1:1 совместим с оригиналом — вся остальная кодовая база
 *     (addSoftHyphens, тесты) работает без изменений.
 *
 * Формат паттернов (уже распарсенный, из hyphenation.ru):
 *   { 'аб': [0, 1, 0], 'абв': [1, 0, 0], ... }
 *   Ключ — буквы (без цифр), массив — points в позициях:
 *     points[k] — точка ПЕРЕД pattern[k] (0-based).
 *   Нечётные points (1, 3, 5, ...) — места разрыва слога.
 *
 * Алгоритм (кратко):
 *   1. Паддируем слово: word → "." + word.toLowerCase() + "."
 *   2. Для каждой позиции padded-строки travers по trie, собираем points.
 *   3. Применяем points к оригинальному слову (со сдвигом на leading dot).
 *   4. Нечётные points внутри [leftmin, length - rightmin] — места разрыва.
 */

/**
 * Формат паттернов: { 'аб': [0, 1, 0], 'абв': [1, 0, 0], ... }.
 * Числа — приоритеты точек переноса (нечётные — место разрыва слога).
 */
export interface Pattern {
	[key: string]: number[];
}

/** Обёртка из hyphenation.*: { patterns, leftmin, rightmin }. */
export interface PatternBundle {
	patterns: Pattern;
	leftmin?: number;
	rightmin?: number;
	exceptions?: Record<string, number[]>;
	id?: string;
}

export interface HypherOptions {
	leftmin?: number;
	rightmin?: number;
	exceptions?: Record<string, number[]>;
}

interface TrieNode {
	[letter: string]: TrieNode | number[] | undefined;
	$?: number[];
}

/**
 * Оставляет только валидные (массивные) значения паттернов — отбрасывает
 * мусорные ключи, если они попали в исходные данные.
 */
function normalizeToPattern(patterns: Pattern): Pattern {
	const result: Pattern = {};
	for (const key of Object.keys(patterns)) {
		const value = patterns[key];
		if (Array.isArray(value)) result[key] = value;
	}
	return result;
}

function createTrie(patterns: Pattern): TrieNode {
	const trie: TrieNode = {};
	for (const pattern of Object.keys(patterns)) {
		const points = patterns[pattern];
		let node: TrieNode = trie;
		for (let i = 0; i < pattern.length; i++) {
			const c = pattern[i];
			let next = node[c];
			if (!next || Array.isArray(next)) {
				next = {};
				node[c] = next;
			}
			node = next;
		}
		node.$ = points;
	}
	return trie;
}

export class Hypher {
	private trie: TrieNode;
	private leftmin: number;
	private rightmin: number;
	private exceptions: Record<string, number[]>;

	constructor(patterns: Pattern | PatternBundle, options?: HypherOptions) {
		let pats: Pattern;
		let opts: HypherOptions;

		if ('patterns' in (patterns as PatternBundle) && (patterns as PatternBundle).patterns) {
			const bundle = patterns as PatternBundle;
			pats = normalizeToPattern(bundle.patterns);
			opts = {
				...options,
				leftmin: bundle.leftmin ?? options?.leftmin,
				rightmin: bundle.rightmin ?? options?.rightmin,
				exceptions: bundle.exceptions ?? options?.exceptions
			};
		} else {
			pats = normalizeToPattern(patterns as Pattern);
			opts = options ?? {};
		}

		this.trie = createTrie(pats);
		this.leftmin = opts.leftmin ?? 2;
		this.rightmin = opts.rightmin ?? 2;
		this.exceptions = opts.exceptions ?? {};
	}

	hyphenate(word: string): string[] {
		const wordLength = word.length;
		if (wordLength < this.leftmin + this.rightmin) return [word];

		const lower = word.toLowerCase();
		if (this.exceptions[lower]) {
			const indexes = this.exceptions[lower];
			const parts: string[] = [];
			let start = 0;
			for (const idx of indexes) {
				if (idx > start && idx < wordLength) {
					parts.push(word.slice(start, idx));
					start = idx;
				}
			}
			parts.push(word.slice(start));
			return parts.length > 1 ? parts : [word];
		}

		const padded = '.' + lower + '.';
		const points: number[] = Array.from({ length: padded.length }, () => 0);

		for (let i = 0; i < padded.length; i++) {
			let node: TrieNode = this.trie;
			for (let j = i; j < padded.length; j++) {
				const c = padded[j];
				const next: TrieNode | number[] | undefined = node[c];
				if (!next || Array.isArray(next)) break;
				node = next;
				if (node.$) {
					const offset = i;
					const arr = node.$;
					for (let k = 0; k < arr.length; k++) {
						const p = offset + k;
						if (p < points.length && points[p] < arr[k]) {
							points[p] = arr[k];
						}
					}
				}
			}
		}

		const parts: string[] = [];
		let start = 0;
		for (let i = this.leftmin; i <= wordLength - this.rightmin; i++) {
			if (points[i + 1] % 2 === 1) {
				parts.push(word.slice(start, i));
				start = i;
			}
		}
		parts.push(word.slice(start));

		return parts.length > 1 ? parts : [word];
	}
}

export default Hypher;
