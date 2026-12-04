import { describe, it, expect } from 'vitest';
import { errorMessage } from '../src/utils/errors';
import { isLanguageSetting, isTypographyMode } from '../src/utils/validation';

describe('errorMessage', () => {
	it('Error → message', () => {
		expect(errorMessage(new Error('boom'))).toBe('boom');
	});

	it('строка → как есть', () => {
		expect(errorMessage('plain')).toBe('plain');
	});

	it('прочее → String()', () => {
		expect(errorMessage(42)).toBe('42');
		expect(errorMessage(null)).toBe('null');
	});
});

describe('validation', () => {
	it('isLanguageSetting', () => {
		expect(isLanguageSetting('ru')).toBe(true);
		expect(isLanguageSetting('zh-CN')).toBe(true);
		expect(isLanguageSetting('xx')).toBe(false);
		expect(isLanguageSetting(42)).toBe(false);
	});

	it('isTypographyMode', () => {
		expect(isTypographyMode('full')).toBe(true);
		expect(isTypographyMode('hyphens-only')).toBe(true);
		expect(isTypographyMode('nope')).toBe(false);
	});
});
