import { describe, it, expect, vi } from 'vitest';
import * as T from '../src/transforms';
import { run, NBSP } from './_helpers';

describe('symbols — остаточное', () => {
	it('normalizeNbsp: NBSP → пробел', () => {
		expect(run(T.normalizeNbsp, `a${NBSP}b`).text).toBe('a b');
		expect(run(T.normalizeNbsp, `a${NBSP}b`).count).toBe(1);
	});
	it('normalizeNbsp: пустой текст — count 0', () => {
		expect(run(T.normalizeNbsp, '').count).toBe(0);
	});
});

describe('custom — catch при невалидной регулярке', () => {
	it('невалидная регулярка — Notice + console.error', () => {
		const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const r = run(T.applyCustomReplacements, 'a', {
			enableCustomReplacements: true,
			customReplacements: '/(/g|b'
		});
		expect(r.text).toBe('a');
		expect(spy).toHaveBeenCalled();
		spy.mockRestore();
	});
});

describe('yo — защитные ветки', () => {
	it('пустые ключ/значение в словаре — пропускаются', () => {
		const r = run(T.applyYo, 'елка', {}, new Map([['', 'ёлка'], ['елка', '']]));
		expect(r.count).toBe(0);
	});
});
