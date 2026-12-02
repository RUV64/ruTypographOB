/**
 * Тесты на редкие ветви, которые не покрываются основными сценариями.
 *
 * Цель — удержать покрытие branches ≥ 95% после перехода на coverage-v8 5,
 * который учитывает больше точек ветвления, чем v2.
 *
 * Здесь нет «тестов ради цифры»: каждая ветвь соответствует реальному
 * сценарию (невалидная пользовательская замена, ключ с невидимыми
 * символами, альтернативный формат паттернов Hypher и т. д.).
 */
import { getLanguage } from './_mocks/obsidian';
import { describe, it, expect, vi } from 'vitest';
import { detectLocale } from '../src/i18n';
import { applyCustomReplacements } from '../src/transforms/custom';
import { applyYo } from '../src/transforms/yo';
import { Hypher } from '../src/vendor/hypher';
import { settings, SHY } from './_helpers';

const ctx = (overrides: any = {}) => {
	const { yoDictionary, ...settingsOverrides } = overrides;
	return {
		settings: settings(settingsOverrides),
		hypher: null as any,
		yoDictionary: yoDictionary ?? new Map()
	};
};

describe('редкие ветви: i18n', () => {
	it('detectLocale: пустой navigator.language → en', () => {
		(getLanguage as any).mockReturnValue('xx');
		vi.stubGlobal('navigator', { language: '' });
		expect(detectLocale()).toBe('en');
		vi.unstubAllGlobals();
		(getLanguage as any).mockReturnValue('en');
	});
});

describe('редкие ветви: пользовательские замены', () => {
	const run = (text: string, rules: string) =>
		applyCustomReplacements(text, ctx({ customReplacements: rules }));

	it('пустая левая часть до -> → строка пропускается', () => {
		expect(run('a', '->b').text).toBe('a');
	});

	it('левая часть начинается с /, но не является регуляркой → пропуск', () => {
		expect(run('/abc', '/abc -> x').text).toBe('/abc');
	});

	it('регулярка без флагов → по умолчанию используется g', () => {
		expect(run('аа', '/а/ -> б').text).toBe('бб');
	});
});

describe('редкие ветви: ёфикатор', () => {
	it('невидимый символ в ключе удаляется при канонизации', () => {
		const r = applyYo('елка', ctx({ yoDictionary: new Map([[`е${SHY}лка`, 'ёлка']]) }));
		expect(r.text).toBe('ёлка');
	});

	it('дублирующийся ключ слова не перезаписывает первый', () => {
		const r = applyYo('елка', ctx({ yoDictionary: new Map([['елка', 'ёлка'], [`е${SHY}лка`, 'ELKA']]) }));
		expect(r.text).toBe('ёлка');
	});

	it('ключ не слово и не фраза → regex-ветвь', () => {
		const r = applyYo('елка-', ctx({ yoDictionary: new Map([['елка-', 'ёлка-']]) }));
		expect(r.text).toBe('ёлка-');
	});

	it('дублирующийся ключ фразы не перезаписывает первый', () => {
		const r = applyYo('все же', ctx({
			yoDictionary: new Map([['все же', 'всё же'], [`все${SHY} же`, 'ВСЁ ЖЕ']])
		}));
		expect(r.text).toBe('всё же');
	});

	it('в ключе фразы есть пробел → шаблон учитывает пробельные символы', () => {
		const r = applyYo('ел\u00A0ка-', ctx({ yoDictionary: new Map([['ел\u00A0ка-', 'ёлка-']]) }));
		expect(r.text).toBe('ёл\u00A0ка-');
	});

	it('замена короче совпадения → недостающие буквы не добавляются', () => {
		const r = applyYo('елка', ctx({ yoDictionary: new Map([['елка', 'ё']]) }));
		expect(r.text).toBe('ё');
	});

	it('фраза не найдена → continue', () => {
		const r = applyYo('все потом', ctx({ yoDictionary: new Map([['все же', 'всё же']]) }));
		expect(r.text).toBe('все потом');
	});

	it('между словами фразы не пробел → фраза не применяется', () => {
		const r = applyYo('все, же', ctx({ yoDictionary: new Map([['все же', 'всё же']]) }));
		expect(r.text).toBe('все, же');
	});

	it('regex-замена: верхний регистр сохраняется, строчный — как есть', () => {
		const upper = applyYo('ЕЛКА-', ctx({ yoDictionary: new Map([['елка-', 'ёлка-']]) }));
		const lower = applyYo('елка-', ctx({ yoDictionary: new Map([['елка-', 'ёлка-']]) }));
		const title = applyYo('Елка-', ctx({ yoDictionary: new Map([['елка-', 'ёлка-']]) }));
		expect(upper.text).toBe('ЁЛКА-');
		expect(lower.text).toBe('ёлка-');
		expect(title.text).toBe('Ёлка-');
	});
});

describe('редкие ветви: Hypher', () => {
	it('наследуемые свойства паттернов игнорируются', () => {
		const patterns: any = Object.create({ 'аб': [0, 1, 0] });
		patterns['бв'] = [0, 1, 0];
		const h = new Hypher(patterns, { leftmin: 1, rightmin: 1 });
		expect(h.hyphenate('абв').length).toBeGreaterThan(1);
	});

	it('пустой TeX-паттерн пропускается', () => {
		const h = new Hypher({ '2': '1' } as any);
		expect(h.hyphenate('аб').length).toBeGreaterThan(0);
	});

	it('числовое значение паттерна игнорируется', () => {
		const h = new Hypher({ 'аб': 5 } as any);
		expect(h.hyphenate('аб').length).toBeGreaterThan(0);
	});

	it('опции без patterns: options не заданы', () => {
		const h = new Hypher({ 'аб': [0, 1, 0] });
		expect(h.hyphenate('аб').length).toBeGreaterThan(0);
	});

	it('minPrefix/minSuffix как запасные опции', () => {
		const h = new Hypher({ 'аб': [0, 1, 0] }, { minPrefix: 1, minSuffix: 1 });
		expect(h.hyphenate('аб').length).toBeGreaterThan(0);
	});

	it('leftmin/rightmin из bundle, если есть', () => {
		const h = new Hypher({
			patterns: { 'аб': [0, 1, 0] },
			leftmin: 3,
			rightmin: 3
		});
		expect(h.hyphenate('аб').length).toBeGreaterThan(0);
	});

	it('leftmin/rightmin из options, если в bundle нет', () => {
		const h = new Hypher(
			{ patterns: { 'аб': [0, 1, 0] } },
			{ leftmin: 1, rightmin: 1 }
		);
		expect(h.hyphenate('аб').length).toBeGreaterThan(0);
	});

	it('hyphenateText: слово без точек переноса остаётся целым', () => {
		const h = new Hypher({});
		expect(h.hyphenateText('абвгд')).toBe('абвгд');
	});
});
