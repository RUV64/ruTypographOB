import { describe, it, expect } from 'vitest';
import { applyPipeline } from '../src/transforms';
import { settings } from './_helpers';
import { fakeHypher, SHY, NBSP } from './_helpers';

const hypher = fakeHypher({
	'программирование': ['про', 'грам', 'ми', 'ро', 'ва', 'ние']
});

function runPipeline(text: string, overrides = {}) {
	return applyPipeline(text, {
		settings: settings(overrides),
		hypher,
		yoDictionary: new Map()
	});
}

describe('applyPipeline', () => {
	it('пустой текст — без изменений', () => {
		expect(runPipeline('')).toEqual({ text: '', stats: [] });
	});

	it('только мягкие переносы', () => {
		const r = runPipeline('программирование', { enableSoftHyphens: true });
		expect(r.text).toContain(SHY);
		expect(r.stats).toContainEqual({ name: 'Мягкие переносы', count: 1 });
	});

	it('stats: только сработавшие правила', () => {
		const r = runPipeline('"a" ... !!!', {});
		const names = r.stats.map(s => s.name);
		expect(names).toContain('Кавычки');
		expect(names).toContain('Многоточие');
		expect(names).toContain('Пунктуация');
		expect(names).not.toContain('Ёфикатор'); // пустой словарь
	});

	it('порядок: числа до join*', () => {
		// 5 лет → 5 NBSP лет, но сначала formatNumbers (не тронет 5)
		const r = runPipeline('5 лет');
		expect(r.text).toBe(`5${NBSP}лет`);
	});

	it('порядок: переносы до join*', () => {
		// «программирование» получит SHY, но «в программирование» NBSP — оба
		const r = runPipeline('в программирование');
		expect(r.text).toContain(`в${NBSP}`);
		expect(r.text).toContain(SHY);
	});

	it('все правила выключены — текст не меняется', () => {
		const off: any = {};
		for (const k of Object.keys(settings())) {
			if (typeof (settings() as any)[k] === 'boolean' && k.startsWith('enable')) off[k] = false;
		}
		const r = runPipeline('"a" ... !!!', off);
		expect(r.text).toBe('"a" ... !!!');
		expect(r.stats).toEqual([]);
	});
});
