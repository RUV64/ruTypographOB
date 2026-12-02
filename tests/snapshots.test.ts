import { describe, it, expect } from 'vitest';
import { applyPipeline } from '../src/transforms';
import { protect } from '../src/protect';
import { toUnicode, fromUnicode } from '../src/format';
import { settings } from './_helpers';
import { fakeHypher } from './_helpers';

const hypher = fakeHypher({
	'программирование': ['про', 'грам', 'ми', 'ро', 'ва', 'ние']
});

function applyFull(text: string) {
	const { masked, restore } = protect(text, '');
	const { text: t } = applyPipeline(toUnicode(masked), {
		settings: settings(),
		hypher,
		yoDictionary: new Map()
	});
	return restore(fromUnicode(t, true));
}

describe('Snapshots — эталонные заметки', () => {
	it('полная заметка', () => {
		const input = [
			'---',
			'title: "Test"',
			'tags: [тег]',
			'---',
			'',
			'# Заголовок с "кавычками"',
			'',
			'Текст с "цитатой" и 5 кг, 2024 год, 3.14, 100 руб.',
			'',
			'```js',
			'const s = "не трогать";',
			'```',
			'',
			'> [!note] Callout',
			'> "Содержимое"',
			'',
			'| Col1 | Col2 |',
			'|------|------|',
			'| "a"  | b    |',
			'',
			'Формула $x^2 + y^2 = z^2$.',
			'',
			'Ссылка [текст](http://a.com) и [[wiki]].'
		].join('\n');
		expect(applyFull(input)).toMatchSnapshot();
	});

	it('KaTeX inline/block/mathjax', () => {
		const input = '$x^2$ и $$y^2$$ и \\(z^2\\) и \\[w^2\\].';
		expect(applyFull(input)).toMatchSnapshot();
	});

	it('вложенные кавычки', () => {
		expect(applyFull('"a "b "c"" d"')).toMatchSnapshot();
	});

	it('адреса и ссылки', () => {
		expect(applyFull('Либихнехта 14, кв. 5, стр. 10, № 5')).toMatchSnapshot();
	});

	it('числа и валюта', () => {
		expect(applyFull('2345123 руб., 50 USD, 3.14, 2023-10-25, 25-ый')).toMatchSnapshot();
	});
});
