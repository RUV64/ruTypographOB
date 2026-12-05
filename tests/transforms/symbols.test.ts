import { describe, it, expect } from 'vitest';
import {
	convertEllipsis, fixPunctuation, convertArrows, convertMathSymbols,
	convertCopyright, convertApostrophe, convertSymbolsMisc, removeBOM,
	convertRomanNumerals, removeWordRepeats, forceSpacesAfterPunct, normalizeNbsp
} from '../../src/transforms/symbols';
import { convertFractions } from '../../src/transforms/fractions';
import { run } from '../../tests/_helpers';

describe('transforms/symbols', () => {
	it('многоточие и пунктуация', () => {
		expect(run(convertEllipsis, 'a...b').text).toBe('a…b');
		expect(run(fixPunctuation, 'a!!! b?? c!? d?…').text).toBe('a! b? c?! d?..');
	});

	it('стрелки и мат. символы', () => {
		expect(run(convertArrows, 'a -> b => c <-> d <=> e').text).toBe('a → b ⇒ c ↔ d ⇔ e');
		expect(run(convertMathSymbols, 'a != b, c <= d, e >= f, +-g').text).toBe('a ≠ b, c ≤ d, e ≥ f, ±g');
	});

	it('копирайт, апостроф, двойной №, BOM', () => {
		expect(run(convertCopyright, '(c) (tm) (r)').text).toBe('© ™ ®');
		expect(run(convertApostrophe, "О'Коннор d'Artagnan").text).toBe('О’Коннор d’Artagnan');
		expect(run(convertSymbolsMisc, '№ № 5').text).toBe('№ 5');
		expect(run(removeBOM, '\uFEFFtext').text).toBe('text');
	});

	it('римские цифры, повторы, пробелы после знаков, NBSP-нормализация', () => {
		expect(run(convertRomanNumerals, 'ХХI век, но Ха-ха').text).toContain('XXI');
		expect(run(convertRomanNumerals, 'ХХI век, но Ха-ха').text).toContain('Ха-ха');
		expect(run(removeWordRepeats, 'и и тест тест').text).toBe('и тест');
		expect(run(forceSpacesAfterPunct, 'а,б!в?г').text).toBe('а, б! в? г');
		expect(run(forceSpacesAfterPunct, 'Подожди…друг').text).toBe('Подожди… друг');
		expect(run(normalizeNbsp, 'a\u00A0b').text).toBe('a b');
	});

	it('дроби (полный набор)', () => {
		const r = run(convertFractions, '1/2 1/4 3/4 1/10');
		expect(r.text).toBe('½ ¼ ¾ ⅒');
		expect(r.count).toBe(4);
	});
});
