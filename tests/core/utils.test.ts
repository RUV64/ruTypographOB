import { describe, it, expect } from 'vitest';
import { escapeRegex, patternWithFlexibleSpaces } from '../../src/utils/regex';

describe('utils/regex', () => {
	it('escapeRegex экранирует спецсимволы', () => {
		const s = 'a.b*c?^$+()[]{}|\\';
		const re = new RegExp(escapeRegex(s));
		expect(re.test(s)).toBe(true);
		expect(re.test('axbc')).toBe(false);
	});

	it('patternWithFlexibleSpaces заменяет пробелы на \\s+', () => {
		expect(patternWithFlexibleSpaces('a\\ b')).toContain('\\s+');
		expect(patternWithFlexibleSpaces('ab')).toBe('ab');
		const re = new RegExp(`^${patternWithFlexibleSpaces(escapeRegex('все люди'))}$`, 'i');
		expect(re.test('все   люди')).toBe(true);
	});
});
