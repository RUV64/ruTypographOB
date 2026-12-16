import { describe, it, expect } from 'vitest';
import {
	processTypographText, RULES, STRUCTURAL_RULES, PIPELINE, DEFAULT_SETTINGS, getEffectiveSettingsForMode
} from '../src/core';
import { fakeHypher } from './_helpers';

/**
 * §6 (релиз 3.0): публичный headless-API ядра (src/core/index.ts).
 */
describe('headless API (@rutypograph/core задел)', () => {
	const ctx = {
		settings: { ...DEFAULT_SETTINGS, enableSoftHyphens: false },
		hypher: fakeHypher({}),
		yoDictionary: new Map<string, string>()
	};

	it('обрабатывает текст через публичный вход', () => {
		const result = processTypographText('Текст... и "цитата"', ctx, { mode: 'full' });
		expect(result.text).toContain('…');
		expect(result.text).toContain('«цитата»');
	});

	it('экспортирует реестр и пайплайн', () => {
		expect(PIPELINE.length).toBe(RULES.length);
		expect(STRUCTURAL_RULES.length).toBeGreaterThan(0);
	});

	it('экспортирует режимы обработки', () => {
		const effective = getEffectiveSettingsForMode(DEFAULT_SETTINGS, 'hyphens-only');
		expect(effective.enableSoftHyphens).toBe(true);
	});
});
