import { describe, it, expect } from 'vitest';
import { PIPELINE } from '../src/transforms';
import { PIPELINE_TOGGLE_KEYS } from '../src/core/settings';
import { DEFAULT_SETTINGS } from '../src/defaults';

/**
 * Фаза 0 RFC 0001: «заморозка» текущего поведения перед рефакторингом реестра.
 *
 * Эти снапшоты гарантируют, что перенос PIPELINE в реестр правил
 * не меняет состав, порядок и значения по умолчанию.
 * Если снапшот приходится обновлять — это осознанное изменение поведения.
 */
describe('freeze: PIPELINE', () => {
	it('состав и порядок записей', () => {
		const view = PIPELINE.map((entry) => {
			if (entry.alwaysOn) return `${entry.name} [alwaysOn]`;
			if (entry.enabledKey) return `${entry.name} (${entry.enabledKey})`;
			return entry.name;
		});
		expect(view).toMatchSnapshot();
	});

	it('число правил', () => {
		expect(PIPELINE.length).toBeGreaterThan(30);
	});

	it('ключи-переключатели пайплайна', () => {
		expect([...PIPELINE_TOGGLE_KEYS].sort()).toMatchSnapshot();
	});
});

describe('freeze: DEFAULT_SETTINGS', () => {
	it('полный набор ключей', () => {
		expect(Object.keys(DEFAULT_SETTINGS).sort()).toMatchSnapshot();
	});

	it('значения enable-флагов', () => {
		const flags = Object.fromEntries(
			Object.entries(DEFAULT_SETTINGS)
				.filter(([key]) => key.startsWith('enable'))
				.sort(([a], [b]) => a.localeCompare(b))
		);
		expect(flags).toMatchSnapshot();
	});
});
