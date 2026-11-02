import { App, Editor, Notice } from 'obsidian';
import type Hypher from 'hypher';
import type { RushyfenSettings } from './types';
import { protect } from './protect';
import { toUnicode, fromUnicode } from './format';
import { replaceEditorContent } from './editor';
import { applyPipeline } from './transforms';
import { PreviewModal } from './preview-modal';
import { ConfirmModal } from './confirm-modal';

export interface TypographerHost {
	app: App;
	settings: RushyfenSettings;
	hypher: Hypher;
	saveSettings(): Promise<void>;
}

export function applyTypography(host: TypographerHost, editor: Editor): void {
	const selection = editor.getSelection();
	const isSelection = selection.length > 0;
	const targetText = isSelection ? selection : editor.getValue();
	const cursor = editor.getCursor();

	const { masked, restore } = protect(targetText);
	let text = toUnicode(masked);

	const { text: transformed, stats } = applyPipeline(text, {
		settings: host.settings,
		hypher: host.hypher
	});
	text = fromUnicode(transformed, host.settings.useUnicodeEntities);
	text = restore(text);

	if (text === targetText) {
		new Notice('Rushyfen: Изменений не найдено.');
		return;
	}

	const total = stats.reduce((sum, s) => sum + s.count, 0);

	const apply = () => {
		if (isSelection) {
			editor.replaceSelection(text);
		} else {
			replaceEditorContent(editor, text);
			try { editor.setCursor(cursor); } catch { /* поз. могла выйти за границы */ }
		}
		new Notice(`Rushyfen: применено замен — ${total}.`);
	};

	if (!host.settings.showPreview) {
		apply();
		return;
	}

	new PreviewModal(
		host.app,
		targetText,
		text,
		stats,
		isSelection,
		apply,
		async () => {
			host.settings.showPreview = false;
			await host.saveSettings();
		}
	).open();
}

export function removeAllTypography(host: TypographerHost, editor: Editor): void {
	const originalText = editor.getValue();
	const cursor = editor.getCursor();
	let text = originalText;

	text = text.replace(/&nbsp;/gi, ' ');
	text = text.replace(/&shy;/gi, '');
	text = text.replace(/\u00A0/g, ' ');
	text = text.replace(/\u00AD/g, '');

	if (text === originalText) {
		new Notice('Rushyfen: Типографских символов не найдено.');
		return;
	}

	// Считаем, сколько символов будет удалено — для сообщения.
	const removed = countRemoved(originalText);

	new ConfirmModal(
		host.app,
		'Убрать все типографские символы?',
		`Будет удалено ${removed} неразрывных пробелов и мягких переносов ` +
		`(в том числе вставленных вручную). Действие нельзя отменить иначе как через Ctrl+Z.`,
		'Убрать всё',
		() => {
			replaceEditorContent(editor, text);
			try { editor.setCursor(cursor); } catch {}
			new Notice(`Rushyfen: удалено ${removed} символов.`);
		}
	).open();
}

/** Считает, сколько NBSP/SHY/HTML-эквивалентов сейчас в тексте. */
function countRemoved(text: string): number {
	let n = 0;
	n += (text.match(/&nbsp;/gi) ?? []).length;
	n += (text.match(/&shy;/gi) ?? []).length;
	n += (text.match(/\u00A0/g) ?? []).length;
	n += (text.match(/\u00AD/g) ?? []).length;
	return n;
}
