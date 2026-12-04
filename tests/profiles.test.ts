import { describe, it, expect } from 'vitest';
import { parseFrontmatterProfile, applyProfile } from '../src/profiles';
import { DEFAULT_SETTINGS } from '../src/defaults';

/**
 * §3 (релиз 3.0): профиль заметки из frontmatter.
 */
describe('профили заметок (frontmatter)', () => {
	it('распознаёт пресет', () => {
		expect(parseFrontmatterProfile('strict')).toBe('strict');
		expect(parseFrontmatterProfile('hyphens-only')).toBe('hyphens-only');
	});

	it('распознаёт off', () => {
		expect(parseFrontmatterProfile('off')).toBe('off');
	});

	it('неизвестное значение → null', () => {
		expect(parseFrontmatterProfile('nonsense')).toBeNull();
		expect(parseFrontmatterProfile(undefined)).toBeNull();
		expect(parseFrontmatterProfile(42)).toBeNull();
	});

	it('applyProfile применяет пресет', () => {
		const result = applyProfile(DEFAULT_SETTINGS, 'hyphens-only');
		expect(result.enableSoftHyphens).toBe(true);
		expect(result.enableEllipsis).toBe(false);
	});

	it('applyProfile не меняет настройки для null/off', () => {
		expect(applyProfile(DEFAULT_SETTINGS, null)).toBe(DEFAULT_SETTINGS);
		expect(applyProfile(DEFAULT_SETTINGS, 'off')).toBe(DEFAULT_SETTINGS);
	});
});
