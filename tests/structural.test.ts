import { describe, it, expect } from 'vitest';
import {
	structuralTrailingSpaces, structuralBlankLines,
	structuralFinalNewline, structuralHeadingPunctuation,
	structuralBulletMarkers, structuralEmptyListMarkers,
	structuralFootnotePunctuation, structuralLinkSpacing,
	structuralUnorderedStyle, structuralBlockquoteStyle,
	structuralHyphenatedLineBreaks,
	structuralListMarkerSpace, structuralConsecutiveListMarkers, structuralListBlankLines,
	structuralSpaceAroundChars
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

describe('structural: маркеры списка и пустые маркеры', () => {
	it('заменяет типографский маркер на дефис', () => {
		expect(structuralBulletMarkers('• пункт\n  ‣ вложенный', ctx()).text).toBe('- пункт\n  - вложенный');
	});

	it('не трогает блок кода', () => {
		const text = '```\n• код\n```';
		expect(structuralBulletMarkers(text, ctx()).text).toBe(text);
	});

	it('удаляет пустые маркеры списка', () => {
		expect(structuralEmptyListMarkers('- один\n-\n* два\n1.', ctx()).text).toBe('- один\n* два');
	});
});

describe('structural: сноски и ссылки', () => {
	it('переносит сноску за знак препинания', () => {
		expect(structuralFootnotePunctuation('Lorem[^1]. Ipsum[^2],', ctx()).text).toBe('Lorem.[^1] Ipsum,[^2]');
	});

	it('убирает пробелы в ссылках', () => {
		expect(structuralLinkSpacing('[ текст ]( url ) и [[ сс ]].', ctx()).text).toBe('[текст](url) и [[сс]].');
	});
});

describe('structural: стиль списков, переносы, цитаты', () => {
	it('приводит маркеры списка к дефису', () => {
		expect(structuralUnorderedStyle('* один\n+ два', ctx()).text).toBe('- один\n- два');
	});

	it('не трогает курсив без пробела', () => {
		expect(structuralUnorderedStyle('*курсив*', ctx()).text).toBe('*курсив*');
	});

	it('добавляет пробел после «>»', () => {
		expect(structuralBlockquoteStyle('>текст\n> уже', ctx()).text).toBe('> текст\n> уже');
	});

	it('склеивает перенос с дефисом', () => {
		expect(structuralHyphenatedLineBreaks('слово-\nпродолжение', ctx()).text).toBe('словопродолжение');
	});

	it('не склеивает, если дальше не буква, и не трогает код', () => {
		expect(structuralHyphenatedLineBreaks('5-\n6', ctx()).text).toBe('5-\n6');
		const code = '```\nслово-\nпродолжение\n```';
		expect(structuralHyphenatedLineBreaks(code, ctx()).text).toBe(code);
	});
});

describe('structural: интеграция с процессором', () => {
	const input = '# Заголовок.\n\n\n\nТекст  ';
	const on = {
		enableStructHeadingPunctuation: true,
		enableStructTrailingSpaces: true,
		enableStructBlankLines: true,
		enableStructFinalNewline: true
	};

	it('по умолчанию структурные правила выключены', () => {
		const out = processTypographText(input, {
			settings: settings({}),
			hypher: fakeHypher({}),
			yoDictionary: new Map()
		}, { mode: 'full' });
		expect(out.text).toBe(input);
	});

	it('включаются своими тумблерами и попадают в статистику', () => {
		const out = processTypographText(input, {
			settings: settings(on),
			hypher: fakeHypher({}),
			yoDictionary: new Map()
		}, { mode: 'full' });
		expect(out.text).toBe('# Заголовок\n\nТекст\n');
		expect(out.stats.some((s) => s.name === 'Пунктуация в заголовке')).toBe(true);
	});

	it('в режиме «только переносы» структурные правила не выполняются', () => {
		const out = processTypographText(input, {
			settings: settings(on),
			hypher: fakeHypher({}),
			yoDictionary: new Map()
		}, { mode: 'hyphens-only' });
		expect(out.text).toBe(input);
	});
});

describe('structural: пробел после маркера списка', () => {
	it('-пункт → - пункт, 1.пункт → 1. пункт', () => {
		expect(structuralListMarkerSpace('-пункт', ctx()).text).toBe('- пункт');
		expect(structuralListMarkerSpace('1.пункт', ctx()).text).toBe('1. пункт');
		expect(structuralListMarkerSpace('*пункт', ctx()).text).toBe('* пункт');
	});

	it('не трогает -5, --, уже корректные списки и код', () => {
		expect(structuralListMarkerSpace('-5', ctx()).text).toBe('-5');
		expect(structuralListMarkerSpace('--', ctx()).text).toBe('--');
		expect(structuralListMarkerSpace('- пункт', ctx()).text).toBe('- пункт');
		expect(structuralListMarkerSpace('```\n-код\n```', ctx()).text).toBe('```\n-код\n```');
	});
});

describe('structural: повторяющиеся маркеры списка', () => {
	it('- - пункт → - пункт', () => {
		expect(structuralConsecutiveListMarkers('- - пункт', ctx()).text).toBe('- пункт');
	});

	it('* * * пункт → * пункт', () => {
		expect(structuralConsecutiveListMarkers('* * * пункт', ctx()).text).toBe('* пункт');
	});

	it('разные маркеры не склеиваются', () => {
		expect(structuralConsecutiveListMarkers('- * пункт', ctx()).text).toBe('- * пункт');
	});

	it('не трогает код-блок', () => {
		expect(structuralConsecutiveListMarkers('```\n- - x\n```', ctx()).text).toBe('```\n- - x\n```');
	});
});

describe('structural: пустые строки в списке', () => {
	it('убирает пустую строку между элементами', () => {
		expect(structuralListBlankLines('- a\n\n- b', ctx()).text).toBe('- a\n- b');
	});

	it('сохраняет пустую строку перед списком и после него', () => {
		expect(structuralListBlankLines('текст\n\n- a', ctx()).text).toBe('текст\n\n- a');
		expect(structuralListBlankLines('- a\n\nтекст', ctx()).text).toBe('- a\n\nтекст');
	});

	it('работает и для чек-листа', () => {
		expect(structuralListBlankLines('- [ ] a\n\n- [x] b', ctx()).text).toBe('- [ ] a\n- [x] b');
	});
});

describe('structural: пробелы вокруг символов', () => {
	it('убирает пробелы вокруг символов набора', () => {
		expect(structuralSpaceAroundChars('а / б', ctx({ spaceAroundChars: '/' })).text).toBe('а/б');
	});

	it('несколько символов и цепочки', () => {
		expect(structuralSpaceAroundChars('а / б / в', ctx({ spaceAroundChars: '/' })).text).toBe('а/б/в');
		expect(structuralSpaceAroundChars('а | б', ctx({ spaceAroundChars: '/|' })).text).toBe('а|б');
	});

	it('пустой набор — без изменений', () => {
		expect(structuralSpaceAroundChars('а / б', ctx({ spaceAroundChars: '' })).text).toBe('а / б');
	});

	it('не трогает код и отступ в начале строки', () => {
		expect(structuralSpaceAroundChars('```\nа / б\n```', ctx({ spaceAroundChars: '/' })).text).toBe('```\nа / б\n```');
		expect(structuralSpaceAroundChars('    / путь', ctx({ spaceAroundChars: '/' })).text).toBe('    / путь');
	});
});
