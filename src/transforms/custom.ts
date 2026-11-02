import { Notice } from 'obsidian';
import type { Transform } from '../types';

/**
 * Пользовательские замены из настроек.
 *
 * Формат строк:
 *   #комментарий                    — игнорируется
 *   /регулярка/флаги|замена         — regex-режим
 *   обычный_текст|замена            — plain-режим
 *
 * count = 1, если были изменения (точный подсчёт по правилам не оправдан
 * сложностью — replace() не отдаёт счётчик).
 */
export const applyCustomReplacements: Transform = (text, ctx) => {
	const original = text;
	const lines = ctx.settings.customReplacements.split('\n');
	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;

		if (trimmed.startsWith('/') && trimmed.includes('|')) {
			const parts = trimmed.split('|');
			const regexPart = parts[0];
			const replacePart = parts.slice(1).join('|');
			const match = regexPart.match(/^\/(.*)\/([gimsuy]*)$/);
			if (match) {
				try {
					const regex = new RegExp(match[1], match[2] || 'g');
					text = text.replace(regex, replacePart);
				} catch (e) {
					new Notice(`Rushyfen: Ошибка в регулярном выражении: ${regexPart}`);
					console.error('Rushyfen:', e);
				}
			}
		} else if (trimmed.includes('|')) {
			const [search, replace] = trimmed.split('|');
			if (search) {
				const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
				text = text.replace(regex, replace);
			}
		}
	}
	return { text, count: text !== original ? 1 : 0 };
};
