import { describe, it, expect } from 'vitest';
import { getEffectiveSettingsForMode, PIPELINE_TOGGLE_KEYS } from '../../src/core/settings';
import { DEFAULT_SETTINGS } from '../../src/defaults';

describe('core/settings.getEffectiveSettingsForMode', () => {
	it('full — возвращает копию без изменения флагов', () => {
		const src = { ...DEFAULT_SETTINGS, enableSoftHyphens: true, enableQuotes: false };
		const eff = getEffectiveSettingsForMode(src, 'full');
		expect(eff).not.toBe(src);
		expect(eff.enableSoftHyphens).toBe(true);
		expect(eff.enableQuotes).toBe(false);
	});

	it('typography-only — отключает только мягкие переносы', () => {
		const src = { ...DEFAULT_SETTINGS, enableSoftHyphens: true, enableQuotes: true };
		const eff = getEffectiveSettingsForMode(src, 'typography-only');
		expect(eff.enableSoftHyphens).toBe(false);
		expect(eff.enableQuotes).toBe(true);
		expect(src.enableSoftHyphens).toBe(true);
	});

	it('hyphens-only — оставляет только enableSoftHyphens', () => {
		const src = { ...DEFAULT_SETTINGS, enableSoftHyphens: false, enableQuotes: true, enableEllipsis: true };
		const eff = getEffectiveSettingsForMode(src, 'hyphens-only');
		expect(eff.enableSoftHyphens).toBe(true);
		for (const key of PIPELINE_TOGGLE_KEYS) {
			if (key === 'enableSoftHyphens') continue;
			expect(eff[key], key).toBe(false);
		}
		// не мутирует исходник
		expect(src.enableQuotes).toBe(true);
	});
});
