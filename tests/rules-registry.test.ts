import { describe, it, expect } from 'vitest';
import { RULES } from '../src/rules/registry';
import { PIPELINE } from '../src/transforms';
import { PIPELINE_TOGGLE_KEYS } from '../src/core/settings';
import { DEFAULT_SETTINGS } from '../src/defaults';
import type { TransformToggleKey } from '../src/types';

/**
 * Фаза 1 RFC 0001: реестр правил — единый источник истины.
 * Проверяем согласованность реестра, PIPELINE и настроек.
 */
describe('rules registry', () => {
	it('id уникальны', () => {
		const ids = RULES.map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('PIPELINE выводится из реестра 1:1', () => {
		expect(PIPELINE.length).toBe(RULES.length);
		expect(PIPELINE.map((e) => e.name)).toEqual(RULES.map((r) => r.name));
		expect(PIPELINE.map((e) => e.enabledKey ?? null)).toEqual(RULES.map((r) => r.enabledKey ?? null));
		expect(PIPELINE.map((e) => Boolean(e.alwaysOn))).toEqual(RULES.map((r) => Boolean(r.alwaysOn)));
	});

	it('alwaysOn и enabledKey взаимоисключающие', () => {
		for (const rule of RULES) {
			if (rule.alwaysOn) {
				expect(rule.enabledKey, `${rule.id}: alwaysOn не должен иметь enabledKey`).toBeUndefined();
			} else {
				expect(rule.enabledKey, `${rule.id}: не alwaysOn — нужен enabledKey`).toBeDefined();
			}
		}
	});

	it('ключи-переключатели совпадают с PIPELINE_TOGGLE_KEYS', () => {
		const fromRules = RULES
			.map((r) => r.enabledKey)
			.filter((k): k is TransformToggleKey => Boolean(k))
			.sort();
		expect(fromRules).toEqual([...PIPELINE_TOGGLE_KEYS].sort());
	});

	it('defaultEnabled совпадает с DEFAULT_SETTINGS', () => {
		for (const rule of RULES) {
			const key = rule.toggleKey ?? rule.enabledKey;
			if (!key) continue;
			expect(DEFAULT_SETTINGS[key], `${rule.id} (${key})`).toBe(rule.defaultEnabled);
		}
	});

	it('у правил с флагом есть ключи локализации для UI', () => {
		for (const rule of RULES) {
			const hasUi = Boolean(rule.enabledKey || rule.toggleKey);
			if (!hasUi) continue;
			expect(rule.titleKey, `${rule.id}: titleKey`).toBeTruthy();
			expect(rule.descriptionKey, `${rule.id}: descriptionKey`).toBeTruthy();
		}
	});

	it('group и risk заданы корректно', () => {
		const groups = new Set([
			'service', 'hyphens', 'spacesAndJoins', 'symbols', 'typos', 'numbers', 'quotesAndDashes', 'yo', 'advanced'
		]);
		const risks = new Set(['safe', 'moderate', 'aggressive']);
		for (const rule of RULES) {
			expect(groups.has(rule.group), `${rule.id}: group=${rule.group}`).toBe(true);
			expect(risks.has(rule.risk), `${rule.id}: risk=${rule.risk}`).toBe(true);
			expect(typeof rule.transform, `${rule.id}: transform`).toBe('function');
		}
	});
});
