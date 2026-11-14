/**
 * Пользовательские замены из настроек.
 *
 * Формат строк:
 *   #комментарий                    — игнорируется
 *   !фраза                          — защита (обрабатывается в protect.ts)
 *   /регулярка/флаги|замена         — regex + pipe-разделитель
 *   /регулярка/флаги -> замена      — regex + стрелка
 *   текст|замена                    — plain + pipe
 *   текст -> замена                 — plain + стрелка
 *
 * Приоритет разделителей:
 *   `->` длиннее и однозначнее (не встречается в регулярках как
 *   метасимвол). `|` — legacy (использовался в первых версиях).
 *
 * Если в регулярке есть `|` (альтернация) и пользователь использует
 * `->` — всё ок. Если `|` без `->` — split('|') возьмёт первый `|`
 * в регулярке, что сломает паттерн. Поэтому `->` предпочтительнее.
 *
 * count = 1, если были изменения (точный подсчёт по правилам не оправдан
 * сложностью — replace() не отдаёт счётчик).
 */
import { Notice } from 'obsidian';
import type { Transform } from '../types';
import { t } from '../i18n';

export const applyCustomReplacements: Transform = (text, ctx) => {
	const original = text;
	const lines = ctx.settings.customReplacements.split('\n');

	for (const line of lines) {
		const trimmed = line.trim();

		// Пустые, комментарии и `!`-защита пропускаются.
		// `!`-правила обрабатываются в protect.ts ДО пайплайна — здесь
		// их повторно не трогаем.
		if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;

		// Определяем разделитель: `->` приоритетнее `|`.
		const arrow = trimmed.indexOf('->');
		const pipe = trimmed.indexOf('|');

		let left: string, right: string;
		if (arrow >= 0) {
			left = trimmed.slice(0, arrow).trim();
			right = trimmed.slice(arrow + 2).trim();
		} else if (pipe >= 0) {
			left = trimmed.slice(0, pipe).trim();
			right = trimmed.slice(pipe + 1).trim();
		} else {
			// Ни `->`, ни `|` — некорректная строка, пропускаем.
			continue;
		}
		if (!left) continue;

		if (left.startsWith('/')) {
			// ─── Regex-режим ────────────────────────────────────────
			// Формат: /pattern/flags
			// `/^\/(.*)\/([gimsuy]*)$/` — жадный `.*` до ПОСЛЕДНЕГО `/`.
			// Значит, слэш внутри регулярки надо экранировать (\/).
			const match = left.match(/^\/(.*)\/([gimsuy]*)$/);
			if (match) {
				try {
					const regex = new RegExp(match[1], match[2] || 'g');
					text = text.replace(regex, right);
				} catch (e) {
					// Невалидная регулярка — Notice на текущем языке + console.
					new Notice(t('errors.regexError', { regex: left }));
					console.error('Rushyfen:', e);
				}
			}
		} else {
			// ─── Plain-режим ────────────────────────────────────────
			// Экранируем все regex-спецсимволы, чтобы строка сматчилась
			// буквально. Набор: . * + ? ^ $ { } ( ) | [ ] \ — полный,
			// без пропусков (частая ошибка — забыть `]`).
			const regex = new RegExp(left.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
			text = text.replace(regex, right);
		}
	}

	return { text, count: text !== original ? 1 : 0 };
};
