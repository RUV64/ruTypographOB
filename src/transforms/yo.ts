/**
 * Ёфикатор: замена «е» на «ё» по словарю.
 *
 * Словарь приходит из:
 *   1) yo.json — загружается в typography.ts, лежит в ctx.yoDictionary;
 *   2) customReplacements — строки без «|» и содержащие «ё»
 *      автоматически добавляются (например, «ёлка» в customReplacements).
 *
 * Поведение:
 *   • Ключ — слово с «е», значение — слово с «ё»: «елка» → «ёлка».
 *   • Регистр сохраняется только для первой буквы: «Елка» → «Ёлка».
 *   • Идемпотентность: ключи = замена ё→е, поэтому слово, уже
 *     содержащее «ё», не входит в ключи и не будет тронуто.
 *   • Невидимые символы (SHY, ZWSP, комбинирующие знаки, …) не разрывают
 *     слово и сохраняются в результате: «бе\u00ADре\u00ADза» → «бе\u00ADрё\u00ADза».
 *   • Пробел в ключе фразы совпадает и с NBSP: «все же» → «всё\u00A0же».
 *
 * Производительность:
 *   Индекс словаря кэшируется по объекту словаря и строке customReplacements,
 *   текст сканируется одним проходом. Это дешевле, чем компилировать RegExp
 *   на каждое из 58 000 слов при каждом вызове.
 */
import { PHRASE_SPACE_CHARS, TRANSPARENT_CHARS } from '../constants';
import type { Transform, TransformContext, YoDictionary } from '../types';
import { escapeRegex } from '../utils/regex';
import { parseYoWords, parseLegacyYoWords } from './custom-legacy';

const transparentTail = String.raw`[${TRANSPARENT_CHARS}]*`;
const wordChar = String.raw`[\p{L}\p{M}\p{N}]`;
// Левая граница без lookbehind (iOS < 16.4): совпадение не должно быть
// частью слова слева, т.е. перед ним нет `wordChar transparentTail`.
const wordBeforeRe = new RegExp(`${wordChar}${transparentTail}$`, 'u');
const transparentRe = new RegExp(String.raw`^[${TRANSPARENT_CHARS}]$`, 'u');
const spaceRe = new RegExp(String.raw`^[${PHRASE_SPACE_CHARS}]$`, 'u');
const wordOnlyRe = new RegExp(String.raw`^${wordChar}+$`, 'u');
const phraseRe = new RegExp(String.raw`^${wordChar}+( ${wordChar}+)+$`, 'u');

interface DictEntry {
	yoWord: string;
	/** Позиция ключа в словаре — сохраняет порядок обработки при совпадении нескольких ключей. */
	order: number;
}

interface Candidate extends DictEntry {
	endToken: number;
}

interface DictIndex {
	words: Map<string, DictEntry>;
	phrases: Map<string, DictEntry>;
	/** Ключи с произвольными символами (дефис, скобки и т. п.) — обрабатываются RegExp. */
	other: Array<{ regex: RegExp; yoWord: string }>;
	maxPhraseWords: number;
}

/** Канонический вид ключа: невидимые символы убраны, все пробелы → одиночный пробел. */
function canonicalKey(eWord: string): string {
	let result = '';
	for (const ch of eWord) {
		if (transparentRe.test(ch)) continue;
		result += spaceRe.test(ch) ? ' ' : ch;
	}
	return result;
}

/** Шаблон для ключа с произвольными символами — используется редко. */
function buildPattern(key: string): RegExp {
	const body = Array.from(key, ch =>
		`${spaceRe.test(ch) ? `[${PHRASE_SPACE_CHARS}]` : escapeRegex(ch)}${transparentTail}`
	).join('');

	// Левая граница (`wordChar transparent*`) проверяется в applyYo через
	// offset вместо lookbehind — не поддерживается на iOS < 16.4.
	return new RegExp(
		`${body}(?!${transparentTail}${wordChar})`,
		'giu'
	);
}

function indexDictionary(dict: YoDictionary): DictIndex {
	const words = new Map<string, DictEntry>();
	const phrases = new Map<string, DictEntry>();
	const other: DictIndex['other'] = [];
	let maxPhraseWords = 1;
	let order = 0;

	for (const [eWord, yoWord] of dict) {
		if (!eWord || !yoWord) continue;
		const key = canonicalKey(eWord);
		const lower = key.toLowerCase();

		if (wordOnlyRe.test(key)) {
			// Первый ключ в словаре имеет приоритет, как и при последовательной замене.
			if (!words.has(lower)) words.set(lower, { yoWord, order });
		} else if (phraseRe.test(key)) {
			if (!phrases.has(lower)) phrases.set(lower, { yoWord, order });
			maxPhraseWords = Math.max(maxPhraseWords, key.split(' ').length);
		} else {
			other.push({ regex: buildPattern(key), yoWord });
		}
		order++;
	}

	return { words, phrases, other, maxPhraseWords };
}

/**
 * Собирает замену, сохраняя невидимые символы и исходный вид пробелов.
 * Буквы берутся из значения словаря по порядку, а пробелы не учитываются
 * и восстанавливаются из совпадения («все же» → «всё\u00A0же»).
 */
/** Слово целиком в верхнем регистре («ВСЕ»), а не только первая буква («Все»). */
function isAllCaps(word: string): boolean {
	const letters = word.replace(/[^\p{L}]/gu, '');
	return letters.length > 0 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
}

function buildReplacement(match: string, yoWord: string, capitalize: boolean, upper = false): string {
	const letters = Array.from(yoWord).filter(ch => !spaceRe.test(ch) && !transparentRe.test(ch));
	if (upper) {
		// «ВСЕ» → «ВСЁ»: сохраняем верхний регистр целиком.
		for (let i = 0; i < letters.length; i++) letters[i] = letters[i].toUpperCase();
	} else if (capitalize && letters.length > 0) {
		letters[0] = letters[0].toUpperCase();
	}

	let index = 0;
	let result = '';
	for (const ch of match) {
		if (transparentRe.test(ch) || spaceRe.test(ch)) {
			result += ch;
		} else {
			result += letters[index++] ?? '';
		}
	}
	return result + letters.slice(index).join('');
}

/**
 * Канонический текст: невидимые символы удалены, NBSP приведён к пробелу.
 * positions[i] — индекс символа canonical[i] в исходном тексте.
 */
function canonicalize(text: string): { canonical: string; positions: number[] } {
	const chars: string[] = [];
	const positions: number[] = [];

	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (transparentRe.test(ch)) continue;
		chars.push(spaceRe.test(ch) ? ' ' : ch);
		positions.push(i);
	}

	return { canonical: chars.join(''), positions };
}

/** Индекс словаря переиспользуется между вызовами: словарь меняется только при перезагрузке. */
const indexCache = new WeakMap<YoDictionary, Map<string, DictIndex>>();

/** yo.json + «свои ё-слова» из двух источников (старое поле и новая секция). */
function buildEffectiveDict(ctx: TransformContext): YoDictionary {
	// Копия нужна, чтобы добавление customReplacements не мутировало
	// словарь плагина: по нему кэшируется индекс в indexCache.
	const dict: YoDictionary = new Map(ctx.yoDictionary);
	for (const { wrong, right } of parseLegacyYoWords(ctx.settings.customReplacements || '')) {
		dict.set(wrong, right);
	}
	for (const { wrong, right } of parseYoWords(ctx.settings.yoWordsText || '')) {
		dict.set(wrong, right);
	}
	return dict;
}

/**
 * Эффективный словарь ёфикатора (yo.json + «свои ё-слова») для отчётов/диагностики.
 */
export function effectiveYoDictionary(ctx: TransformContext): YoDictionary {
	return buildEffectiveDict(ctx);
}

/**
 * Собирает пары «было → станет» для отчёта (без изменения текста).
 * Сканирует слова; фразовые ключи в отчёт не попадают.
 */
export function collectYoChanges(text: string, dict: YoDictionary): Array<{ from: string; to: string }> {
	const out: Array<{ from: string; to: string }> = [];
	const seen = new Set<string>();
	const re = /[\p{L}\p{M}\p{N}]+/gu;
	let match: RegExpExecArray | null;

	while ((match = re.exec(text)) !== null) {
		const word = match[0];
		const key = word.toLowerCase().replace(/ё/g, 'е');
		const yo = dict.get(key);
		if (!yo || seen.has(word)) continue;
		seen.add(word);
		const capitalized = word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase();
		out.push({ from: word, to: capitalized ? yo.charAt(0).toUpperCase() + yo.slice(1) : yo });
	}
	return out;
}

function getDictIndex(ctx: TransformContext): DictIndex {
	// Ключ кэша обязан учитывать ВСЕ входы buildEffectiveDict: и старое поле
	// customReplacements, и новую секцию yoWordsText. Иначе правка «Своих
	// ё-слов» в настройках не применится до перезагрузки плагина.
	const key = `${ctx.settings.customReplacements || ''}\u0000${ctx.settings.yoWordsText || ''}`;
	let byKey = indexCache.get(ctx.yoDictionary);
	if (!byKey) {
		byKey = new Map();
		indexCache.set(ctx.yoDictionary, byKey);
	}

	let index = byKey.get(key);
	if (!index) {
		index = indexDictionary(buildEffectiveDict(ctx));
		byKey.set(key, index);
	}
	return index;
}

export const applyYo: Transform = (text, ctx) => {
	let count = 0;

	const index = getDictIndex(ctx);
	const { canonical, positions } = canonicalize(text);

	// ─── Сканируем слова канонического текста ────────────────────
	const tokens: Array<{ start: number; end: number; text: string }> = [];
	const wordScanRe = new RegExp(`${wordChar}+`, 'gu');
	let match: RegExpExecArray | null;
	while ((match = wordScanRe.exec(canonical)) !== null) {
		tokens.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
	}

	const replacements: Array<{ start: number; end: number; yoWord: string; capitalize: boolean; upper: boolean }> = [];
	for (let i = 0; i < tokens.length;) {
		let best: Candidate | null = null;

		// Фраза: между соседними словами ровно один пробел.
		for (let len = index.maxPhraseWords; len >= 2; len--) {
			if (i + len > tokens.length) continue;
			const entry = index.phrases.get(tokens.slice(i, i + len).map(t => t.text).join(' ').toLowerCase());
			if (!entry || (best && entry.order >= best.order)) continue;

			let contiguous = true;
			for (let j = i; j + 1 < i + len; j++) {
				if (canonical.slice(tokens[j].end, tokens[j + 1].start) !== ' ') {
					contiguous = false;
					break;
				}
			}
			if (contiguous) best = { ...entry, endToken: i + len };
		}

		const single = index.words.get(tokens[i].text.toLowerCase());
		if (single && (!best || single.order < best.order)) {
			best = { ...single, endToken: i + 1 };
		}

		if (best) {
			const first = canonical[tokens[i].start];
			replacements.push({
				start: tokens[i].start,
				end: tokens[best.endToken - 1].end,
				yoWord: best.yoWord,
				capitalize: first === first.toUpperCase() && first !== first.toLowerCase(),
				upper: isAllCaps(tokens[i].text)
			});
			i = best.endToken;
		} else {
			i++;
		}
	}

	// ─── Применяем замены справа налево, чтобы индексы не сдвигались ──
	for (let i = replacements.length - 1; i >= 0; i--) {
		const { start, end, yoWord, capitalize, upper } = replacements[i];
		const from = positions[start];
		const to = positions[end - 1] + 1;
		const replacement = buildReplacement(text.slice(from, to), yoWord, capitalize, upper);
		text = text.slice(0, from) + replacement + text.slice(to);
		count++;
	}

	// ─── Редкие ключи с произвольными символами ──────────────────
	for (const { regex, yoWord } of index.other) {
		text = text.replace(regex, (match: string, offset: number, str: string) => {
			// Не часть слова слева (эмуляция lookbehind `wordChar transparent*`).
			if (offset > 0 && wordBeforeRe.test(str.slice(0, offset))) return match;
			count++;
			const capitalize = match[0] === match[0].toUpperCase()
				&& match[0] !== match[0].toLowerCase();
			return buildReplacement(match, yoWord, capitalize, isAllCaps(match));
		});
	}

	return { text, count };
};
