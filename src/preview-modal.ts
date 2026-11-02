import { App, Modal } from 'obsidian';
import type { StatEntry } from './types';

/**
 * Модалка предпросмотра. Показывает:
 *   • заголовок с указанием контекста (вся заметка / выделение);
 *   • счётчик по правилам (stats);
 *   • построчный diff изменённых строк (до MAX_SHOW);
 *   • NBSP/SHY как ␣/¬ — иначе их не видно;
 *   • кнопки «Применить» / «Отмена» и чекбокс «Больше не показывать».
 */
export class PreviewModal extends Modal {
	constructor(
		app: App,
		private original: string,
		private result: string,
		private stats: StatEntry[],
		private isSelection: boolean,
		private onApply: () => void,
		private onDisablePreview: () => void
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', {
			text: this.isSelection
				? 'Предпросмотр типографики (выделение)'
				: 'Предпросмотр типографики (вся заметка)'
		});

		if (this.stats.length > 0) {
			contentEl.createEl('h3', { text: 'Изменения по правилам' });
			const ul = contentEl.createEl('ul');
			for (const { name, count } of this.stats) {
				ul.createEl('li', { text: `${name}: ${count}` });
			}
		}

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
			contentEl.createEl('h3', { text: 'Изменённые строки' });
			const MAX_SHOW = 20;
			for (const change of changes.slice(0, MAX_SHOW)) {
				const row = contentEl.createEl('div', { cls: 'rushyfen-diff-row' });
				row.createEl('div', { text: `Строка ${change.no}:`, cls: 'rushyfen-diff-line-no' });
				const before = row.createEl('div', { text: `− ${this.escapeVisible(change.before)}` });
				before.style.color = 'var(--text-error)';
				const after = row.createEl('div', { text: `+ ${this.escapeVisible(change.after)}` });
				after.style.color = 'var(--text-success)';
			}
			if (changes.length > MAX_SHOW) {
				contentEl.createEl('div', {
					text: `…и ещё ${changes.length - MAX_SHOW} изменённых строк`,
					cls: 'rushyfen-diff-more'
				});
			}
			contentEl.createEl('p', {
				text: '␣ = неразрывный пробел (NBSP), ¬ = мягкий перенос (SHY)',
				cls: 'rushyfen-diff-legend'
			});
		}

		const btnRow = contentEl.createEl('div', { cls: 'rushyfen-buttons' });
		btnRow.style.display = 'flex';
		btnRow.style.gap = '8px';
		btnRow.style.justifyContent = 'flex-end';
		btnRow.style.marginTop = '16px';

		const applyBtn = btnRow.createEl('button', { text: 'Применить', cls: 'mod-cta' });
		applyBtn.addEventListener('click', () => {
			this.onApply();
			this.close();
		});

		const cancelBtn = btnRow.createEl('button', { text: 'Отмена' });
		cancelBtn.addEventListener('click', () => this.close());

		const disableRow = contentEl.createEl('div', { cls: 'rushyfen-disable-preview' });
		disableRow.style.marginTop = '12px';
		const checkboxId = `rushyfen-disable-preview-${Date.now()}`;
		const checkbox = disableRow.createEl('input', { type: 'checkbox' });
		checkbox.id = checkboxId;
		checkbox.addEventListener('change', () => {
			if (checkbox.checked) this.onDisablePreview();
		});
		disableRow.createEl('label', { text: ' Больше не показывать', attr: { for: checkboxId } });
	}

	onClose() {
		this.contentEl.empty();
	}

	private escapeVisible(text: string): string {
		return text
			.replace(/\u00A0/g, '␣')
			.replace(/\u00AD/g, '¬');
	}
}
