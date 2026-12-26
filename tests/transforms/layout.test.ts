import { describe, it, expect } from 'vitest';
import { switchKeyboardLayout } from '../../src/transforms/layout';
import { applyPipeline } from '../../src/transforms';
import { run, settings } from '../_helpers';

/**
 * Рекомендация §2.1: опечатки раскладки клавиатуры.
 * Целые слова меняются только по словарю, вставки — только внутри слова.
 */
describe('transforms/layout', () => {
	it('целые слова из словаря', () => {
		expect(run(switchKeyboardLayout, 'ghbdtn').text).toBe('привет');
		expect(run(switchKeyboardLayout, 'rjytxyj').text).toBe('конечно');
		expect(run(switchKeyboardLayout, 'vj;yj').text).toBe('можно');
		expect(run(switchKeyboardLayout, 'k.lb').text).toBe('люди');
	});

	it('сохраняет регистр', () => {
		expect(run(switchKeyboardLayout, 'GHBDTN').text).toBe('ПРИВЕТ');
		expect(run(switchKeyboardLayout, 'Ghbdtn').text).toBe('Привет');
		expect(run(switchKeyboardLayout, 'Vj;yj').text).toBe('Можно');
	});

	it('отделяет хвостовую пунктуацию от слова', () => {
		expect(run(switchKeyboardLayout, 'ghbdtn, rjytxyj.').text).toBe('привет, конечно.');
	});

	it('английские слова не трогает', () => {
		expect(run(switchKeyboardLayout, 'hello world').text).toBe('hello world');
		expect(run(switchKeyboardLayout, 'hello world').count).toBe(0);
	});

	it('слишком короткие слова не трогает', () => {
		expect(run(switchKeyboardLayout, 'lf yt').text).toBe('lf yt');
	});

	it('одиночные латинские буквы внутри русских слов', () => {
		expect(run(switchKeyboardLayout, 'пpивет').text).toBe('привет');
		expect(run(switchKeyboardLayout, 'привeт').text).toBe('привет');
	});

	it('латиница рядом с русским словом не считается вставкой', () => {
		expect(run(switchKeyboardLayout, 'ITкомпания').text).toBe('ITкомпания');
	});

	it('идемпотентно', () => {
		const once = run(switchKeyboardLayout, 'Ghbdtn, vj;yj! Hello.').text;
		const twice = run(switchKeyboardLayout, once).text;
		expect(twice).toBe(once);
	});

	it('в пайплайне выключено по умолчанию и включается флагом', () => {
		const makeCtx = (enableKeyboardLayout: boolean) => ({
			settings: settings({ enableSoftHyphens: false, enableKeyboardLayout }),
			hypher: null as never,
			yoDictionary: new Map()
		});
		expect(applyPipeline('ghbdtn', makeCtx(false)).text).toBe('ghbdtn');
		expect(applyPipeline('ghbdtn', makeCtx(true)).text).toBe('привет');
	});
});
