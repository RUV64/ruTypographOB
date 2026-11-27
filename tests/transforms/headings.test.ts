import { describe, it, expect } from 'vitest';
import { isHeadingLine, headingLineFlags } from '../../src/utils/headings';
import { stripHeadingSoftHyphens } from '../../src/transforms/headings';
import { run, SHY } from '../_helpers';

describe('isHeadingLine', () => {
	it('распознаёт h1..h6 и контейнеры', () => {
		const headings = [
			'#', '# Заголовок', '## Заголовок', '###### Заголовок',
			'   ### Заголовок', '# Заголовок #', '# Заголовок\r',
			'> # Цитата', '> ## Вложенный', '- ## Пункт', '* ### Пункт',
			'1. # Пункт', '2) ## Пункт', '> - # Вложенный'
		];
		for (const line of headings) {
			expect(isHeadingLine(line), line).toBe(true);
		}
	});

	it('не распознаёт теги, код, линии и не-заголовки', () => {
		const plain = [
			'#тег', '####### Семь решёток', '    # Код',
			'---', '===', '#5 комментарий', 'Текст # не заголовок',
			'prog# ram', ''
		];
		for (const line of plain) {
			expect(isHeadingLine(line), line).toBe(false);
		}
	});
});

describe('headingLineFlags: Setext', () => {
	const flags = (text: string) => headingLineFlags(text);

	it('подчёркивания = и - помечают заголовок вместе с текстом', () => {
		expect(flags('Заголовок\n===\nТекст\n---\n\nАбзац')).toEqual([
			true, true, true, true, false, false
		]);
	});

	it('многострочный setext-заголовок помечает все строки текста', () => {
		expect(flags('Первая\nВторая\n===\nТекст')).toEqual([true, true, true, false]);
	});

	it('горизонтальная линия после пустой строки — не заголовок', () => {
		expect(flags('Текст\n\n---\n\nЕщё')).toEqual([false, false, false, false, false]);
	});

	it('frontmatter не помечается как заголовок', () => {
		expect(flags('---\ntitle: "Test"\n---\nТекст')).toEqual([
			false, false, false, false
		]);
	});

	it('незакрытый frontmatter не ломает разбор', () => {
		expect(flags('---\ntitle: "Test"\nТекст\nЕщё')).toEqual([
			false, false, false, false
		]);
	});

	it('ATX-заголовок, код и таблица не становятся текстом setext', () => {
		expect(flags('# Заголовок\n---')).toEqual([true, false]);
		expect(flags('```\n---')).toEqual([false, false]);
		expect(flags('| ячейка |\n---')).toEqual([false, false]);
	});

	it('подчёркивание после frontmatter не захватывает закрывающую ---', () => {
		expect(flags('---\ntitle: "Test"\n---\nТекст\n---')).toEqual([
			false, false, false, true, true
		]);
	});

	it('контейнеры: цитата и список', () => {
		expect(flags('> Заголовок\n> ===\n- Пункт\n- ---')).toEqual([
			true, true, true, true
		]);
	});
});

describe('stripHeadingSoftHyphens', () => {
	const strip = (text: string, on = true) =>
		run(stripHeadingSoftHyphens, text, { enableNoHyphensInHeadings: on });

	it('удаляет SHY из заголовка и считает каждый символ', () => {
		const r = strip(`# про${SHY}гр${SHY}амма`);
		expect(r.text).toBe('# программа');
		expect(r.count).toBe(2);
	});

	it('не трогает переносы в обычном тексте', () => {
		const r = strip(`Обычный ${SHY}текст`);
		expect(r.text).toBe(`Обычный ${SHY}текст`);
		expect(r.count).toBe(0);
	});

	it('работает построчно: перенос из абзаца не исчезает', () => {
		const r = strip(`# Заг${SHY}оловок\nАб${SHY}зац`);
		expect(r.text).toBe(`# Заголовок\nАб${SHY}зац`);
		expect(r.count).toBe(1);
	});

	it('не трогает тег и строку с четырьмя пробелами', () => {
		const r = strip(`#те${SHY}г\n    # ко${SHY}д`);
		expect(r.text).toBe(`#те${SHY}г\n    # ко${SHY}д`);
		expect(r.count).toBe(0);
	});

	it('удаляет SHY из setext-заголовка h1 и h2', () => {
		expect(strip(`Заг${SHY}оловок\n===`).text).toBe('Заголовок\n===');
		expect(strip(`Заг${SHY}оловок\n---`).text).toBe('Заголовок\n---');
	});

	it('удаляет SHY из всех строк многострочного setext-заголовка', () => {
		const r = strip(`Пер${SHY}вая\nВто${SHY}рая\n===\nАб${SHY}зац`);
		expect(r.text).toBe(`Первая\nВторая\n===\nАб${SHY}зац`);
		expect(r.count).toBe(2);
	});

	it('не трогает текст перед горизонтальной линией', () => {
		const r = strip(`Тек${SHY}ст\n\n---`);
		expect(r.text).toBe(`Тек${SHY}ст\n\n---`);
		expect(r.count).toBe(0);
	});

	it('сохраняет CRLF', () => {
		const r = strip(`# Заг${SHY}оловок\r\nТекст`);
		expect(r.text).toBe('# Заголовок\r\nТекст');
	});

	it('при выключенной опции ничего не меняет', () => {
		const r = strip(`# Заг${SHY}оловок`, false);
		expect(r.text).toBe(`# Заг${SHY}оловок`);
		expect(r.count).toBe(0);
	});

	it('идемпотентно', () => {
		const once = strip(`## Про${SHY}грам${SHY}мирование`);
		const twice = strip(once.text);
		expect(twice.text).toBe(once.text);
		expect(twice.count).toBe(0);
	});
});
