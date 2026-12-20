import { describe, it, expect } from 'vitest';
import { findChangedSpan } from '../src/live/hints';

/**
 * Неразрушающие подсказки (§5): диапазон различий строки.
 * CM6-расширение подсвечивает именно этот диапазон, не меняя текст.
 */
describe('findChangedSpan', () => {
	it('равные строки — null', () => {
		expect(findChangedSpan('привет', 'привет')).toBeNull();
	});

	it('пустая строка — null', () => {
		expect(findChangedSpan('', '«текст»')).toBeNull();
	});

	it('замена одного символа', () => {
		expect(findChangedSpan('a-b', 'a–b')).toEqual({ from: 1, to: 2 });
	});

	it('кавычки в начале и конце', () => {
		// "текст" → «текст»: меняются первый и последний символы.
		expect(findChangedSpan('"текст"', '«текст»')).toEqual({ from: 0, to: 7 });
	});

	it('вставка в середину (пробел → NBSP)', () => {
		expect(findChangedSpan('5 кг', '5\u00A0кг')).toEqual({ from: 1, to: 2 });
	});

	it('многоточие: три точки → один символ', () => {
		expect(findChangedSpan('Ну...', 'Ну…')).toEqual({ from: 2, to: 5 });
	});

	it('диапазон всегда непустой и внутри исходной строки', () => {
		const span = findChangedSpan('abc', 'abcdef')!;
		expect(span.from).toBeLessThan(span.to);
		expect(span.to).toBeLessThanOrEqual(3);
	});
});
