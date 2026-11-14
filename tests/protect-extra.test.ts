import { describe, it, expect } from 'vitest';
import { protect } from '../src/protect';

describe('protect — защитные ветки', () => {
	it('вложенные плейсхолдеры раскрываются (put clean)', () => {
		// HTML-комментарий внутри fenced code.
		const text = '```\n<!-- c -->\n```';
		const { masked, restore } = protect(text);
		expect(restore(masked)).toBe(text);
	});

	it('protectMathJax = false — не трогает \\( \\)', () => {
		const { masked } = protect('\\(x^2\\)', '', false);
		expect(masked).toBe('\\(x^2\\)');
	});

	it('restore с несуществующим индексом возвращает match', () => {
		// Случай: в тексте уже есть последовательность \uE000999\uE001.
		const fake = '\uE000999\uE001';
		const { masked, restore } = protect(fake);
		// masked содержит эту последовательность как обычный текст
		// (не наш токен) — но restore её "восстановит" как есть.
		expect(restore(masked)).toBe(fake);
	});
});
