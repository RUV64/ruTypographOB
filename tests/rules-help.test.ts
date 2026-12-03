import { describe, it, expect } from 'vitest';
import { RULES, STRUCTURAL_RULES } from '../src/rules/registry';
import { RULE_HELP_RU, RULE_HELP_EN, getRuleHelp, getHelpEntry } from '../src/rules/help';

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

	it('getHelpEntry: справка есть по каждому правилу (ru/en)', () => {
		for (const rule of [...RULES, ...STRUCTURAL_RULES]) {
			expect(getHelpEntry(rule.id, 'ru')?.summary, `${rule.id}: ru`).toBeTruthy();
			expect(getHelpEntry(rule.id, 'en')?.summary, `${rule.id}: en`).toBeTruthy();
		}
	});

	it('getHelpEntry: справка по настройкам и развёрнутая справка замен', () => {
		expect(getHelpEntry('setting.language', 'ru')?.summary).toBeTruthy();
		expect(getHelpEntry('setting.live.enable', 'en')?.summary).toBeTruthy();

		const rules = getHelpEntry('setting.advanced.rules', 'ru');
		expect(rules?.blocks?.length ?? 0).toBeGreaterThan(0);
		expect(rules?.links?.[0]?.url).toContain('developer.mozilla.org');

		expect(getHelpEntry('setting.advanced.protected', 'ru')?.blocks?.length).toBeGreaterThan(0);
		expect(getHelpEntry('setting.advanced.yoWords', 'ru')?.summary).toBeTruthy();
	});

	it('getHelpEntry: неизвестный id → undefined', () => {
		expect(getHelpEntry('no.such.id', 'ru')).toBeUndefined();
	});
});
