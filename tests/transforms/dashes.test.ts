import { describe, it, expect } from 'vitest';
import { convertDialogueDashes, extendDashes } from '../../src/transforms/dashes';
import { run, NBSP } from '../_helpers';

describe('convertDialogueDashes', () => {
	it('«- Привет» → «— Привет»', () => {
		expect(run(convertDialogueDashes, '- Привет').text).toBe(`—${NBSP}Привет`);
	});
	it('«- купить хлеб» (список со строчной) — не трогает', () => {
		expect(run(convertDialogueDashes, '- купить хлеб').count).toBe(0);
	});
	it('«- Купить хлеб» (список с заглавной) — ошибочно станет тире', () => {
		// Осознанный компромисс: не различаем список/диалог
		expect(run(convertDialogueDashes, '- Купить хлеб').text).toBe(`—${NBSP}Купить хлеб`);
	});
	it('в середине строки — не трогает (^ с m-флагом)', () => {
		expect(run(convertDialogueDashes, 'текст - Привет').count).toBe(0);
	});
});

describe('extendDashes', () => {
	it('«80-90-е» → «80—90-е»', () => {
		expect(run(extendDashes, '80-90-е гг.').text).toBe('80—90-е гг.');
	});
	it('«кое - кто» → «кое-кто»', () => {
		expect(run(extendDashes, 'кое - кто').text).toBe('кое-кто');
	});
	it('«кто либо» (без дефиса) — не трогает', () => {
		// не паттерн для этого правила
		expect(run(extendDashes, 'кто либо').count).toBe(0);
	});
	it('«из - за» → «из-за»', () => {
		expect(run(extendDashes, 'из - за').text).toBe('из-за');
	});
	it('«всё - таки» → «всё-таки»', () => {
		expect(run(extendDashes, 'всё - таки').text).toBe('всё-таки');
	});
});
