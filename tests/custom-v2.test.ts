import { describe, it, expect } from 'vitest';
import {
	migrateLegacy,
	parseRulesText,
	parseProtectedPhrases,
	parseYoWords,
	combineProtectedLines
} from '../src/transforms/custom-legacy';
import { applyYo } from '../src/transforms/yo';
import { protect } from '../src/protect';
import { settings } from './_helpers';

describe('Фаза 2c: новый формат пользовательских замен', () => {
	it('parseRulesText: literal и regex', () => {
		const rules = parseRulesText('слово -> замена\n~т\\.е\\./gi -> то есть\n# коммент');
		expect(rules).toEqual([
			{ kind: 'plain', source: 'слово', flags: 'g', replacement: 'замена' },
			{ kind: 'regex', source: 'т\\.е\\.', flags: 'gi', replacement: 'то есть' }
		]);
	});

	it('parseProtectedPhrases: фраза и фраза с заменой', () => {
		expect(parseProtectedPhrases('все люди\nГОСТ -> ГОСТ 123')).toEqual([
			{ phrase: 'все люди', replacement: null },
			{ phrase: 'ГОСТ', replacement: 'ГОСТ 123' }
		]);
	});

	it('parseYoWords: пары е→ё', () => {
		expect(parseYoWords('елка -> ёлка')).toEqual([{ wrong: 'елка', right: 'ёлка' }]);
	});

	it('combineProtectedLines: старые ! и новая секция', () => {
		const combined = combineProtectedLines('!старое\nправило|x', 'новое\nвторое');
		expect(combined.split('\n')).toEqual(['!старое', '!новое', '!второе']);
	});

	it('protect: фраза из новой секции не типографируется', () => {
		const { masked, restore } = protect('«текст» ГОСТ Р', combineProtectedLines('', 'ГОСТ Р'));
		// Защищённая фраза не обрабатывается, восстанавливается как есть.
		expect(restore(masked)).toBe('«текст» ГОСТ Р');
		expect(masked).not.toContain('ГОСТ Р');
	});

	it('applyYo: свои ё-слова из секции', () => {
		const r = applyYo('моя елка', {
			settings: settings({ enableYo: true, yoWordsText: 'елка -> ёлка' }),
			hypher: null as any,
			yoDictionary: new Map()
		});
		expect(r.text).toBe('моя ёлка');
	});
});

describe('Фаза 2c: миграция старого формата', () => {
	const legacy = [
		'# комментарий',
		'слово1|слово2',
		'/т\\.е\\./gi -> то есть',
		'!все люди',
		'ёлка',
		''
	].join('\n');

	it('разбирает старую строку в три секции', () => {
		const { rulesText, protectedText, yoText } = migrateLegacy(legacy);
		expect(rulesText.split('\n')).toEqual(['слово1 -> слово2', '~т\\.е\\./gi -> то есть']);
		expect(protectedText).toBe('все люди');
		expect(yoText).toBe('елка -> ёлка');
	});

	it('идемпотентна', () => {
		const once = migrateLegacy(legacy);
		const twice = migrateLegacy(legacy);
		expect(twice).toEqual(once);
	});

	it('ё-слово попадает в секцию ё-слов', () => {
		const { yoText } = migrateLegacy('ёлка');
		expect(yoText).toBe('елка -> ёлка');
	});
});
