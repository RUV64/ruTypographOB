import { describe, it, expect } from 'vitest';
import { run } from './_helpers';
import { formatNumbers } from '../src/transforms/numbers';
import { extendDashes, convertDialogueDashes } from '../src/transforms/dashes';
import { convertQuotes } from '../src/transforms/quotes';

/**
 * §2 (релиз 3.0): опции правил — разделитель разрядов и стиль тире.
 */
describe('опции: разделитель разрядов', () => {
	it('по умолчанию — неразрывный пробел', () => {
		expect(run(formatNumbers, '1000000').text).toBe('1\u00A0000\u00A0000');
	});

	it('узкий неразрывный пробел', () => {
		expect(run(formatNumbers, '1000000', { numberSeparator: 'narrow' }).text).toBe('1\u202F000\u202F000');
	});

	it('обычный пробел', () => {
		expect(run(formatNumbers, '1000000', { numberSeparator: 'space' }).text).toBe('1 000 000');
	});
});

describe('опции: десятичный знак', () => {
	it('по умолчанию — запятая', () => {
		expect(run(formatNumbers, '3.14').text).toBe('3,14');
	});

	it('точка', () => {
		expect(run(formatNumbers, '3,14', { decimalMark: 'point' }).text).toBe('3.14');
	});
});

describe('опции: стиль тире', () => {
	it('по умолчанию — длинное тире', () => {
		expect(run(extendDashes, '1999-2000').text).toBe('1999—2000');
		expect(run(convertDialogueDashes, '- Привет').text).toBe('—\u00A0Привет');
	});

	it('среднее тире', () => {
		expect(run(extendDashes, '1999-2000', { dashStyle: 'en' }).text).toBe('1999–2000');
		expect(run(convertDialogueDashes, '- Привет', { dashStyle: 'en' }).text).toBe('–\u00A0Привет');
	});
});

describe('опции: стиль кавычек', () => {
	it('по умолчанию — ёлочки', () => {
		expect(run(convertQuotes, '"привет"').text).toBe('«привет»');
	});

	it('немецкие кавычки', () => {
		expect(run(convertQuotes, '"привет"', { quoteStyle: 'german' }).text).toBe('„привет“');
	});

	it('английские кавычки', () => {
		expect(run(convertQuotes, '"привет"', { quoteStyle: 'english' }).text).toBe('“привет”');
	});
});
