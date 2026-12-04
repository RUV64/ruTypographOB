import { describe, it, expect } from 'vitest';
import { findInvisibleRanges } from '../src/live/invisible';

/**
 * §5 (релиз 3.0): поиск невидимых символов для CM6-подсветки.
 */
describe('findInvisibleRanges', () => {
	it('находит NBSP и SHY', () => {
		expect(findInvisibleRanges('a\u00A0b\u00ADc')).toEqual([
			{ from: 1, to: 2, kind: 'nbsp' },
			{ from: 3, to: 4, kind: 'shy' }
		]);
	});

	it('учитывает смещение фрагмента', () => {
		expect(findInvisibleRanges('\u00A0', 10)).toEqual([{ from: 10, to: 11, kind: 'nbsp' }]);
	});

	it('обычный текст — пусто', () => {
		expect(findInvisibleRanges('обычный текст')).toEqual([]);
	});
});
