import { describe, it, expect } from 'vitest';
import { RULES } from '../src/rules/registry';
import { RULE_HELP_RU, RULE_HELP_EN, getRuleHelp } from '../src/rules/help';

/**
 * Фаза 2b RFC 0001: подробная справка по каждому правилу (ru/en).
 */
describe('rules help', () => {
	it('справка есть для каждого правила в ru и en', () => {
		for (const rule of RULES) {
			expect(RULE_HELP_RU[rule.id], `${rule.id}: ru`).toBeTruthy();
			expect(RULE_HELP_EN[rule.id], `${rule.id}: en`).toBeTruthy();
		}
	});

	it('в справке есть пример или пояснение (не пустая строка)', () => {
		for (const rule of RULES) {
			expect((RULE_HELP_RU[rule.id] ?? '').trim().length, `${rule.id}: ru`).toBeGreaterThan(10);
			expect((RULE_HELP_EN[rule.id] ?? '').trim().length, `${rule.id}: en`).toBeGreaterThan(10);
		}
	});

	it('fallback: неизвестная локаль → английская справка', () => {
		expect(getRuleHelp('ellipsis', 'de')).toBe(RULE_HELP_EN.ellipsis);
		expect(getRuleHelp('ellipsis', 'ru')).toBe(RULE_HELP_RU.ellipsis);
	});
});
