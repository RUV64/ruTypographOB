import { describe, it, expect, vi } from 'vitest';
import { applyCustomReplacements } from '../../src/transforms/custom';
import { settings } from '../_helpers';

describe('applyCustomReplacements', () => {
	/** Прогон с устаревшим (v1) форматом и сбором ошибок. */
	const runLegacy = (text: string, rules: string, onError = vi.fn()) =>
		applyCustomReplacements(text, {
			settings: settings({ customReplacements: rules }),
			hypher: null as any,
			yoDictionary: new Map(),
			onError
		});

	/** Прогон с новым форматом (customRulesText). */
	const runNew = (text: string, rules: string, onError = vi.fn()) =>
		applyCustomReplacements(text, {
			settings: settings({ customRulesText: rules }),
			hypher: null as any,
			yoDictionary: new Map(),
			onError
		});

	describe('новый формат', () => {
		it('литеральная замена: текст -> замена', () => {
			expect(runNew('слово1', 'слово1 -> слово2').text).toBe('слово2');
		});

		it('регулярка: ~regex/flags -> замена', () => {
			expect(runNew('т.е.', '~т\\.е\\./gi -> то есть').text).toBe('то есть');
		});

		it('комментарии # игнорируются', () => {
			expect(runNew('a', '# комментарий\n a -> b').text).toBe('b');
		});

		it('точный счётчик замен', () => {
			expect(runNew('aaa', 'a -> b').count).toBe(3);
			expect(runNew('abc', 'x -> y').count).toBe(0);
		});

		it('экранирование спецсимволов в литеральной замене', () => {
			expect(runNew('a.b', 'a.b -> x').text).toBe('x');
		});

		it('регулярка без флагов — флаг g по умолчанию', () => {
			expect(runNew('aaa', '~a -> b').text).toBe('bbb');
		});

		it('пустые оба формата — безопасный фолбэк', () => {
			expect(runNew('a', '').text).toBe('a');
		});

		it('некорректная регулярка → onError, без изменений', () => {
			const onError = vi.fn();
			const r = runNew('a', '~(/g -> b', onError);
			expect(r.text).toBe('a');
			expect(onError).toHaveBeenCalled();
		});
	});

	describe('устаревший формат (v1)', () => {
		it('plain: слово1|слово2', () => {
			expect(runLegacy('слово1', 'слово1|слово2').text).toBe('слово2');
		});
		it('regex с \\b — не работает для кириллицы (ограничение JS)', () => {
			expect(runLegacy('т.е.', '/\\bт\\.е\\.\\b/gi|то есть').text).toBe('т.е.');
		});
		it('regex без \\b — работает для кириллицы', () => {
			expect(runLegacy('т.е.', '/т\\.е\\./gi|то есть').text).toBe('то есть');
		});
		it('regex с lookaround — работает для кириллицы', () => {
			expect(runLegacy('т.е.', '/(?<![а-яё])т\\.е\\.(?![а-яё])/gi|то есть').text).toBe('то есть');
		});
		it('некорректная регулярка → onError', () => {
			const onError = vi.fn();
			const r = runLegacy('a', '/(/g|b', onError);
			expect(r.text).toBe('a');
			expect(onError).toHaveBeenCalled();
		});
		it('левая часть с /, но не регулярка → строка пропускается', () => {
			expect(runLegacy('a', '/не регулярка|b').text).toBe('a');
		});
	});

	it('новый формат имеет приоритет над устаревшим', () => {
		const r = applyCustomReplacements('a', {
			settings: settings({ customReplacements: 'a|старое', customRulesText: 'a -> новое' }),
			hypher: null as any,
			yoDictionary: new Map()
		});
		expect(r.text).toBe('новое');
	});
});
