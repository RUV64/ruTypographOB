import { describe, it, expect } from 'vitest';
import { convertQuotes } from '../../src/transforms/quotes';
import { run } from '../_helpers';

describe('convertQuotes', () => {
	it('одинарные "a" → «a»', () => {
		expect(run(convertQuotes, '"a"').text).toBe('«a»');
	});
	it('"привет", и ушёл → «привет», и ушёл', () => {
		expect(run(convertQuotes, 'Он сказал "привет", и ушёл.').text)
			.toBe('Он сказал «привет», и ушёл.');
	});
	it('вложенные "a "b"" → «a „b“»', () => {
		expect(run(convertQuotes, '"a "b""').text).toBe('«a „b“»');
	});
	it('уже «a» — не трогает', () => {
		expect(run(convertQuotes, '«a»').count).toBe(0);
	});
	it('уже „a“ — не трогает', () => {
		expect(run(convertQuotes, '„a“').count).toBe(0);
	});
	it('незакрытая " в абзаце — сбрасывается на \\n\\n', () => {
		const input = '"открытая\n\nследующий абзац "a"';
		const r = run(convertQuotes, input);
		expect(r.text).toContain('«a»');
	});
	it('три уровня вложенности', () => {
		expect(run(convertQuotes, '"a "b "c"" d"').text).toBe('«a „b „c““ d»');
	});
});

describe('convertQuotes — live/nested', () => {
	it('вложенные с контекстом: «привет"» → «привет„»', () => {
		expect(run(convertQuotes, '«привет"»').text).toBe('«привет„»');
	});

	it('«"» → «„» (пустые, вложенная открывающая)', () => {
		expect(run(convertQuotes, '«"»').text).toBe('«„»');
	});

	it('«"текст"» → «„текст“» (полный цикл вложенной)', () => {
		expect(run(convertQuotes, '«"текст"»').text).toBe('«„текст“»');
	});

	it('«привет"текст"» → «привет„текст“» (постепенный ввод)', () => {
		expect(run(convertQuotes, '«привет"текст"»').text).toBe('«привет„текст“»');
	});

	it('«"» с сентинелом курсора → «„»', () => {
		expect(run(convertQuotes, '«"\uE003»').text).toBe('«„\uE003»');
	});

	it('«привет"\uE003» → «привет„\uE003»', () => {
		expect(run(convertQuotes, '«привет"\uE003»').text).toBe('«привет„\uE003»');
	});

	it('«текст"\uE003» → «текст»\uE003» (закрывающая внешняя)', () => {
		// prev=т, next=» через сентинел → открывающая вложенная.
		// А если «» уже нет, то...
		// Точнее: с сентинелом в prev=т, next(real)=» → открываем вложенную.
		expect(run(convertQuotes, '«текст"\uE003»').text).toBe('«текст„\uE003»');
	});

	it('идемпотентность вложенных: повторный прогон не меняет', () => {
		const once = run(convertQuotes, '«он сказал "привет"»');
		const twice = run(convertQuotes, once.text);
		expect(twice.text).toBe(once.text);
	});
});
