import { describe, it, expect } from 'vitest';
import { protect } from '../src/protect';

/** Прогоняет protect + restore, проверяет, что protected не меняется. */
function unchangedAfterProtect(text: string, protectMathJax = true) {
	const { masked, restore } = protect(text, '', protectMathJax);
	// Симулируем «типографику»: внутри masked-текста мог бы быть изменён
	// любой символ, но защищённые — нет. Проверяем: restore(masked) === text
	expect(restore(masked)).toBe(text);
	return masked;
}

describe('protect — восстановление', () => {
	it.each([
		['frontmatter LF', '---\ntitle: t\n---'],
		['frontmatter CRLF', '---\r\ntitle: t\r\n---'],
		['fenced code ```', '```js\nconst x = 1;\n```'],
		['fenced code ~~~', '~~~python\nx = 1\n~~~'],
		['MyST colon fence :::', ':::'],
		['MyST colon fence ::::{warning}', '::::{warning}'],
		['MyST directive option :alt:', ':alt: Схема'],
		['inline code `x`', '`code`'],
		['inline code ``x``', '``code with ` inside``'],
		['HTML comment', '<!-- comment "quoted" -->'],
		['callout', '> [!note]'],
		['table separator', '|---|---|'],
		['Templater', '<% tp.date.now() %>'],
		['%%comment%%', '%%hidden%%'],
		['autolink', '<https://example.com>'],
		['inline HTML', '<span class="x">'],
		['inline HTML с > в атрибуте', '<div data-x="a > b">'],
		['wiki-link', '[[Page]]'],
		['embed', '![[image.png]]'],
		['md link', '[text](url)'],
		['md link со скобками в URL', '[text](url_(x))'],
		['reference link', '[text][ref]'],
		['reference def', '[ref]: https://x'],
		['$$...$$', '$$\nE = mc^2\n$$'],
		['\\(...\\)', '\\(x^2 + y^2\\)'],
		['\\[...\\]', '\\[x^2\\]'],
		['$...$', '$x^2$'],
		['$ x $ (с пробелами)', '$ x^2 $'],
		['#тег', '#тег'],
		['#тег/подтег', '#тег/подтег'],
		['^block-id', '^abc-123']
	])('%s — восстановлен дословно', (_, fragment) => {
		unchangedAfterProtect(fragment);
	});
});

describe('protect — точность матчинга', () => {
	it('$$x$$ не путается с $$x$', () => {
		const masked = unchangedAfterProtect('$$x$$');
		expect(masked).toContain('\uE000');
	});

	it('$5 и $10 — цены, не math, не защищены', () => {
		const masked = unchangedAfterProtect('Цена $5 и $10.');
		expect(masked).toContain('$5');
		expect(masked).toContain('$10');
	});

	it('a < b — не HTML', () => {
		const masked = unchangedAfterProtect('a < b');
		expect(masked).toBe('a < b');
	});

	it('a$x$ — не math (a перед $)', () => {
		const masked = unchangedAfterProtect('a$x$');
		expect(masked).toContain('$x$');
	});

	it('\\(...\\) с protectMathJax=false — не защищено', () => {
		const { masked } = protect('\\(x^2\\)', '', false);
		expect(masked).toBe('\\(x^2\\)');
	});

    it('protectMathJax = true, но текста с \\( нет — без изменений', () => {
        const { masked } = protect('просто текст', '', true);
        expect(masked).toBe('просто текст');
    });

	it('ячейки таблицы НЕ защищены (обрабатываются)', () => {
		const masked = unchangedAfterProtect('| "a" | "b" |');
		expect(masked).toContain('"a"');
	});

	it('текст callout НЕ защищён (обрабатывается)', () => {
		const masked = unchangedAfterProtect('> [!note] "callout"');
		expect(masked).toContain('"callout"');
	});

	it('обычный текст — не защищён', () => {
		const masked = unchangedAfterProtect('просто "текст"');
		expect(masked).toBe('просто "текст"');
	});

    it('PUA в исходнике санитизируется, restore возвращает оригинал', () => {
	    const text = 'Обычный \uE000999\uE001 текст';
	    const { masked, restore } = protect(text, '');
	    // protect сдвигает пользовательские PUA, чтобы не путать их
	    // со своими плейсхолдерами → в masked \uE010/\uE011.
	    expect(masked).toBe('Обычный \uE010999\uE011 текст');
	    // restore возвращает оригинал: сначала раскрывает наши плейсхолдеры,
	    // потом возвращает \uE010 → \uE000, \uE011 → \uE001.
	    expect(restore(masked)).toBe(text);
    });

    it('PUA с несуществующим idx остаётся в restored', () => {
	    // Тот же текст, но проверяем, что restore не «съест» данные.
	    const text = 'Обычный \uE000999\uE001 текст';
	    const { masked, restore } = protect(text, '');
	    expect(restore(masked)).toBe(text);
	    // Восстановленный текст содержит оригинальные \uE000/\uE001,
	    // а не наши \uE010/\uE011.
	    expect(restore(masked)).toContain('\uE000999\uE001');
	    expect(restore(masked)).not.toContain('\uE010');
	    expect(restore(masked)).not.toContain('\uE011');
    });
});

describe('protect — MyST colon fence и опции', () => {
	it('маркер ::: защищён (не схлопывается)', () => {
		const masked = unchangedAfterProtect(':::');
		expect(masked).not.toContain(':::');
		expect(masked).toContain('\uE000');
	});

	it('открывающий :::{note} — защищён только маркер, содержимое обрабатывается', () => {
		const masked = unchangedAfterProtect(':::{note} "текст"');
		expect(masked).not.toContain(':::');
		expect(masked).toContain('"текст"');
	});

	it('опция :alt: защищена, значение — нет', () => {
		const masked = unchangedAfterProtect(':alt: "Схема"');
		expect(masked).not.toContain(':alt:');
		expect(masked).toContain('"Схема"');
	});

	it(':: (два двоеточия) — не маркер, не защищено', () => {
		expect(unchangedAfterProtect('a:: b')).toBe('a:: b');
	});

	it('::: внутри fenced code — часть кода, не отдельный маркер', () => {
		const masked = unchangedAfterProtect('```\n:::\n```');
		expect(masked).not.toContain(':::');
	});
});

describe('protect — A10 «!»-фразы', () => {
	it('!все люди защищает фразу', () => {
		const { masked } = protect('Все люди и все звери.', '!все люди');
		expect(masked).not.toContain('Все люди');
		expect(masked).toContain('\uE000');
	});

	it('!фраза -> замена принудительно заменяет', () => {
		const text = 'было слово.';
		const { masked, restore } = protect(text, '!слово -> замена');
		const restored = restore(masked);
		expect(restored).toContain('замена');
		expect(restored).not.toContain('слово');
	});
    it('!фраза без -> сохраняет оригинал (регистр)', () => {
        const text = 'Все люди и все звери.';
        const { masked, restore } = protect(text, '!все люди');
        const restored = restore(masked);
        expect(restored).toContain('Все люди'); // не 'все люди'
    });

    it('A10: !фраза без -> сохраняет оригинал', () => {
	    const text = 'Все люди и все звери.';
	    const { masked, restore } = protect(text, '!все люди');
	    const restored = restore(masked);
	    expect(restored).toBe(text);  // «Все люди» с заглавной сохранилось
    });

    it('A10: !фраза с -> принудительно заменяет', () => {
	    const { masked, restore } = protect('было слово.', '!слово -> замена');
	    expect(restore(masked)).toBe('было замена.');
    });

});

describe('protect — вложенность', () => {
	it('```code с "кавычками" и $x$``` — всё защищено', () => {
		const text = '```\nconst s = "x";\nconst y = $a$;\n```';
		unchangedAfterProtect(text);
	});

	it('HTML внутри code — не разделяется', () => {
		unchangedAfterProtect('```\n<span>"x"</span>\n```');
	});
});

describe('protect — производительность (sanity)', () => {
	it('10 КБ текста обрабатывается < 100 мс', () => {
		const big = ('Обычный текст с "кавычками" и [ссылкой](url). '.repeat(200));
		const start = Date.now();
		protect(big, '');
		expect(Date.now() - start).toBeLessThan(100);
	});
});
