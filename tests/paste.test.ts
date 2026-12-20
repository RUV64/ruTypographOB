import { describe, it, expect } from 'vitest';
import { cleanPastedText } from '../src/transforms/paste';

/**
 * Paste-правила (§1): обрезка пробелов, схлопывание пустых строк,
 * защита от двойного маркера.
 */
describe('cleanPastedText', () => {
	it('обрезает ведущие/хвостовые пробелы и пустые строки', () => {
		expect(cleanPastedText('  \n  текст  \n  ')).toBe('текст');
	});

	it('схлопывает идущие подряд пустые строки до одной', () => {
		expect(cleanPastedText('a\n\n\n\nb')).toBe('a\n\nb');
		expect(cleanPastedText('a\n  \n\t\nb')).toBe('a\n\nb');
	});

	it('пустая/пробельная вставка → пустая строка', () => {
		expect(cleanPastedText('   \n  ')).toBe('');
	});

	it('безопасна для обычного текста', () => {
		expect(cleanPastedText('абзац один\n\nабзац два')).toBe('абзац один\n\nабзац два');
	});

	it('убирает дублирующийся маркер, если курсор уже после маркера', () => {
		expect(cleanPastedText('- пункт', { before: '- ' })).toBe('пункт');
		expect(cleanPastedText('1. пункт', { before: '1. ' })).toBe('пункт');
		expect(cleanPastedText('- [ ] дело', { before: '- [ ] ' })).toBe('дело');
	});

	it('не трогает маркер, если курсор не после маркера', () => {
		expect(cleanPastedText('- пункт', { before: 'обычный текст ' })).toBe('- пункт');
		expect(cleanPastedText('- пункт')).toBe('- пункт');
	});
});
