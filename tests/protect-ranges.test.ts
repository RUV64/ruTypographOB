import { describe, it, expect } from 'vitest';
import { processTypographText, DEFAULT_SETTINGS } from '../src/core';
import type { RushyfenSettings } from '../src/types';
import type { Hypher } from '../src/vendor/hypher';

/**
 * protect диапазонами (код-поинты) — взято по мотивам polytypo.
 * Диапазон для правил непрозрачен и возвращается байт-в-байт.
 */
const noHyphenation = { hyphenate: (word: string) => [word] } as unknown as Hypher;

function run(input: string, protect?: ReadonlyArray<readonly [number, number]>): string {
	const settings: RushyfenSettings = { ...DEFAULT_SETTINGS, enableSoftHyphens: false };
	return processTypographText(
		input,
		{ settings, hypher: noHyphenation, yoDictionary: new Map() },
		{ mode: 'full', protect }
	).text;
}

describe('protect диапазонами', () => {
	it('диапазон остаётся нетронутым, окружение обрабатывается', () => {
		// «внешние» кавычки → «ёлочки», внутренние (в диапазоне) — как есть.
		const input = '"внешние ${"внутри"}"';
		// ${"внутри"} — код-поинты [9, 20).
		expect(run(input, [[9, 20]])).toBe('«внешние ${"внутри"}»');
	});

	it('без protect внутренние кавычки тоже конвертируются', () => {
		const input = '"внешние ${"внутри"}"';
		expect(run(input)).not.toBe('«внешние ${"внутри"}»');
	});

	it('пустой/отсутствующий protect не меняет поведение', () => {
		expect(run('"x"', [])).toBe(run('"x"'));
		expect(run('"x"', [])).toBe('«x»');
	});

	it('смещения — в код-поинтах (эмодзи не рвётся)', () => {
		// 😀 = 1 код-поинт (2 UTF-16 единицы), затем ${x}.
		const input = '😀 ${x} - слово';
		// ${x} — код-поинты [2, 6).
		const out = run(input, [[2, 6]]);
		expect(out).toContain('😀');
		expect(out).toContain('${x}');
	});

	it('неверный диапазон — ошибка', () => {
		expect(() => run('abc', [[2, 1]])).toThrow(/Invalid protect range/);
		expect(() => run('abc', [[1, 3], [2, 4]])).toThrow(/Invalid protect range/);
		expect(() => run('abc', [[0, 99]])).toThrow(/Invalid protect range/);
	});
});
