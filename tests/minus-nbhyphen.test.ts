import { describe, it, expect } from 'vitest';
import { run } from './_helpers';
import { convertMinus } from '../src/transforms/minus';
import { convertNonBreakingHyphen } from '../src/transforms/nb-hyphen';
import { convertHyphenU2010 } from '../src/transforms/hyphen-u2010';
import { convertFigureDash } from '../src/transforms/figure-dash';

const NB = '\u2011'; // неразрывный дефис
const MINUS = '\u2212'; // типографский минус
const H2010 = '\u2010'; // «настоящий» дефис
const FIG = '\u2012'; // цифровое тире

describe('знак минус (U+2212)', () => {
	it('по умолчанию — отрицательные числа', () => {
		expect(run(convertMinus, '-5').text).toBe(`${MINUS}5`);
		expect(run(convertMinus, 'x = -5').text).toBe(`x = ${MINUS}5`);
		expect(run(convertMinus, '(-5)').text).toBe(`(${MINUS}5)`);
	});

	it('не трогает маркеры списка и дефисные слова', () => {
		expect(run(convertMinus, '- 5 яблок').text).toBe('- 5 яблок');
		expect(run(convertMinus, 'из-5').text).toBe('из-5');
	});

	it('режим вычитания', () => {
		expect(run(convertMinus, '10 - 3', { minusMode: 'subtraction' }).text).toBe(`10 ${MINUS} 3`);
	});

	it('режим «отрицательные» не трогает вычитание', () => {
		expect(run(convertMinus, '10 - 3', { minusMode: 'negative' }).text).toBe('10 - 3');
	});

	it('идемпотентна', () => {
		const once = run(convertMinus, 'x = -5 и 10 - 3', { minusMode: 'both' }).text;
		expect(run(convertMinus, once, { minusMode: 'both' }).text).toBe(once);
	});
});

describe('неразрывный дефис (U+2011)', () => {
	it('встроенные слова', () => {
		expect(run(convertNonBreakingHyphen, 'из-за').text).toBe(`из${NB}за`);
		expect(run(convertNonBreakingHyphen, 'кв.-м').text).toBe(`кв.${NB}м`);
	});

	it('приставки и суффиксы', () => {
		expect(run(convertNonBreakingHyphen, 'кое-кто').text).toBe(`кое${NB}кто`);
		expect(run(convertNonBreakingHyphen, 'кто-то').text).toBe(`кто${NB}то`);
	});

	it('пользовательский список', () => {
		expect(run(convertNonBreakingHyphen, 'А-1', { nbHyphenList: 'А-1' }).text).toBe(`А${NB}1`);
	});

	it('расширенный набор и шаблоны', () => {
		expect(run(convertNonBreakingHyphen, 'Ил-76').text).toBe(`Ил${NB}76`);
		expect(run(convertNonBreakingHyphen, 'COVID-19').text).toBe(`COVID${NB}19`);
		expect(run(convertNonBreakingHyphen, 'B-12').text).toBe(`B${NB}12`);
		expect(run(convertNonBreakingHyphen, '5-й').text).toBe(`5${NB}й`);
		expect(run(convertNonBreakingHyphen, '100-летие').text).toBe(`100${NB}летие`);
		expect(run(convertNonBreakingHyphen, 'web-сайт').text).toBe(`web${NB}сайт`);
		expect(run(convertNonBreakingHyphen, 'IT-специалист').text).toBe(`IT${NB}специалист`);
		expect(run(convertNonBreakingHyphen, 'по-русски').text).toBe(`по${NB}русски`);
		expect(run(convertNonBreakingHyphen, 'в-третьих').text).toBe(`в${NB}третьих`);
		expect(run(convertNonBreakingHyphen, 'точь-в-точь').text).toBe(`точь${NB}в${NB}точь`);
		expect(run(convertNonBreakingHyphen, 'Санкт-Петербург').text).toBe(`Санкт${NB}Петербург`);
	});

	it('обычный дефис не трогает', () => {
		expect(run(convertNonBreakingHyphen, 'научно-исследовательский').text).toBe('научно-исследовательский');
	});

	it('идемпотентна', () => {
		const once = run(convertNonBreakingHyphen, 'из-за кто-то').text;
		expect(run(convertNonBreakingHyphen, once).text).toBe(once);
	});

	it('суффиксы вне встроенного списка (ветка replace)', () => {
		expect(run(convertNonBreakingHyphen, 'друг-то').text).toBe(`друг${NB}то`);
		expect(run(convertNonBreakingHyphen, 'сделай-ка').text).toBe(`сделай${NB}ка`);
		expect(run(convertNonBreakingHyphen, 'так-таки').text).toBe(`так${NB}таки`);
	});

	it('латиница+слово вне встроенного списка (ветка replace)', () => {
		expect(run(convertNonBreakingHyphen, 'web-разработка').text).toBe(`web${NB}разработка`);
		expect(run(convertNonBreakingHyphen, 'IT-отдел').text).toBe(`IT${NB}отдел`);
	});

	it('пользовательский список: замена и пропуск комментариев', () => {
		expect(run(convertNonBreakingHyphen, 'Foo-Bar', { nbHyphenList: '# коммент\nFoo-Bar' }).text)
			.toBe(`Foo${NB}Bar`);
	});
});

describe('дефис U+2010', () => {
	it('заменяет дефис между буквами', () => {
		expect(run(convertHyphenU2010, 'по-русски').text).toBe(`по${H2010}русски`);
		expect(run(convertHyphenU2010, 'а-б-в').text).toBe(`а${H2010}б${H2010}в`);
	});

	it('не трогает цифры и края слов', () => {
		expect(run(convertHyphenU2010, '10-20').text).toBe('10-20');
		expect(run(convertHyphenU2010, '-слово').text).toBe('-слово');
	});
});

describe('цифровое тире U+2012', () => {
	it('заменяет дефис между цифрами', () => {
		expect(run(convertFigureDash, '123-45-67').text).toBe(`123${FIG}45${FIG}67`);
	});

	it('буквы и одиночные дефисы не трогает', () => {
		expect(run(convertFigureDash, 'a-b').text).toBe('a-b');
	});
});
