import type { RushyfenSettings, Transform, YoDictionary } from '../src/types';
import { DEFAULT_SETTINGS } from '../src/defaults';
import fc from 'fast-check';

/** Создаёт настройки с переопределениями. */
export function settings(overrides: Partial<RushyfenSettings> = {}): RushyfenSettings {
	return { ...DEFAULT_SETTINGS, ...overrides };
}

/** Прогоняет один transform с настройками и возвращает результат. */
export function run(
	transform: Transform,
	text: string,
	overrides: Partial<RushyfenSettings> = {},
	yoDict: YoDictionary = new Map()
) {
	return transform(text, {
		settings: settings(overrides),
		hypher: null as any,
		yoDictionary: yoDict
	});
}

/** Фейковый Hypher для детерминированных тестов переносов. */
export function fakeHypher(splits: Record<string, string[]>) {
	return {
		hyphenate(word: string): string[] {
			return splits[word] ?? [word];
		}
	} as any;
}

export const NBSP = '\u00A0';
export const SHY = '\u00AD';

// ─── Генераторы fast-check ────────────────────────────────────────────
//
// ВАЖНО: fast-check НЕ поддерживает флаг `i` в stringMatching.
// Все регексы для генераторов — без флагов; регистр задаётся явными
// классами [а-яёА-ЯЁ].

/** Только строчные русские буквы, 2–15 символов. */
export const russianWordLower = fc.stringMatching(/^[а-яё]{2,15}$/);

/** Слово с заглавной первой буквой + строчные. */
export const russianWordCapitalized = fc.stringMatching(/^[А-ЯЁ][а-яё]{1,14}$/);

/** Смешанный регистр (включая полностью заглавные). */
export const russianWordMixed = fc.stringMatching(/^[а-яёА-ЯЁ]{2,15}$/);

/**
 * «Типичное» русское слово: 80% строчных, 20% с заглавной.
 * fc.oneof с весами — правильный способ задать распределение.
 */
export const russianWord = fc.oneof(
	{ weight: 8, arbitrary: russianWordLower },
	{ weight: 2, arbitrary: russianWordCapitalized }
);

/** Генератор смешанного текста: буквы, цифры, пунктуация, кавычки. */
export const mixedText = fc.stringMatching(
	/^[а-яёa-z0-9\s.,;:!?"'«»„""()[\]{}<>/\\|@#$%^&*+=~`_-]{0,200}$/
);

/** Генератор текста с типичными «специальными» вставками. */
export const textWithSpecials = fc
	.array(
		fc.oneof(
			fc.constant('`code`'),
			fc.constant('```\nfenced\n```'),
			fc.constant('$x^2$'),
			fc.constant('$$y^2$$'),
			fc.constant('\\(z\\)'),
			fc.constant('[text](url)'),
			fc.constant('[[wiki]]'),
			fc.constant('#тег'),
			fc.constant('<span>x</span>'),
			fc.constant('<!-- c -->'),
			fc.constant('> [!note]'),
			fc.constant('"цитата"'),
			fc.constant('5 кг'),
			fc.constant('2024 год'),
			fc.constant('...'),
			russianWord
		),
		{ minLength: 0, maxLength: 20 }
	)
	.map(parts => parts.join(' '));
