import { describe, it, expect } from 'vitest';
import { protect } from '../../src/protect';
import { toUnicode, fromUnicode } from '../../src/format';
import { computeProtectedLines } from '../../src/live-protect';

const NBSP = '\u00A0';
const SHY = '\u00AD';

describe('protect', () => {
	it('roundtrip с пользовательскими PUA и плейсхолдерами', () => {
		const input = 'Текст "a" \uE000999\uE001 и `code "x"`';
		const { masked, restore } = protect(input, '');
		// protect маскирует регионы, но не меняет типографику — кавычки как были
		expect(masked).toContain('"a"');
		expect(masked).toContain('\uE010999\uE011');
		expect(restore(masked)).toBe(input);
	});

	it('защищает markdown/html/math/obsidian конструкции', () => {
		const input = [
			'---', 'title: "x"', '---',
			'`inline "q"`',
			'```', '"raw"', '```',
			'[[link]] ![[embed]] [t](u) #tag ^id',
			'$x$ $$y$$ \\(z\\)',
			'<!-- "c" --> <span class="a">',
			'> [!note]',
			'|---|---|'
		].join('\n');
		const { masked, restore } = protect(input, '', true);
		expect(restore(masked)).toBe(input);
		// защищённые регионы не должны содержать исходные маркеры как "активный" текст целиком? проще проверить roundtrip
	});

	it('!защита и !фраза -> замена из customReplacements', () => {
		const { masked, restore } = protect('Все люди и все люди', '!Все люди -> Все');
		expect(restore(masked)).toBe('Все и Все');
	});
});

describe('format', () => {
	it('toUnicode/fromUnicode нормализуют и восстанавливают формат', () => {
		const src = 'a&nbsp;b&shy;c A&NBSP;B';
		expect(toUnicode(src)).toBe(`a${NBSP}b${SHY}c A${NBSP}B`);
		const uni = `a${NBSP}b${SHY}c`;
		expect(fromUnicode(uni, true)).toBe(uni);
		expect(fromUnicode(uni, false)).toBe('a&nbsp;b&shy;c');
	});
});

describe('live-protect', () => {
	it('помечает frontmatter, fenced code и block math', () => {
		const lines = [
			'---', 'title: x', '---',
			'text',
			'```js', 'const a = 1;', '```',
			'$$', 'x^2', '$$',
			'end'
		];
		const p = computeProtectedLines(lines);
		expect(p.has(0)).toBe(true);
		expect(p.has(2)).toBe(true);
		expect(p.has(3)).toBe(false);
		expect([...p].filter(i => i >= 4 && i <= 6)).toEqual([4,5,6]);
		expect([...p].filter(i => i >= 7 && i <= 9)).toEqual([7,8,9]);
	});

	it('fast-path эквивалентен: однострочный $$...$$ не помечается как многострочный', () => {
		const lines = ['$$x$$', 'text'];
		const p = computeProtectedLines(lines);
		expect(p.has(0)).toBe(false);
	});
});
