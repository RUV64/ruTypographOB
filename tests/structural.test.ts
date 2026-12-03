import { describe, it, expect } from 'vitest';
import {
	structuralTrailingSpaces, structuralBlankLines,
	structuralFinalNewline, structuralHeadingPunctuation
} from '../src/transforms/structural';
import { processTypographText } from '../src/core/processor';
import type { TransformContext } from '../src/types';
import { settings, fakeHypher } from './_helpers';

/** Контекст для одиночного структурного трансформа (он не использует ctx). */
function ctx(overrides: Record<string, unknown> = {}): TransformContext {
	return {
		settings: settings(overrides),
		hypher: null as never,
		yoDictionary: new Map()
	};
}

describe('structural: хвостовые пробелы', () => {
	it('убирает пробелы и табы в конце строк', () => {
		expect(structuralTrailingSpaces('a  \nb\t\nc', ctx()).text).toBe('a\nb\nc');
	});

	it('не трогает строки внутри блока кода', () => {
		const text = 'до  \n```\nкод  \n```\nпосле  ';
		expect(structuralTrailingSpaces(text, ctx()).text).toBe('до\n```\nкод  \n```\nпосле');
	});
});

describe('structural: пустые строки', () => {
	it('схлопывает подряд идущие пустые строки', () => {
		expect(structuralBlankLines('a\n\n\n\nb', ctx()).text).toBe('a\n\nb');
	});

	it('сохраняет пустые строки внутри блока кода', () => {
		const text = 'a\n\n```\nx\n\n\ny\n```';
		expect(structuralBlankLines(text, ctx()).text).toBe(text);
	});
});

describe('structural: финальный перевод строки', () => {
	it('добавляет перевод строки, если его нет', () => {
		expect(structuralFinalNewline('текст', ctx()).text).toBe('текст\n');
	});

	it('оставляет ровно один', () => {
		expect(structuralFinalNewline('текст\n\n\n', ctx()).text).toBe('текст\n');
	});

	it('пустой файл не меняет', () => {
		expect(structuralFinalNewline('', ctx()).text).toBe('');
	});
});

describe('structural: пунктуация в заголовках', () => {
	it('убирает точку в конце заголовка', () => {
		expect(structuralHeadingPunctuation('# Заголовок.', ctx()).text).toBe('# Заголовок');
	});

	it('не трогает HTML-сущность на конце', () => {
		expect(structuralHeadingPunctuation('## A &amp;', ctx()).text).toBe('## A &amp;');
	});

	it('не трогает строки внутри блока кода', () => {
		const text = '```\n# not a heading.\n```';
		expect(structuralHeadingPunctuation(text, ctx()).text).toBe(text);
	});
});

describe('structural: интеграция с процессором', () => {
	const input = '# Заголовок.\n\n\n\nТекст  ';

	it('при выключенном общем свитче структурные правила не выполняются', () => {
		const out = processTypographText(input, {
			settings: settings({ enableStructuralRules: false }),
			hypher: fakeHypher({}),
			yoDictionary: new Map()
		}, { mode: 'full' });
		expect(out.text).toBe(input);
	});

	it('при включённом свитче применяются и попадают в статистику', () => {
		const out = processTypographText(input, {
			settings: settings({ enableStructuralRules: true }),
			hypher: fakeHypher({}),
			yoDictionary: new Map()
		}, { mode: 'full' });
		expect(out.text).toBe('# Заголовок\n\nТекст\n');
		expect(out.stats.some((s) => s.name === 'Пунктуация в заголовке')).toBe(true);
	});

	it('в режиме «только переносы» структурные правила не выполняются', () => {
		const out = processTypographText(input, {
			settings: settings({ enableStructuralRules: true }),
			hypher: fakeHypher({}),
			yoDictionary: new Map()
		}, { mode: 'hyphens-only' });
		expect(out.text).toBe(input);
	});
});
