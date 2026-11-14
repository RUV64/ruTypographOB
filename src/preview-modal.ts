/**
 * Модалка предпросмотра перед применением.
 *
 * Показывает:
 *   • счётчик замен (сумма по всем правилам) в заголовке;
 *   • таблицу «правило → количество» (stats);
 *   • side-by-side diff изменённых строк (было / стало);
 *   • чекбокс «Больше не показывать» (пишет showPreview=false);
 *   • кнопки «Применить» / «Отмена».
 *
 * NBSP и SHY невидимы в обычном тексте — для diff они отображаются
 * как ␣ и ¬ соответственно. Без этого пользователь не понимает,
 * почему строка считается «изменённой», хотя визуально она такая же.
 */
import { App, Modal } from 'obsidian';
import type { StatEntry } from './types';
import { t } from './i18n';

export class PreviewModal extends Modal {
	constructor(
		app: App,
		private original: string,        // текст до применения
		private result: string,          // текст после пайплайна
		private stats: StatEntry[],      // [{name, count}, ...]
		private isSelection: boolean,    // применяем к выделению?
		private onApply: () => void,     // вызывается при «Применить»
		private onDisablePreview: () => void  // вызывается при чекбоксе
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		// ─── Заголовок со счётчиком ────────────────────────────────────
		const total = this.stats.reduce((sum, s) => sum + s.count, 0);
		const context = this.isSelection
			? t('preview.contextSelection')
			: t('preview.contextAll');
		contentEl.createEl('h2', { text: t('preview.title', { context, total }) });

		// ─── Таблица по правилам ───────────────────────────────────────
		if (this.stats.length > 0) {
			contentEl.createEl('h3', { text: t('preview.changesByRule') });
			const ul = contentEl.createEl('ul');
			for (const { name, count } of this.stats) {
				ul.createEl('li', { text: `${name}: ${count}` });
			}
		}

		// ─── Diff по строкам ───────────────────────────────────────────
		// Простой построчный diff: сравниваем построчно, показываем
		// только изменённые. Не LCS-диф (как в git) — для превью хватает.
		const origLines = this.original.split('\n');
		const newLines = this.result.split('\n');
		const maxLines = Math.max(origLines.length, newLines.length);
		const changes: { no: number; before: string; after: string }[] = [];

		for (let i = 0; i < maxLines; i++) {
			const b = origLines[i] ?? '';
			const a = newLines[i] ?? '';
			if (b !== a) changes.push({ no: i + 1, before: b, after: a });
		}

		if (changes.length > 0) {
			contentEl.createEl('h3', { text: t('preview.changedLines') });

			// Заголовки колонок.
			const header = contentEl.createEl('div');
			header.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:4px;font-weight:bold;opacity:0.7';
			header.createEl('div', { text: t('preview.columnBefore') });
			header.createEl('div', { text: t('preview.columnAfter') });

			// Ограничение: показываем первые 20 изменённых строк.
			// На заметке в 1000 строк изменений может быть слишком много —
			// модалка перестанет быть читаемой.
			const MAX_SHOW = 20;
			for (const change of changes.slice(0, MAX_SHOW)) {
				const row = contentEl.createEl('div');
				row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:6px;font-size:0.9em';

				// Левая колонка — «было» (красный фон, левая граница).
				const left = row.createEl('div');
				left.style.cssText = 'padding:4px;background:rgba(255,80,80,0.08);border-left:2px solid var(--text-error);white-space:pre-wrap;word-break:break-word;color:var(--text-error)';
				left.textContent = `− ${this.escapeVisible(change.before)}`;

				// Правая колонка — «стало» (зелёный фон).
				const right = row.createEl('div');
				right.style.cssText = 'padding:4px;background:rgba(80,200,80,0.08);border-left:2px solid var(--text-success);white-space:pre-wrap;word-break:break-word;color:var(--text-success)';
				right.textContent = `+ ${this.escapeVisible(change.after)}`;
			}

			if (changes.length > MAX_SHOW) {
				contentEl.createEl('div', {
					text: t('preview.moreLines', { n: changes.length - MAX_SHOW })
				});
			}

			// Легенда для ␣ и ¬ — иначе пользователь не поймёт, что это.
			contentEl.createEl('p', { text: t('preview.legend') });
		}

		// ─── Кнопки ────────────────────────────────────────────────────
		const btnRow = contentEl.createEl('div');
		btnRow.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px';

		const applyBtn = btnRow.createEl('button', { text: t('preview.apply'), cls: 'mod-cta' });
		applyBtn.addEventListener('click', () => {
			this.onApply();
			this.close();
		});

		const cancelBtn = btnRow.createEl('button', { text: t('preview.cancel') });
		cancelBtn.addEventListener('click', () => this.close());

		// ─── Чекбокс «Больше не показывать» ────────────────────────────
		// Уникальный id на случай нескольких модалок (хотя одновременно
		// может быть только одна — перестраховка).
		const disableRow = contentEl.createEl('div');
		disableRow.style.marginTop = '12px';
		const checkboxId = `rutypograph-disable-preview-${Date.now()}`;
		const checkbox = disableRow.createEl('input', { type: 'checkbox' });
		checkbox.id = checkboxId;
		checkbox.addEventListener('change', () => {
			if (checkbox.checked) this.onDisablePreview();
		});
		disableRow.createEl('label', {
			text: t('preview.dontShowAgain'),
			attr: { for: checkboxId }
		});
	}

	onClose() {
		this.contentEl.empty();
	}

	/**
	 * Визуализация невидимых символов.
	 *   \u00A0 → ␣ (символ «открытый прямоугольник» U+2423)
	 *   \u00AD → ¬ (символ «not sign» U+00AC)
	 *
	 * Замены только для отображения — оригинальный текст не меняется.
	 */
	private escapeVisible(text: string): string {
		return text.replace(/\u00A0/g, '␣').replace(/\u00AD/g, '¬');
	}
}
