import { describe, it, expect } from 'vitest';
import { parseFrontmatterProfile, applyProfile, parseCustomProfiles, parseFolderProfiles, resolveFolderProfile, parseTagProfiles, collectNoteTags, resolveTagProfile, listProfileNames, removeProfile, addProfile, profileSnapshot } from '../src/profiles';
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

	it('неизвестное значение → null (без списка известных)', () => {
		expect(parseFrontmatterProfile('nonsense')).toBeNull();
		expect(parseFrontmatterProfile(undefined)).toBeNull();
		expect(parseFrontmatterProfile(42)).toBeNull();
	});

	it('учитывает известные пользовательские профили', () => {
		expect(parseFrontmatterProfile('научный', new Set(['научный']))).toBe('научный');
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

describe('пользовательские профили (JSON)', () => {
	it('parseCustomProfiles: корректный JSON', () => {
		const map = parseCustomProfiles('{"научный": {"enableYo": false}}');
		expect(map['научный']).toEqual({ enableYo: false });
	});

	it('parseCustomProfiles: некорректный JSON → пусто', () => {
		expect(parseCustomProfiles('{oops')).toEqual({});
		expect(parseCustomProfiles('[1,2]')).toEqual({});
		expect(parseCustomProfiles('')).toEqual({});
	});

	it('applyProfile: пользовательский профиль переопределяет пресет', () => {
		const custom = parseCustomProfiles('{"my": {"enableEllipsis": false, "enableYo": true}}');
		const result = applyProfile(DEFAULT_SETTINGS, 'my', custom);
		expect(result.enableEllipsis).toBe(false);
		expect(result.enableYo).toBe(true);
	});
});

describe('профили по папкам', () => {
	it('parseFolderProfiles: корректный и некорректный JSON', () => {
		expect(parseFolderProfiles('{"Projects":"strict","A/B":"soft"}')).toEqual({ Projects: 'strict', 'A/B': 'soft' });
		expect(parseFolderProfiles('oops')).toEqual({});
	});

	it('resolveFolderProfile: самый длинный подходящий префикс', () => {
		const map = { Projects: 'strict', 'Projects/Sub': 'soft' };
		expect(resolveFolderProfile('Projects/Sub/Notes', map)).toBe('soft');
		expect(resolveFolderProfile('Projects/Other', map)).toBe('strict');
		expect(resolveFolderProfile('Other', map)).toBeNull();
	});
});

describe('профили по тегам (§3)', () => {
	it('parseTagProfiles: нормализует теги, отбрасывает пустые', () => {
		expect(parseTagProfiles('{"#Draft": "soft", "x": ""}')).toEqual({ draft: 'soft' });
		expect(parseTagProfiles('nope')).toEqual({});
	});

	it('collectNoteTags: строка, массив и инлайновые теги', () => {
		expect(collectNoteTags('Draft', ['#Important']).sort()).toEqual(['draft', 'important']);
		expect(collectNoteTags(['a', 'b']).sort()).toEqual(['a', 'b']);
		expect(collectNoteTags(undefined)).toEqual([]);
	});

	it('resolveTagProfile: первый совпавший тег; иначе null', () => {
		const map = { draft: 'soft', important: 'publishing' };
		expect(resolveTagProfile(['draft', 'important'], map)).toBe('soft');
		expect(resolveTagProfile(['none'], map)).toBeNull();
	});
});

describe('управление профилями (§3.2)', () => {
	it('listProfileNames / removeProfile', () => {
		const json = '{"a": {}, "b": {}}';
		expect(listProfileNames(json)).toEqual(['a', 'b']);
		expect(JSON.parse(removeProfile(json, 'a'))).toEqual({ b: {} });
	});

	it('addProfile: добавляет, отвергает пустое и дубликат', () => {
		const added = addProfile('{}', 'мягко', { enableArrows: true })!;
		expect(JSON.parse(added)).toEqual({ 'мягко': { enableArrows: true } });
		expect(addProfile('{}', '  ', {})).toBeNull();
		expect(addProfile('{"a": {}}', 'a', {})).toBeNull();
		expect(addProfile('{"a": {}}', 'b', {})).not.toBeNull();
	});

	it('profileSnapshot: только отличия от дефолтов, без ключей профилей', () => {
		const snap = profileSnapshot({ ...DEFAULT_SETTINGS, enableArrows: true, customProfilesJson: '{"x":{}}' });
		expect(snap).toEqual({ enableArrows: true });
	});
});
