import { Notice } from 'obsidian';
import type { Transform } from '../types';

/**
 * Пользовательские замены. Поддерживаются два разделителя:
 *   `текст|замена` или `текст -> замена`
 *   `/regex/flags|замена` или `/regex/flags -> замена`
 * `!`-правила (защита) обрабатываются в protect.ts и здесь пропускаются.
 */
export const applyCustomReplacements: Transform = (text, ctx) => {
	const original = text;
	const lines = ctx.settings.customReplacements.split('\n');
	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;

		// Приоритет: ` -> ` (длиннее и однозначнее), потом `|` (legacy)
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
			continue;
		}
		if (!left) continue;

		if (left.startsWith('/')) {
			const match = left.match(/^\/(.*)\/([gimsuy]*)$/);
			if (match) {
				try {
					const regex = new RegExp(match[1], match[2] || 'g');
					text = text.replace(regex, right);
				} catch (e) {
					new Notice(`Rushyfen: Ошибка в регулярном выражении: ${left}`);
					console.error('Rushyfen:', e);
				}
			}
		} else {
			const regex = new RegExp(left.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
			text = text.replace(regex, right);
		}
	}
	return { text, count: text !== original ? 1 : 0 };
};
