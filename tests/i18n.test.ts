import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getLanguage } from 'obsidian';
import {
	detectLocale, resolveLocale, setLocale, getLocale,
	nativeName, t, type Locale
} from '../src/i18n';
import ruBundle from '../locales/ru.json';
import enBundle from '../locales/en.json';
import beBundle from '../locales/be.json';
import ukBundle from '../locales/uk.json';
import deBundle from '../locales/de.json';
import zhCNBundle from '../locales/zh-CN.json';
import frBundle from '../locales/fr.json';

type Dictionary = Record<string, string>;

/** Все поддерживаемые локали в порядке отображения в настройках. */
const LOCALES: Locale[] = ['ru', 'en', 'be', 'uk', 'de', 'zh-CN', 'fr'];

const BUNDLES: Record<Locale, Dictionary> = {
	ru: ruBundle,
	en: enBundle,
	be: beBundle,
	uk: ukBundle,
	de: deBundle,
	'zh-CN': zhCNBundle,
	fr: frBundle
};

/** Ключ настройки, в котором хранится нативное название локали. */
const LANGUAGE_KEYS: Record<Locale, string> = {
	ru: 'settings.language.ru',
	en: 'settings.language.en',
	be: 'settings.language.be',
	uk: 'settings.language.uk',
	de: 'settings.language.de',
	'zh-CN': 'settings.language.zhCN',
	fr: 'settings.language.fr'
};

/** Плейсхолдеры вида {count}; порядок в переводе может отличаться. */
function placeholders(template: string): string[] {
	const result: string[] = [];
	const re = /\{(\w+)\}/g;
	let match: RegExpExecArray | null;
	while ((match = re.exec(template)) !== null) result.push(match[1]);
	return result.sort();
}

describe('detectLocale', () => {
	function mockEnv(lang: string | null, nav: string) {
		(getLanguage as unknown as { mockReturnValue: (v: string) => void }).mockReturnValue(lang ?? 'xx');
		vi.stubGlobal('navigator', { language: nav });
	}

	afterEach(() => {
		vi.unstubAllGlobals();
		(getLanguage as unknown as { mockReturnValue: (v: string) => void }).mockReturnValue('en');
	});

	it.each([
		['ru', 'ru'],
		['en', 'en'],
		['be', 'be'],
		['uk', 'uk'],
		['de', 'de'],
		['fr', 'fr'],
		['zh', 'zh-CN'],
		['zh-CN', 'zh-CN'],
		['zh_CN', 'zh-CN'],
		['zh-Hans', 'zh-CN']
	] as const)('getLanguage = "%s" → %s', (stored, expected) => {
		mockEnv(stored, 'en-US');
		expect(detectLocale()).toBe(expected);
	});

	it.each(['zh-TW', 'zh-Hant', 'zh-HK', 'zh-MO'] as const)(
		'getLanguage = "%s" не включает упрощённый китайский → en',
		(stored) => {
			mockEnv(stored, 'en-US');
			expect(detectLocale()).toBe('en');
		}
	);

	it('неизвестный getLanguage — fallback на navigator', () => {
		mockEnv('xx', 'de-DE');
		expect(detectLocale()).toBe('de');
	});

	it.each([
		['ru-RU', 'ru'],
		['be-BY', 'be'],
		['uk-UA', 'uk'],
		['de-DE', 'de'],
		['fr-CA', 'fr'],
		['en-US', 'en'],
		['zh-CN', 'zh-CN'],
		['zh_CN', 'zh-CN'],
		['zh-Hans-CN', 'zh-CN'],
		['xx-XX', 'en']
	] as const)('getLanguage неизвестен, navigator %s → %s', (nav, expected) => {
		mockEnv(null, nav);
		expect(detectLocale()).toBe(expected);
	});

	it.each(['zh-TW', 'zh-Hant-TW', 'zh-HK', 'zh-MO'] as const)(
		'navigator = "%s" (традиционный китайский) → en',
		(nav) => {
			mockEnv(null, nav);
			expect(detectLocale()).toBe('en');
		}
	);

	it('getLanguage бросает — fallback на navigator', () => {
		(getLanguage as unknown as { mockImplementation: (f: () => never) => void })
			.mockImplementation(() => { throw new Error('blocked'); });
		vi.stubGlobal('navigator', { language: 'ru-RU' });
		expect(detectLocale()).toBe('ru');
	});

	it('getLanguage бросает и navigator недоступен — en', () => {
		(getLanguage as unknown as { mockImplementation: (f: () => never) => void })
			.mockImplementation(() => { throw new Error('blocked'); });
		vi.stubGlobal('navigator', undefined);
		expect(detectLocale()).toBe('en');
	});
});

describe('resolveLocale', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('auto → detectLocale', () => {
		(getLanguage as unknown as { mockReturnValue: (v: string) => void }).mockReturnValue('ru');
		vi.stubGlobal('navigator', { language: 'en-US' });
		expect(resolveLocale('auto')).toBe('ru');
	});

	it.each(LOCALES)('явный %s возвращается как есть', (locale) => {
		expect(resolveLocale(locale)).toBe(locale);
	});
});

describe('setLocale / getLocale', () => {
	it.each(LOCALES)('setLocale(%s) возвращает ту же локаль', (locale) => {
		setLocale(locale);
		expect(getLocale()).toBe(locale);
	});

	it.each(['xx', 'constructor', '__proto__', 'toString'] as const)(
		'setLocale(%s) невалидный → fallback en',
		(locale) => {
			setLocale(locale as Locale);
			expect(getLocale()).toBe('en');
		}
	);
});

describe('nativeName', () => {
	it.each([
		['ru', 'Русский'],
		['en', 'English'],
		['be', 'Беларуская'],
		['uk', 'Українська'],
		['de', 'Deutsch'],
		['zh-CN', '简体中文'],
		['fr', 'Français']
	] as const)('%s → %s', (locale, expected) => {
		expect(nativeName(locale)).toBe(expected);
	});

	it.each(LOCALES)('nativeName(%s) совпадает с ключом локали', (locale) => {
		expect(nativeName(locale)).toBe(BUNDLES[locale][LANGUAGE_KEYS[locale]]);
	});
});

describe('t', () => {
	beforeEach(() => setLocale('ru'));

	it('ключ найден — возвращает строку', () => {
		expect(t('commands.applyHyphens')).toBe(BUNDLES.ru['commands.applyHyphens']);
	});

	it('ключ не найден — возвращает сам ключ', () => {
		expect(t('nonexistent.key.xyz')).toBe('nonexistent.key.xyz');
	});

	it.each(['constructor', 'toString', '__proto__'] as const)(
		'служебный ключ "%s" не возвращает метод Object.prototype',
		(key) => {
			expect(t(key)).toBe(key);
		}
	);

	it.each(LOCALES)('интерполяция {count} работает для %s', (locale) => {
		setLocale(locale);
		const result = t('notices.applied', { count: 5 });
		expect(result).toContain('5');
		expect(result).not.toContain('{count}');
	});

	it('незаполненный плейсхолдер остаётся видимым', () => {
		expect(t('notices.applied', {})).toContain('{count}');
	});
});

describe('полнота локализации', () => {
	it('наборы ключей всех локалей совпадают с ru', () => {
		const ruKeys = Object.keys(BUNDLES.ru).sort();
		for (const locale of LOCALES) {
			expect(Object.keys(BUNDLES[locale]).sort(), `locale ${locale}`).toEqual(ruKeys);
		}
	});

	it.each(LOCALES)('плейсхолдеры в %s совпадают с ru', (locale) => {
		const dict = BUNDLES[locale];
		for (const key of Object.keys(BUNDLES.ru)) {
			expect(placeholders(dict[key] ?? ''), `${locale}: ${key}`)
				.toEqual(placeholders(BUNDLES.ru[key]));
		}
	});

	it.each(LOCALES)('в %s нет пустых значений', (locale) => {
		for (const [key, value] of Object.entries(BUNDLES[locale])) {
			expect(value.trim(), `${locale}: ${key}`).not.toBe('');
		}
	});

	it.each(LOCALES)('ключи опции «без переносов в заголовках» переведены в %s', (locale) => {
		const dict = BUNDLES[locale];
		expect(dict['settings.hyphens.noHeadings.name']).toMatch(/\S/);
		expect(dict['settings.hyphens.noHeadings.desc']).toMatch(/\S/);
	});

	it.each(LOCALES)('ключи выбора языка присутствуют в %s', (locale) => {
		const dict = BUNDLES[locale];
		for (const key of Object.values(LANGUAGE_KEYS)) {
			expect(dict[key], `${locale}: ${key}`).toMatch(/\S/);
		}
	});
});
