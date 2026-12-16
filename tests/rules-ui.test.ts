import { describe, it, expect, beforeAll } from 'vitest';
import { setLocale } from '../src/i18n';
import { SETTINGS_SECTION_ORDER, settingItemsForSection } from '../src/rules/ui';

/**
 * Секции настроек строятся из реестра (инлайновые + структурные правила).
 * Снапшот фиксирует названия/ключи и порядок — перенос правителей между
 * секциями должен быть осознанным.
 */
describe('rules ui', () => {
	beforeAll(() => setLocale('ru'));

	it('структура секций из реестра', () => {
		const view = Object.fromEntries(
			SETTINGS_SECTION_ORDER.map((section) => [
				section,
				settingItemsForSection(section).map((item) => {
					const control = 'control' in item ? item.control : undefined;
					return `${item.name} :: ${control ? String(control.key) : '—'}`;
				})
			])
		);
		expect(view).toMatchSnapshot();
	});
});
