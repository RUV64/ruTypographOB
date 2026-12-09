import { describe, it, expect } from 'vitest';
import {
	RULE_IDS,
	SUPPORTED_LOCALES,
	resolveLocale,
	processTypographText,
	DEFAULT_SETTINGS
} from '../src/core';
import { fakeHypher } from './_helpers';

/**
 * Публичный контракт ядра (взято по мотивам polytypo):
 *   • `rule_id` — стабильные публичные идентификаторы правил;
 *   • локаль — явная, без тихого фолбэка.
 */
describe('публичный контракт ядра', () => {
	it('rule_id стабильны (снапшот)', () => {
		expect(RULE_IDS).toMatchSnapshot();
	});

	it('rule_id уникальны и непусты', () => {
		expect(new Set(RULE_IDS).size).toBe(RULE_IDS.length);
		expect(RULE_IDS.every((id) => id.length > 0)).toBe(true);
	});

	it('поддерживается русская локаль', () => {
		expect(SUPPORTED_LOCALES).toContain('ru');
		expect(resolveLocale('ru')).toBe('ru');
	});

	it('неизвестная локаль — ошибка (без тихого фолбэка)', () => {
		expect(() => resolveLocale('en-US')).toThrow(/Unsupported typography locale/);
	});

	it('processTypographText отклоняет неизвестную локаль', () => {
		const ctx = { settings: DEFAULT_SETTINGS, hypher: fakeHypher({}), yoDictionary: new Map() };
		expect(() => processTypographText('текст', ctx, { locale: 'de-DE' })).toThrow(/Unsupported/);
		expect(() => processTypographText('текст', ctx, { locale: 'ru' })).not.toThrow();
	});
});
