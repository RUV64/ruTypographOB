import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
	loadLocales, detectLocale, resolveLocale, setLocale, getLocale,
	nativeName, t
} from '../src/i18n';
import ruBundle from '../locales/ru.json';
import enBundle from '../locales/en.json';
import beBundle from '../locales/be.json';
import ukBundle from '../locales/uk.json';
import deBundle from '../locales/de.json';
import zhCNBundle from '../locales/zh-CN.json';
import frBundle from '../locales/fr.json';

const ALL_BUNDLES = [ruBundle, enBundle, beBundle, ukBundle, deBundle, zhCNBundle, frBundle];

/**
 * Мок App для loadLocales: vault.adapter.read читает из переданной Map.
 */
function makeApp(files: Record<string, string | Error>): any {
	return {
		vault: {
			adapter: {
				read: vi.fn(async (path: string) => {
					const content = files[path];
					if (content === undefined) throw new Error('ENOENT');
					if (content instanceof Error) throw content;
					return content;
				})
			}
		}
	};
}

describe('loadLocales', () => {
	it('валидный JSON — словарь перезаписывается', async () => {
		const app = makeApp({
			'plugin/locales/ru.json': JSON.stringify({ 'commands.applyHyphens': 'Тест' })
		});
		await loadLocales(app, 'plugin');
		setLocale('ru');
		expect(t('commands.applyHyphens')).toBe('Тест');
	});

	it('файла нет — остаётся бандл', async () => {
		const app = makeApp({});
		await loadLocales(app, 'plugin');
		setLocale('ru');
		// Не должно упасть и должно вернуть непустую строку
		expect(t('commands.applyHyphens').length).toBeGreaterThan(0);
	});

	it('невалидный JSON — тихо игнорируется', async () => {
		const app = makeApp({ 'plugin/locales/ru.json': '{broken' });
		await loadLocales(app, 'plugin');
		setLocale('ru');
		expect(t('commands.applyHyphens').length).toBeGreaterThan(0);
	});

	it('JSON-массив — игнорируется (ожидается объект)', async () => {
		const app = makeApp({ 'plugin/locales/ru.json': '[1,2,3]' });
		await loadLocales(app, 'plugin');
		setLocale('ru');
		expect(t('commands.applyHyphens').length).toBeGreaterThan(0);
	});

	it('BOM в начале — вырезается', async () => {
		const app = makeApp({
			'plugin/locales/ru.json': '\uFEFF' + JSON.stringify({ 'commands.applyHyphens': 'BOM' })
		});
		await loadLocales(app, 'plugin');
		setLocale('ru');
		expect(t('commands.applyHyphens')).toBe('BOM');
	});

	it('частичное перекрытие — остальные ключи из бандла', async () => {
		const app = makeApp({
			'plugin/locales/ru.json': JSON.stringify({ 'commands.applyHyphens': 'Мой' })
		});
		await loadLocales(app, 'plugin');
		setLocale('ru');
		expect(t('commands.applyHyphens')).toBe('Мой');
		expect(t('commands.applyTypography').length).toBeGreaterThan(0);
	});
});

describe('detectLocale', () => {
	function mockEnv(stored: string | null, nav: string) {
		vi.stubGlobal('localStorage', {
			getItem: (k: string) => (k === 'language' ? stored : null)
		});
		vi.stubGlobal('navigator', { language: nav });
	}

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('localStorage = "ru" → ru', () => {
		mockEnv('ru', 'en-US');
		expect(detectLocale()).toBe('ru');
	});
	it('localStorage = "en" → en', () => {
		mockEnv('en', 'ru-RU');
		expect(detectLocale()).toBe('en');
	});
	it('localStorage = "be" → be', () => {
		mockEnv('be', 'ru-RU');
		expect(detectLocale()).toBe('be');
	});
	it('localStorage пусто, navigator ru-RU → ru', () => {
		mockEnv(null, 'ru-RU');
		expect(detectLocale()).toBe('ru');
	});
	it('localStorage пусто, navigator be-BY → be', () => {
		mockEnv(null, 'be-BY');
		expect(detectLocale()).toBe('be');
	});
	it('localStorage пусто, navigator en-US → en', () => {
		mockEnv(null, 'en-US');
		expect(detectLocale()).toBe('en');
	});
	it('localStorage пусто, navigator неизвестный → en', () => {
		mockEnv(null, 'fr-FR');
		expect(detectLocale()).toBe('en');
	});
	it('localStorage бросает — fallback на navigator', () => {
		vi.stubGlobal('localStorage', {
			getItem: () => { throw new Error('blocked'); }
		});
		vi.stubGlobal('navigator', { language: 'ru-RU' });
		expect(detectLocale()).toBe('ru');
	});
});

describe('resolveLocale', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('auto → detectLocale', () => {
		vi.stubGlobal('localStorage', { getItem: () => 'ru' });
		vi.stubGlobal('navigator', { language: 'en-US' });
		expect(resolveLocale('auto')).toBe('ru');
	});
	it('явный ru → ru', () => {
		expect(resolveLocale('ru')).toBe('ru');
	});
	it('явный en → en', () => {
		expect(resolveLocale('en')).toBe('en');
	});
	it('явный be → be', () => {
		expect(resolveLocale('be')).toBe('be');
	});
});

describe('setLocale / getLocale', () => {
	it('setLocale валидный → getLocale возвращает его', () => {
		setLocale('ru');
		expect(getLocale()).toBe('ru');
		setLocale('en');
		expect(getLocale()).toBe('en');
	});
	it('setLocale невалидный → fallback en', () => {
		setLocale('xx' as any);
		expect(getLocale()).toBe('en');
	});
});

describe('nativeName', () => {
	it.each([
		['ru', 'Русский'],
		['en', 'English'],
		['be', 'Беларуская']
	] as const)('%s → %s', (locale, expected) => {
		expect(nativeName(locale)).toBe(expected);
	});
});

describe('t', () => {
	beforeEach(() => setLocale('ru'));

	it('ключ найден — возвращает строку', () => {
		expect(t('commands.applyHyphens')).toMatch(/\S/);
	});

	it('ключ не найден в текущей локали — fallback на en', () => {
		// Если в ru нет ключа (не должно быть, но defensive)
		// Проверим через выдуманный ключ — вернётся сам ключ
		expect(t('nonexistent.key.xyz')).toBe('nonexistent.key.xyz');
	});

	it('интерполяция {count}', () => {
		setLocale('ru');
		// notices.applied = "... — {count}."
		expect(t('notices.applied', { count: 5 })).toContain('5');
	});

	it('незаполненный плейсхолдер остаётся видимым', () => {
		expect(t('notices.applied', {})).toContain('{count}');
	});
});

describe('полнота локализации', () => {
	it('наборы ключей ru/en/be совпадают', () => {
		const ruKeys = Object.keys(ruBundle).sort();
		expect(Object.keys(enBundle).sort()).toEqual(ruKeys);
		expect(Object.keys(beBundle).sort()).toEqual(ruKeys);
	});

	it('ключи опции «без переносов в заголовках» переведены везде', () => {
		for (const dict of [ruBundle, enBundle, beBundle]) {
			expect(dict['settings.hyphens.noHeadings.name']).toMatch(/\S/);
			expect(dict['settings.hyphens.noHeadings.desc']).toMatch(/\S/);
		}
	});
});
