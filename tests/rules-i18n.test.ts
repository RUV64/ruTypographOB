import { describe, it, expect } from 'vitest';
import ruBundle from '../locales/ru.json';
import enBundle from '../locales/en.json';
import beBundle from '../locales/be.json';
import ukBundle from '../locales/uk.json';
import deBundle from '../locales/de.json';
import zhCNBundle from '../locales/zh-CN.json';
import frBundle from '../locales/fr.json';
import { RULES, STRUCTURAL_RULES } from '../src/rules/registry';

/**
 * Фаза 3 RFC 0001: у каждого правила есть ключи локализации.
 * name/desc обязательны во всех 7 локалях; help — в ru/en (Фаза 2b).
 */
const ALL = { ru: ruBundle, en: enBundle, be: beBundle, uk: ukBundle, de: deBundle, 'zh-CN': zhCNBundle, fr: frBundle };

describe('rules i18n', () => {
	it('titleKey/descriptionKey есть во всех локалях', () => {
		for (const rule of RULES) {
			const keys = [rule.titleKey, rule.descriptionKey].filter(Boolean) as string[];
			if (keys.length === 0) continue;
			for (const [locale, bundle] of Object.entries(ALL)) {
				for (const key of keys) {
					expect((bundle as Record<string, string>)[key], `${rule.id}: ${locale}: ${key}`).toBeTruthy();
				}
			}
		}
	});

	it('структурные правила тоже имеют ключи во всех локалях', () => {
		for (const rule of STRUCTURAL_RULES) {
			const keys = [rule.titleKey, rule.descriptionKey].filter(Boolean) as string[];
			expect(keys.length, `${rule.id}: ключи заданы`).toBe(2);
			for (const [locale, bundle] of Object.entries(ALL)) {
				for (const key of keys) {
					expect((bundle as Record<string, string>)[key], `${rule.id}: ${locale}: ${key}`).toBeTruthy();
				}
			}
		}
	});

	it('подгруппы структурных правил имеют ключи во всех локалях', () => {
		const subgroups = [...new Set(STRUCTURAL_RULES.map((r) => r.subgroup).filter(Boolean))] as string[];
		for (const [locale, bundle] of Object.entries(ALL)) {
			for (const key of subgroups) {
				expect((bundle as Record<string, string>)[key], `${locale}: ${key}`).toBeTruthy();
			}
		}
	});

	it('helpKey (если задан) есть в ru и en', () => {
		for (const rule of RULES) {
			if (!rule.helpKey) continue;
			expect((ruBundle as Record<string, string>)[rule.helpKey], `${rule.id}: ru help`).toBeTruthy();
			expect((enBundle as Record<string, string>)[rule.helpKey], `${rule.id}: en help`).toBeTruthy();
		}
	});
});
