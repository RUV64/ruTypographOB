import { describe, it, expect, beforeAll } from 'vitest';
import { setLocale } from '../src/i18n';
import { DEFAULT_SETTINGS } from '../src/defaults';
import { ruleItemsForGroup, RULE_GROUP_ORDER } from '../src/rules/ui';

/**
 * Фаза 2 RFC 0001: настройки генерируются из реестра.
 * Снапшот фиксирует названия и ключи контролов и их порядок,
 * чтобы перенос из литеральных списков не менял UI незаметно.
 */
describe('rules ui (Фаза 2)', () => {
	beforeAll(() => setLocale('ru'));

	it('структура групп из реестра', () => {
		const view = Object.fromEntries(
			RULE_GROUP_ORDER.map((group) => [
				group,
				ruleItemsForGroup(group, DEFAULT_SETTINGS).map((item) => {
					const control = 'control' in item ? item.control : undefined;
					return `${item.name} :: ${control ? String(control.key) : '—'}`;
				})
			])
		);
		expect(view).toMatchSnapshot();
	});

	it('у каждого контрола есть ключ настройки', () => {
		for (const group of RULE_GROUP_ORDER) {
			for (const item of ruleItemsForGroup(group, DEFAULT_SETTINGS)) {
				const control = 'control' in item ? item.control : undefined;
				expect(control && typeof control.key === 'string', `${group}: ${item.name}`).toBe(true);
			}
		}
	});
});
