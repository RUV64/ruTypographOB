import { describe, it, expect } from 'vitest';
import { visualizeInvisibles } from '../src/visible';

/**
 * RFC 0001: невидимые символы показываются видимыми знаками (как в превью).
 */
describe('visualizeInvisibles', () => {
	it('заменяет NBSP на ␣', () => {
		expect(visualizeInvisibles('5\u00A0млн')).toBe('5␣млн');
	});

	it('заменяет SHY на ¬', () => {
		expect(visualizeInvisibles('ти\u00ADпо')).toBe('ти¬по');
	});

	it('обычный текст не меняет', () => {
		expect(visualizeInvisibles('обычный текст')).toBe('обычный текст');
	});
});
