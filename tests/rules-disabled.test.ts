import { describe, it, expect } from 'vitest';
import { applyPipeline, PIPELINE } from '../src/transforms';
import { RULES } from '../src/rules/registry';
import { settings } from './_helpers';

/**
 * Фаза 3b-2 RFC 0001: интерактивное превью — можно пропускать правила.
 */
describe('applyPipeline: disabledRuleIds', () => {
	const ctx = (disabledRuleIds?: ReadonlySet<string>) => ({
		settings: settings({ enableSoftHyphens: false }),
		hypher: null as any,
		yoDictionary: new Map(),
		disabledRuleIds
	} as any);

	it('отключённое правило пропускается', () => {
		const { text, stats } = applyPipeline('Текст...', ctx(new Set(['ellipsis'])));
		expect(text).toBe('Текст...');
		expect(stats.some((s) => s.name === 'Многоточие')).toBe(false);
	});

	it('без отключений правило работает', () => {
		expect(applyPipeline('Текст...', ctx()).text).toBe('Текст…');
	});

	it('у каждой записи PIPELINE есть id из реестра', () => {
		const ids = new Set(RULES.map((r) => r.id));
		for (const entry of PIPELINE) expect(ids.has(entry.id), entry.name).toBe(true);
	});
});
