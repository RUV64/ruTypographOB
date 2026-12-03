/**
 * Генерация настроек из реестра правил (RFC 0001, Фаза 2).
 *
 * Из реестра строятся группы и тумблеры; особые строки с побочными
 * эффектами (yo-словарь, live, paste) и не-правила остаются в settings-tab.
 *
 * Порядок внутри группы задаётся `uiOrder` (если задан) или порядком
 * в реестре. Порядок групп — RULE_GROUP_ORDER (совпадает с прежним UI).
 */
import type { SettingDefinition } from 'obsidian';
import type { RushyfenSettings } from '../types';
import { t } from '../i18n';
import { RULES } from './registry';
import type { RuleDefinition, RuleGroup } from './types';

/** Порядок групп в UI (совпадает с императивным display() до Фазы 2). */
export const RULE_GROUP_ORDER: readonly RuleGroup[] = [
	'hyphens', 'spacesAndJoins', 'symbols', 'numbers', 'quotesAndDashes'
];

/** Ключ заголовка группы в локалях. */
export const RULE_GROUP_HEADING_KEY: Record<RuleGroup, string> = {
	service: 'settings.groups.service',
	hyphens: 'settings.groups.hyphens',
	spacesAndJoins: 'settings.groups.spacesAndJoins',
	symbols: 'settings.groups.symbols',
	numbers: 'settings.groups.numbers',
	quotesAndDashes: 'settings.groups.quotesAndDashes',
	yo: 'settings.groups.yo',
	advanced: 'settings.groups.advanced'
};

/**
 * Правила группы в виде декларативных настроек.
 *
 * Пропускаем служебные (`service`) и группу `yo`: у ёфикатора особые строки
 * с побочными эффектами (загрузка словаря, статус) — они рендерятся вручную.
 */
export function rulesForGroup(group: RuleGroup): RuleDefinition[] {
	return RULES
		.map((rule, index) => ({ rule, index }))
		.filter(({ rule }) => rule.group === group)
		.sort((a, b) => (a.rule.uiOrder ?? a.index) - (b.rule.uiOrder ?? b.index))
		.map(({ rule }) => rule);
}

export function ruleItemsForGroup(group: RuleGroup, _settings: RushyfenSettings): SettingDefinition[] {
	if (group === 'service' || group === 'yo') return [];

	const indexed = rulesForGroup(group).map((rule, index) => ({ rule, index }));

	const visible = indexed.filter(({ rule }) => Boolean(rule.toggleKey ?? rule.enabledKey));

	// Сначала все тумблеры группы (в порядке uiOrder), затем параметры правил —
	// так сохраняется привычный порядок (слайдер идёт после тумблеров группы).
	const toggles: SettingDefinition[] = visible.map(({ rule }) => {
		const key = (rule.toggleKey ?? rule.enabledKey) as string;
		return {
			name: t(rule.titleKey ?? rule.name),
			desc: rule.descriptionKey ? t(rule.descriptionKey) : undefined,
			control: { type: 'toggle' as const, key }
		};
	});

	const options: SettingDefinition[] = [];
	for (const { rule } of visible) {
		for (const option of rule.options ?? []) {
			if (option.control.type !== 'slider') continue;
			options.push({
				name: t(option.nameKey),
				desc: t(option.descriptionKey),
				control: {
					type: 'slider',
					key: option.key as string,
					min: option.control.min,
					max: option.control.max,
					step: option.control.step
				}
			});
		}
	}

	return [...toggles, ...options];
}
