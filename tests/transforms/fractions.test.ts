import { describe, it, expect } from 'vitest';
import { convertFractions } from '../../src/transforms/fractions';
import { run } from '../_helpers';

describe('convertFractions', () => {
	it.each([
		['1/2', '½'],
		['1/3', '⅓'],
		['2/3', '⅔'],
		['1/4', '¼'],
		['3/4', '¾'],
		['1/5', '⅕'],
		['2/5', '⅖'],
		['3/5', '⅗'],
		['4/5', '⅘'],
		['1/6', '⅙'],
		['5/6', '⅚'],
		['1/7', '⅐'],
		['1/8', '⅛'],
		['3/8', '⅜'],
		['7/8', '⅞'],
		['1/9', '⅑'],
		['1/10', '⅒']
	])('%s → %s', (from, to) => {
		expect(run(convertFractions, `взять ${from} ложки`).text)
			.toBe(`взять ${to} ложки`);
	});

	it('1/10 не превращается в 1/1 + 0', () => {
		expect(run(convertFractions, '1/10').text).toBe('⅒');
	});

	it('не трогает даты 01/02/2024', () => {
		expect(run(convertFractions, '01/02/2024').count).toBe(0);
	});

	it('не трогает 1/2/2024 (часть даты)', () => {
		expect(run(convertFractions, '1/2/2024').count).toBe(0);
	});

	it('не трогает 21/2 (часть числа)', () => {
		expect(run(convertFractions, '21/2').count).toBe(0);
	});

	it('не трогает 1/23 (часть числа)', () => {
		expect(run(convertFractions, '1/23').count).toBe(0);
	});

	it('не трогает 11/10 (часть числа)', () => {
		expect(run(convertFractions, '11/10').count).toBe(0);
	});

	it('не трогает 1/2 в URL', () => {
		expect(run(convertFractions, 'site.com/1/2/page').count).toBe(0);
	});

	it('две дроби в тексте — обе конвертируются', () => {
		expect(run(convertFractions, '1/2 и 3/4').text).toBe('½ и ¾');
	});

	it('count — число замен', () => {
		expect(run(convertFractions, '1/2, 1/3, 1/4').count).toBe(3);
	});

	it('пустой текст — без изменений', () => {
		expect(run(convertFractions, '').count).toBe(0);
	});
});
