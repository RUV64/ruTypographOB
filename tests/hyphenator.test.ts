import { describe, it, expect } from 'vitest';
import { createHypher } from '../src/hyphenator';

describe('createHypher', () => {
	it('создаёт рабочий Hypher', () => {
		const h = createHypher();
		expect(h).toBeDefined();
		expect(typeof h.hyphenate).toBe('function');
	});

	it('переносит известное слово', () => {
		const h = createHypher();
		const parts = h.hyphenate('программирование');
		expect(parts.length).toBeGreaterThan(1);
		expect(parts.join('')).toBe('программирование');
	});

	it('короткое слово — один слог', () => {
		const h = createHypher();
		expect(h.hyphenate('дом')).toEqual(['дом']);
	});
});
