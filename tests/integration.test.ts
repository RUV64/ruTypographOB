import { describe, it, expect } from 'vitest';
import { applyPipeline } from '../src/transforms';
import { protect } from '../src/protect';
import { toUnicode, fromUnicode } from '../src/format';
import { settings } from './_helpers';
import { fakeHypher, SHY, NBSP } from './_helpers';

const hypher = fakeHypher({
	'программирование': ['про', 'грам', 'ми', 'ро', 'ва', 'ние'],
	'документирование': ['до', 'ку', 'мен', 'ти', 'ро', 'ва', 'ние']
});

/**
 * Полный пайплайн: protect → toUnicode → applyPipeline → fromUnicode → restore.
 * Имитирует то, что делает typography.ts.
 */
// Хелпер: добавлен settingsOverrides
function applyFull(
	text: string,
	opts: {
		customReplacements?: string;
		useUnicode?: boolean;
		settingsOverrides?: Record<string, unknown>;
	} = {}
) {
	const { masked, restore } = protect(text, opts.customReplacements || '');
	const { text: transformed } = applyPipeline(toUnicode(masked), {
		settings: settings({
			customReplacements: opts.customReplacements || '',
			...(opts.settingsOverrides || {})
		}),
		hypher,
		yoDictionary: {}
	});
	return restore(fromUnicode(transformed, opts.useUnicode ?? true));
}

describe('Integration — типичные заметки', () => {
    it('простой русский текст', () => {
        const input = 'Он сказал "привет", и ушёл в дом.';
        const out = applyFull(input);
        expect(out).toBe(`Он сказал «привет», и${NBSP}ушёл в${NBSP}дом.`);
    });

    it('markdown-конструкции не тронуты', () => {
	    const input = [
		    '---',
		    'title: "Test"',
		    '---',
		    '',
		    '# Заголовок',
		    '',
		    'Текст с `код "x"` и [ссылкой](http://a.com/(b)).',
		    '',
		    '```js',
		    'const s = "не трогать";',
		    '```',
		    '',
		    '> [!note] Callout',
		    '> Содержимое "обрабатывается".',
		    '',
		    '| "Col" |',
		    '|-------|',
		    '| "a"   |'
	    ].join('\n');
	    const out = applyFull(input);
	    expect(out).toContain('title: "Test"');
	    expect(out).toContain('const s = "не трогать";');
	    expect(out).toContain('> [!note] Callout');
	    expect(out).toContain('Содержимое «обрабатывается»');
	    expect(out).toMatch(/\|\s*«a»\s*\|/);   // ← только этот assert, без toContain('| «a»   |')
    });

    it('KaTeX не тронут', () => {
        const input = 'Формула $x^2 + y^2 = z^2$ и блок $$\\int_0^1 x dx$$.';
        const out = applyFull(input);
        expect(out).toContain('$x^2 + y^2 = z^2$');
        expect(out).toContain('$$\\int_0^1 x dx$$');
    });
	it('MathJax \\(...\\) не тронут', () => {
		const input = 'Формула \\(x^2\\) inline.';
		expect(applyFull(input)).toBe(input);
	});

	it('$ x $ с пробелами не тронут', () => {
		const input = 'Формула $ x^2 $ inline.';
		expect(applyFull(input)).toBe(input);
	});

    it('$5 и $10 — не math, convertCurrency переставляет $', () => {
	    const out = applyFull('Цена $5 и $10.');
	    // convertCurrency переставил символ после числа через NBSP
	    expect(out).toMatch(/5\u00A0\$/);
	    expect(out).toMatch(/10\u00A0\$/);
	    // Внутри чисел не должно быть SHY или кавычек
	    expect(out).not.toMatch(/5\u00AD/);
	    expect(out).not.toContain('«');
    });
	it('Templater не тронут', () => {
		const input = 'Дата: <% tp.date.now() %>';
		expect(applyFull(input)).toBe(input);
	});

	it('HTML-теги не тронуты', () => {
		const input = '<span class="x">"текст"</span>';
		// "текст" — снаружи тега, но внутри span. HTML-тег защищён,
		// а текст между — обрабатывается (правильно).
		expect(applyFull(input)).toBe('<span class="x">«текст»</span>');
	});

	it('вложенные кавычки', () => {
		const input = '"он сказал "привет""';
		expect(applyFull(input)).toBe('«он сказал „привет“»');
	});

    it('полный пайплайн с переносами и NBSP', () => {
	    const input = 'В программирование и документирование — 5 кг, 2024 год.';
	    const out = applyFull(input);
	    expect(out).toContain(`В${NBSP}про`);   // начало слова после NBSP
	    expect(out).toContain(SHY);              // мягкие переносы внутри
	    expect(out).toContain(`5${NBSP}кг`);
	    expect(out).toContain(`2024${NBSP}год`);
    });

    it('customReplacements с !-защитой', () => {
	    const input = 'Все люди и все звери.';
	    const out = applyFull(input, {
		    customReplacements: '!все люди\nвсе -> всё',
		    settingsOverrides: { enableCustomReplacements: true }   // ← включаем тумблер
	    });
	    expect(out).toContain('Все люди');   // защищено
	    expect(out).toContain('всё звери');  // заменено
    });

	it('HTML-формат на выходе', () => {
		const out = applyFull('в доме', { useUnicode: false });
		expect(out).toBe('в&nbsp;доме');
	});

	it('идемпотентность: повторный прогон не меняет текст', () => {
		const input = 'Он сказал "привет", и ушёл в дом с 5 кг.';
		const once = applyFull(input);
		const twice = applyFull(once);
		expect(twice).toBe(once);
	});

	it('идемпотентность при смене формата', () => {
		const input = 'в доме';
		const uni = applyFull(input, { useUnicode: true });
		const html = applyFull(uni, { useUnicode: false });
		const uni2 = applyFull(html, { useUnicode: true });
		expect(uni2).toBe(uni);
	});
});
