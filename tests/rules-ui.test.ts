import { describe, it, expect, beforeAll, vi } from 'vitest';
import { setLocale } from '../src/i18n';
import { SETTINGS_SECTION_ORDER, settingItemsForSection, rulesForGroup } from '../src/rules/ui';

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

	it('подзаголовки подгрупп рендерятся через setHeading', () => {
		const items = settingItemsForSection('structure');
		const headings = items.filter((item) => typeof (item as { render?: unknown }).render === 'function');
		expect(headings.length).toBeGreaterThan(0);
		const setting = { setHeading: vi.fn() } as never;
		(headings[0] as unknown as { render: (s: never) => void }).render(setting);
		expect((setting as unknown as { setHeading: ReturnType<typeof vi.fn> }).setHeading).toHaveBeenCalled();
	});

	it('rulesForGroup возвращает правила секции', () => {
		expect(rulesForGroup('symbols').length).toBeGreaterThan(0);
		expect(rulesForGroup('typos').map((r) => r.id)).toContain('keyboardLayout');
	});
});
