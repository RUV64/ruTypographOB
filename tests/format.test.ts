import { describe, it, expect } from 'vitest';
import { toUnicode, fromUnicode } from '../src/format';
import { NBSP, SHY } from '../src/constants';

describe('toUnicode', () => {
	it('&nbsp; → \\u00A0', () => {
		expect(toUnicode('a&nbsp;b')).toBe(`a${NBSP}b`);
	});
	it('&shy; → \\u00AD', () => {
		expect(toUnicode('a&shy;b')).toBe(`a${SHY}b`);
	});
	it('регистронезависимо', () => {
		expect(toUnicode('&NBSP;&SHY;')).toBe(`${NBSP}${SHY}`);
	});
});

describe('fromUnicode', () => {
	it('useUnicodeEntities=true — без изменений', () => {
		expect(fromUnicode(`a${NBSP}b`, true)).toBe(`a${NBSP}b`);
	});
	it('useUnicodeEntities=false — в HTML', () => {
		expect(fromUnicode(`a${NBSP}b`, false)).toBe('a&nbsp;b');
		expect(fromUnicode(`a${SHY}b`, false)).toBe('a&shy;b');
	});
});

describe('roundtrip', () => {
	it('HTML → Unicode → HTML', () => {
		const html = 'a&nbsp;b&shy;c';
		const uni = toUnicode(html);
		expect(fromUnicode(uni, false)).toBe(html);
	});
});
