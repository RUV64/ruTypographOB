import { describe, it, expect, vi } from 'vitest';
import * as T from '../src/transforms';
import { run, settings, NBSP } from './_helpers';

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
	it('невалидная регулярка → onError, без изменений', () => {
		const onError = vi.fn();
		const r = T.applyCustomReplacements('a', {
			settings: settings({ enableCustomReplacements: true, customReplacements: '/(/g|b' }),
			hypher: null as any,
			yoDictionary: new Map(),
			onError
		} as any);
		expect(r.text).toBe('a');
		expect(onError).toHaveBeenCalled();
	});
});

describe('yo — защитные ветки', () => {
	it('пустые ключ/значение в словаре — пропускаются', () => {
		const r = run(T.applyYo, 'елка', {}, new Map([['', 'ёлка'], ['елка', '']]));
		expect(r.count).toBe(0);
	});
});
