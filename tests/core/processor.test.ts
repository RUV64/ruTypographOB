import { describe, it, expect } from 'vitest';
import { processTypographText } from '../../src/core/processor';
import { DEFAULT_SETTINGS } from '../../src/defaults';
import { createHypher } from '../../src/hyphenator';
import type { RushyfenSettings } from '../../src/types';

const hypher = createHypher();
const NBSP = '\u00A0';

function ctx(overrides: Partial<RushyfenSettings> = {}, yo: Record<string, string> = {}) {
	return {
		settings: { ...DEFAULT_SETTINGS, showPreview: false, ...overrides },
		hypher,
		yoDictionary: yo
	};
}

describe('core/processor.processTypographText', () => {
	it('применяет типографику и возвращает stats', () => {
		const r = processTypographText('Он сказал "привет" ...', ctx({ enableSoftHyphens: false }));
		expect(r.text).toContain('«привет»');
		expect(r.text).toContain('…');
		expect(r.stats.some(s => s.count > 0)).toBe(true);
	});

	it('mode=typography-only не вставляет мягкие переносы', () => {
		const r = processTypographText('программирование', ctx(), { mode: 'typography-only' });
		expect(r.text).not.toContain('\u00AD');
	});

	it('mode=hyphens-only вставляет только переносы', () => {
		const r = processTypographText('программирование "тест"', ctx(), { mode: 'hyphens-only' });
		expect(r.text).toContain('\u00AD');
		expect(r.text).toContain('"тест"'); // кавычки не менялись
	});

	it('skipHyphens отключает переносы без изменения режима', () => {
		const r = processTypographText('программирование', ctx(), { skipHyphens: true });
		expect(r.text).not.toContain('\u00AD');
	});

	it('защищает код, frontmatter и ссылки', () => {
		const input = [
			'---',
			'title: "Test"',
			'---',
			'',
			'Текст "да" и `код "нет"`.',
			'',
			'```',
			'"raw"',
			'```'
		].join('\n');
		const r = processTypographText(input, ctx());
		expect(r.text).toContain('title: "Test"');
		expect(r.text).toContain('Текст «да»');
		expect(r.text).toContain('`код "нет"`');
		expect(r.text).toContain('"raw"');
	});

	it('уважает customReplacements (!защита)', () => {
		const r = processTypographText(
			'Он сказал "привет"',
			ctx({ enableCustomReplacements: true, customReplacements: '!"привет"' })
		);
		expect(r.text).toContain('"привет"');
		expect(r.text).not.toContain('«привет»');
	});

	it('возвращает исходный смысл для пустого текста', () => {
		const r = processTypographText('', ctx());
		expect(r.text).toBe('');
		expect(r.stats).toEqual([]);
	});
});
