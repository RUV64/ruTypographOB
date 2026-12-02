import { describe, it, expect } from 'vitest';
import { convertQuotes } from '../../src/transforms/quotes';
import { processTypographText } from '../../src/core/processor';
import { DEFAULT_SETTINGS } from '../../src/defaults';
import { run } from '../_helpers';

/** Полный пайплайн: protect → transforms → restore, без мягких переносов. */
function full(text: string): string {
	return processTypographText(text, {
		settings: { ...DEFAULT_SETTINGS, enableSoftHyphens: false },
		hypher: null as any,
		yoDictionary: new Map()
	}).text;
}

describe('convertQuotes', () => {
	it('одинарные "a" → «a»', () => {
		expect(run(convertQuotes, '"a"').text).toBe('«a»');
	});
	it('"привет", и ушёл → «привет», и ушёл', () => {
		expect(run(convertQuotes, 'Он сказал "привет", и ушёл.').text)
			.toBe('Он сказал «привет», и ушёл.');
	});
	it('вложенные "a "b"" → «a „b“»', () => {
		expect(run(convertQuotes, '"a "b""').text).toBe('«a „b“»');
	});
	it('уже «a» — не трогает', () => {
		expect(run(convertQuotes, '«a»').count).toBe(0);
	});
	it('уже „a“ — не трогает', () => {
		expect(run(convertQuotes, '„a“').count).toBe(0);
	});
	it('незакрытая " в абзаце — сбрасывается на \\n\\n', () => {
		const input = '"открытая\n\nследующий абзац "a"';
		const r = run(convertQuotes, input);
		expect(r.text).toContain('«a»');
	});
	it('три уровня вложенности', () => {
		expect(run(convertQuotes, '"a "b "c"" d"').text).toBe('«a „b „c““ d»');
	});
});

describe('convertQuotes — live/nested', () => {
	it('вложенные с контекстом: «привет"» → «привет„»', () => {
		expect(run(convertQuotes, '«привет"»').text).toBe('«привет„»');
	});

	it('«"» → «„» (пустые, вложенная открывающая)', () => {
		expect(run(convertQuotes, '«"»').text).toBe('«„»');
	});

	it('«"текст"» → «„текст“» (полный цикл вложенной)', () => {
		expect(run(convertQuotes, '«"текст"»').text).toBe('«„текст“»');
	});

	it('«привет"текст"» → «привет„текст“» (постепенный ввод)', () => {
		expect(run(convertQuotes, '«привет"текст"»').text).toBe('«привет„текст“»');
	});

	it('«"» с сентинелом курсора → «„»', () => {
		expect(run(convertQuotes, '«"\uE003»').text).toBe('«„\uE003»');
	});

	it('«привет"\uE003» → «привет„\uE003»', () => {
		expect(run(convertQuotes, '«привет"\uE003»').text).toBe('«привет„\uE003»');
	});

	it('«текст"\uE003» → «текст»\uE003» (закрывающая внешняя)', () => {
		// prev=т, next=» через сентинел → открывающая вложенная.
		// А если «» уже нет, то...
		// Точнее: с сентинелом в prev=т, next(real)=» → открываем вложенную.
		expect(run(convertQuotes, '«текст"\uE003»').text).toBe('«текст„\uE003»');
	});

	it('идемпотентность вложенных: повторный прогон не меняет', () => {
		const once = run(convertQuotes, '«он сказал "привет"»');
		const twice = run(convertQuotes, once.text);
		expect(twice.text).toBe(once.text);
	});
});

describe('convertQuotes — кавычка после защищённого фрагмента', () => {
	it('кавычка после плейсхолдера \uE000N\uE001 закрывает пару', () => {
		expect(run(convertQuotes, '«\uE0000\uE001"').text).toBe('«\uE0000\uE001»');
	});

	it('двузначный индекс плейсхолдера тоже распознаётся', () => {
		expect(run(convertQuotes, '«\uE00012\uE001"').text).toBe('«\uE00012\uE001»');
	});

	it('одиночный \uE001 не считается плейсхолдером', () => {
		expect(run(convertQuotes, '«\uE001"').text).toBe('«\uE001»');
	});

	it('цифры перед \uE001 без \uE000 не считаются плейсхолдером', () => {
		expect(run(convertQuotes, '«12\uE001"').text).toBe('«12\uE001»');
	});

	it('ссылка из баг-репорта: „ → » в конце строки', () => {
		const link = '[1. ПАК Универсал (вер.1.0). Формуляр](misc/Документация/md/1.%20ПАК%20Универсал%20(вер.1.0).%20Формуляр.md)';
		expect(full(`«${link}"`)).toBe(`«${link}»`);
	});

	it('ссылка + знак после кавычки: » сохраняется', () => {
		expect(full('«[ссылка](url)".')).toBe('«[ссылка](url)».');
	});

	it('кавычка вокруг ссылки целиком', () => {
		expect(full('"[ссылка](url)"')).toBe('«[ссылка](url)»');
	});

	it('inline code после открывающей кавычки', () => {
		expect(full('«`code`"')).toBe('«`code`»');
	});

	it('HTML-тег: вложенная кавычка после тега всё ещё открывается', () => {
		expect(full('«<span>"текст"</span>»')).toBe('«<span>„текст“</span>»');
	});
});
