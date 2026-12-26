/**
 * Генерация каталога правил для документации (RFC 0001, Фаза 5).
 *
 * Данные берутся из реестра правил, поэтому таблица всегда соответствует
 * реальному составу пайплайна. Актуальность проверяется тестом
 * tests/rules-doc.test.ts (обновление: pnpm run rules:doc).
 */
import { RULES } from './registry';
import { RULE_HELP_RU } from './help';
import { visualizeInvisibles } from '../visible';
import type { RuleGroup } from './types';

const GROUP_LABELS: Record<RuleGroup, string> = {
	service: 'Служебные',
	hyphens: 'Переносы',
	spacesAndJoins: 'Пробелы и склейки',
	symbols: 'Символы',
	typos: 'Опечатки',
	numbers: 'Числа и валюта',
	quotesAndDashes: 'Кавычки и тире',
	yo: 'Ёфикатор',
	advanced: 'Дополнительно',
	structure: 'Структура'
};

const RISK_LABELS = {
	safe: 'безопасно',
	moderate: 'умеренно',
	aggressive: 'агрессивно'
} as const;

export function buildRulesDoc(): string {
	const lines: string[] = [
		'# Правила типографики',
		'',
		'Каталог правил плагина. Файл генерируется из `src/rules/registry.ts`',
		'(реестр — единый источник истины). Обновить: `pnpm run rules:doc`.',
		'',
		'Порядок в таблице совпадает с порядком применения (пайплайн).',
		'',
		'| # | Правило | Группа | Риск | По умолчанию | Флаг | Опции | Пояснение |',
		'| --- | --- | --- | --- | --- | --- | --- | --- |'
	];

	RULES.forEach((rule, index) => {
		const flag = rule.alwaysOn
			? (rule.toggleKey ? `alwaysOn + \`${String(rule.toggleKey)}\`` : 'alwaysOn')
			: `\`${String(rule.enabledKey)}\``;
		const options = (rule.options ?? [])
			.map((o) => `\`${String(o.key)}\``)
			.join(', ') || '—';
		const help = visualizeInvisibles(RULE_HELP_RU[rule.id] ?? '').replace(/\|/g, '\\|');
		lines.push(
			`| ${index + 1} | ${rule.name} | ${GROUP_LABELS[rule.group]} | ${RISK_LABELS[rule.risk]} | ` +
			`${rule.defaultEnabled ? 'вкл' : 'выкл'} | ${flag} | ${options} | ${help} |`
		);
	});

	lines.push('');
	return lines.join('\n');
}
