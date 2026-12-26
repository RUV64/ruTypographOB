import { describe, it, expect } from 'vitest';
import { processTypographText, DEFAULT_SETTINGS } from '../src/core';
import type { ProcessingOptions } from '../src/core';
import type { RushyfenSettings } from '../src/types';
import type { Hypher } from '../src/vendor/hypher';

const noHyphenation = { hyphenate: (word: string) => [word] } as unknown as Hypher;

function run(input: string, options: ProcessingOptions): string {
	const settings: RushyfenSettings = { ...DEFAULT_SETTINGS, enableSoftHyphens: false };
	return processTypographText(input, { settings, hypher: noHyphenation, yoDictionary: new Map() }, options).text;
}

describe('формат html', () => {
	it('обрабатывает текстовые узлы, не трогая теги и атрибуты', () => {
		expect(run('<a title="test... wait">Wait... "go"</a>', { format: 'html' }))
			.toBe('<a title="test... wait">Wait… «go»</a>');
	});

	it('пропускает содержимое code/pre/script', () => {
		expect(run('<code>"x"...</code>', { format: 'html' })).toBe('<code>"x"...</code>');
		expect(run('<pre>"y"...</pre>', { format: 'html' })).toBe('<pre>"y"...</pre>');
		expect(run('<script>var a = "b"...</script>', { format: 'html' })).toBe('<script>var a = "b"...</script>');
	});

	it('комментарии не трогаются', () => {
		expect(run('<!-- "c"... -->', { format: 'html' })).toBe('<!-- "c"... -->');
	});

	it('html без тегов — обрабатывается целиком', () => {
		expect(run('он сказал "да"...', { format: 'html' })).toBe('он сказал «да»…');
	});

	it('незакрытый «<» — хвост отдаётся как есть', () => {
		expect(run('"x"... < 5', { format: 'html' })).toBe('«x»… < 5');
	});
});

describe('формат yaml', () => {
	it('обрабатывает только указанные ключи', () => {
		const yaml = 'title: Он сказал "да"...\nslug: he-said\n';
		expect(run(yaml, { format: 'yaml', yamlKeys: ['title'] }))
			.toBe('title: Он сказал «да»…\nslug: he-said\n');
	});

	it('без ключей ничего не меняет', () => {
		const yaml = 'title: "x"...\n';
		expect(run(yaml, { format: 'yaml', yamlKeys: [] })).toBe(yaml);
	});

	it('блочные скаляры не трогаются', () => {
		const yaml = 'title: |\n  "x"...\nother: y\n';
		expect(run(yaml, { format: 'yaml', yamlKeys: ['title'] })).toBe(yaml);
	});
});
