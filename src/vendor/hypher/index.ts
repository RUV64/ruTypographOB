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

/** Формат «сырых» паттернов после парсинга TeX-нотации. 
 *
 * Принимает оба формата паттернов:
 *   1. { 'а1б': [0, 1, 0], 'аб1в': [0, 0, 1, 0] } — «сырые» паттерны;
 *   2. { "2": "а1б б1в", "3": "аб1в", ... } — группы по длине из
 *      пакетов hyphenation.* (space-separated строки);
 *   3. Обёртка { patterns, leftmin, rightmin } над любым из вариантов.
 *
 * Все три нормализуются в формат (1) в конструкторе → createTrie.
 */

export interface Pattern {
	[key: string]: number[];
}

export interface PatternBundle {
	patterns: Pattern | Record<string, string | number[]>;
	leftmin?: number;
	rightmin?: number;
	exceptions?: Record<string, number[]>;
	id?: string;
}

export interface HypherOptions {
	minPrefix?: number;
	minSuffix?: number;
	hyphenChar?: string;
	leftmin?: number;
	rightmin?: number;
	exceptions?: Record<string, number[]>;
}

interface TrieNode {
	[letter: string]: TrieNode | number[] | undefined;
	$?: number[];
}

/**
 * Парсит TeX-паттерн: "а1б" → { letters: 'аб', points: [0, 1, 0] }.
 *
 * Алгоритм:
 *   • digit N → points[last] = N (заменяет предыдущий 0 на приоритет);
 *   • letter L → letters += L, points.push(0) (между буквами новый 0).
 */
function parseTeXPattern(p: string): { letters: string; points: number[] } {
	const letters: string[] = [];
	const points: number[] = [0];
	for (const c of p) {
		if (/[0-9]/.test(c)) {
			points[points.length - 1] = parseInt(c, 10);
		} else {
			letters.push(c);
			points.push(0);
		}
	}
	return { letters: letters.join(''), points };
}

/**
 * Нормализует любой поддерживаемый формат в Pattern ({ 'а1б': [0,1,0] }).
 */
function normalizeToPattern(patterns: Pattern | Record<string, string | number[]>): Pattern {
	const result: Pattern = {};
	for (const key in patterns) {
		if (!Object.prototype.hasOwnProperty.call(patterns, key)) continue;
		const value = patterns[key];
		if (typeof value === 'string') {
			// Формат hyphenation.*: { "2": "а1б б1в в1г" }
			for (const p of value.split(/\s+/).filter(Boolean)) {
				const { letters, points } = parseTeXPattern(p);
				if (letters.length > 0) result[letters] = points;
			}
		} else if (Array.isArray(value)) {
			// Уже нормализованный: { "а1б": [0, 1, 0] }
			result[key] = value;
		}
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
			if (!node[c] || Array.isArray(node[c]) || typeof node[c] === 'number') {
				node[c] = {} as TrieNode;
			}
			node = node[c] as TrieNode;
		}
		node.$ = points;
	}
	return trie;
}

export class Hypher {
	private trie: TrieNode;
	private leftmin: number;
	private rightmin: number;
	private hyphenChar: string;
	private exceptions: Record<string, number[]>;

	constructor(patterns: Pattern | PatternBundle, options?: HypherOptions) {
		let pats: Pattern;
		let opts: HypherOptions;

		if ('patterns' in (patterns as PatternBundle) && (patterns as PatternBundle).patterns) {
			const bundle = patterns as PatternBundle;
			pats = normalizeToPattern(bundle.patterns as any);
			opts = {
				...options,
				leftmin: bundle.leftmin ?? options?.leftmin,
				rightmin: bundle.rightmin ?? options?.rightmin,
				exceptions: bundle.exceptions ?? options?.exceptions
			};
		} else {
			pats = normalizeToPattern(patterns as any);
			opts = options ?? {};
		}

		this.trie = createTrie(pats);
		this.leftmin = opts.leftmin ?? opts.minPrefix ?? 2;
		this.rightmin = opts.rightmin ?? opts.minSuffix ?? 2;
		this.hyphenChar = opts.hyphenChar ?? '\u00AD';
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
			let node: TrieNode | undefined = this.trie;
			for (let j = i; j < padded.length; j++) {
				const c = padded[j];
				const next = node[c];
				if (!next || Array.isArray(next) || typeof next === 'number') break;
				node = next as TrieNode;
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

	hyphenateText(text: string, minLength: number = this.leftmin + this.rightmin): string {
		return text.replace(/([а-яёa-z]+)/gi, (word) => {
			if (word.length < minLength) return word;
			const parts = this.hyphenate(word);
			return parts.length === 1 ? word : parts.join(this.hyphenChar);
		});
	}
}

export default Hypher;
