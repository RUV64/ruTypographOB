import { App, Editor, Notice } from 'obsidian';
import type Hypher from 'hypher';
import type { RushyfenSettings, YoDictionaryStatus } from './types';
import { protect } from './protect';
import { toUnicode, fromUnicode } from './format';
import { replaceEditorContent } from './editor';
import { applyPipeline } from './transforms';
import { PreviewModal } from './preview-modal';
import { ConfirmModal } from './confirm-modal';
import { addSoftHyphens } from './transforms/hyphens';

export interface TypographerHost {
	app: App;
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: Record<string, string>;
	yoStatus: YoDictionaryStatus;
	saveSettings(): Promise<void>;
}

/** Режимы для четырёх команд. */
export type TypographyMode =
	| 'hyphens-only'      // только мягкие переносы (без остальных правил)
	| 'full'              // полный пайплайн (все включённые правила)
	| 'typography-only';  // всё, кроме мягких переносов

function runPipeline(
	host: TypographerHost,
	targetText: string,
	mode: TypographyMode
): { text: string; stats: import('./types').StatEntry[] } {
	const { masked, restore } = protect(
		targetText,
		host.settings.customReplacements || ''
	);
	let text = toUnicode(masked);

	// Корректируем настройки в памяти в зависимости от режима.
	// Не сохраняем — это временное переопределение на один вызов.
	const effectiveSettings: RushyfenSettings = { ...host.settings };
	if (mode === 'hyphens-only') {
		for (const k of Object.keys(effectiveSettings) as (keyof RushyfenSettings)[]) {
			if (typeof effectiveSettings[k] === 'boolean' && k !== 'enableSoftHyphens') {
				(effectiveSettings as unknown as Record<string, boolean>)[k] = false;
			}
		}
		effectiveSettings.enableSoftHyphens = true;
	} else if (mode === 'typography-only') {
		effectiveSettings.enableSoftHyphens = false;
	}

	const { text: transformed, stats } = applyPipeline(text, {
		settings: effectiveSettings,
		hypher: host.hypher,
		yoDictionary: host.yoDictionary
	});
	text = fromUnicode(transformed, host.settings.useUnicodeEntities);
	text = restore(text);
	return { text, stats };
}

/**
 * Применяет типографику в выбранном режиме.
 * Превью-модалка предлагается только для full/typography-only — для
 * hyphens-only она избыточна (счётчик будет крошечный).
 */
export function applyTypography(host: TypographerHost, editor: Editor, mode: TypographyMode): void {
	const selection = editor.getSelection();
	const isSelection = selection.length > 0;
	const targetText = isSelection ? selection : editor.getValue();
	const cursor = editor.getCursor();

	// A11: если включён ёфикатор, но словарь пуст и нет customReplacements
	// с ё-словами — предупредим один раз.
	if (
		mode !== 'hyphens-only' &&
		host.settings.enableYo &&
		Object.keys(host.yoDictionary).length === 0 &&
		!/(^|\n)\s*[^#!\n|]*[ёЁ]/.test(host.settings.customReplacements || '')
	) {
		new Notice('ruTypographOB: ёфикатор включён, но словарь не загружен. Добавьте data/yo.json или выключите ёфикатор.', 6000);
	}

	const { text, stats } = runPipeline(host, targetText, mode);

	if (text === targetText) {
		new Notice('ruTypographOB: Изменений не найдено.');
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
		new Notice(`ruTypographOB: применено замен — ${total}.`);
	};

	const skipPreview =
		!host.settings.showPreview ||
		mode === 'hyphens-only';

	if (skipPreview) {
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
		new Notice('ruTypographOB: Типографских символов не найдено.');
		return;
	}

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
			new Notice(`ruTypographOB: удалено ${removed} символов.`);
		}
	).open();
}

function countRemoved(text: string): number {
	let n = 0;
	n += (text.match(/&nbsp;/gi) ?? []).length;
	n += (text.match(/&shy;/gi) ?? []).length;
	n += (text.match(/\u00A0/g) ?? []).length;
	n += (text.match(/\u00AD/g) ?? []).length;
	return n;
}

/** Реэкспорт для использования в main.ts без глубоких импортов. */
export { addSoftHyphens };
