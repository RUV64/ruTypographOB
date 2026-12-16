import { describe, it, expect } from 'vitest';
import { applyYoContext } from '../src/transforms/yo-context';
import { run } from './_helpers';

/**
 * §4 (релиз 3.0): контекстные фразы ёфикатора.
 */
describe('applyYoContext', () => {
	it('заменяет устойчивые фразы', () => {
		expect(run(applyYoContext, 'все равно').text).toBe('всё равно');
		expect(run(applyYoContext, 'все еще').text).toBe('всё еще');
		expect(run(applyYoContext, 'все же').text).toBe('всё же');
		expect(run(applyYoContext, 'все-таки').text).toBe('всё-таки');
		expect(run(applyYoContext, 'все это').text).toBe('всё это');
	});

	it('сохраняет регистр первой буквы', () => {
		expect(run(applyYoContext, 'Все равно').text).toBe('Всё равно');
	});

	it('не трогает «все» в других контекстах', () => {
		expect(run(applyYoContext, 'все люди пришли').text).toBe('все люди пришли');
		expect(run(applyYoContext, 'все готово').text).toBe('все готово');
	});

	it('идемпотентна', () => {
		const once = run(applyYoContext, 'все равно и все же').text;
		expect(run(applyYoContext, once).text).toBe(once);
	});

	it('местоимение + берет → берёт', () => {
		expect(run(applyYoContext, 'он берет книгу').text).toBe('он берёт книгу');
		expect(run(applyYoContext, 'Он берет').text).toBe('Он берёт');
	});

	it('«берет» без местоимения не трогает', () => {
		expect(run(applyYoContext, 'красный берет').text).toBe('красный берет');
	});
});
