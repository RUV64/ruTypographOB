import { describe, it, expect } from 'vitest';
import { getPresetValues, PRESET_IDS } from '../src/rules/presets';

/**
 * Фаза 4 RFC 0001: пресеты выводятся из реестра правил.
 * Снапшот фиксирует точные значения — они не должны измениться.
 */
describe('rules presets (Фаза 4)', () => {
	it('значения пресетов', () => {
		const view = Object.fromEntries(PRESET_IDS.map((id) => [id, getPresetValues(id)]));
		expect(view).toMatchSnapshot();
	});

	it('пресеты не трогают live-режим, пользовательские замены и paste', () => {
		for (const id of PRESET_IDS) {
			const values = getPresetValues(id) as Record<string, unknown>;
			expect(values.enableLiveMode, id).toBeUndefined();
			expect(values.enableCustomReplacements, id).toBeUndefined();
			expect(values.enablePasteTypograph, id).toBeUndefined();
		}
	});

	it('hyphens-only включает только переносы', () => {
		const values = getPresetValues('hyphens-only') as Record<string, boolean>;
		expect(values.enableSoftHyphens).toBe(true);
		expect(Object.entries(values).filter(([k, v]) => v && k !== 'enableSoftHyphens')).toEqual([]);
	});
});
