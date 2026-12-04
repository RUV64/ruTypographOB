/**
 * Модалка управления «своими ё-словами» (релиз 3.0, §4).
 *
 * Показывает список пар `е-форма -> ё-форма` с удалением и добавлением.
 * Не хранит состояние: читает/пишет через переданные getText/setText.
 */
import { App, Modal, Notice } from 'obsidian';
import { t } from '../i18n';
import { listYoWords, removeYoWord, toYoRule } from '../yo-words';

export class YoWordsModal extends Modal {
	constructor(
		app: App,
		private getText: () => string,
		private setText: (text: string) => void
	) {
		super(app);
	}

	onOpen(): void {
		this.render();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-yo-words');

		contentEl.createEl('h2', { text: t('yoWords.title') });
		contentEl.createEl('p', { cls: 'setting-item-description', text: t('yoWords.desc') });

		const lines = listYoWords(this.getText());
		if (lines.length === 0) {
			contentEl.createEl('p', { text: t('yoWords.empty') });
		} else {
			const list = contentEl.createEl('ul', { cls: 'rutypograph-yo-words-list' });
			for (const line of lines) {
				const item = list.createEl('li');
				item.createSpan({ text: line });
				const del = item.createEl('button', { cls: 'rutypograph-yo-words-del', text: '✕' });
				del.setAttribute('aria-label', t('yoWords.delete'));
				del.addEventListener('click', () => this.update(removeYoWord(this.getText(), line)));
			}
		}

		const row = contentEl.createDiv({ cls: 'rutypograph-yo-words-add' });
		const input = row.createEl('input', { type: 'text', placeholder: t('yoWords.addPlaceholder') });
		const add = row.createEl('button', { cls: 'mod-cta', text: t('yoWords.add') });
		add.addEventListener('click', () => this.addWord(input));
		input.addEventListener('keydown', (evt) => {
			if (evt.key === 'Enter') { evt.preventDefault(); this.addWord(input); }
		});

		const btnRow = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const close = btnRow.createEl('button', { text: t('yoWords.close') });
		close.addEventListener('click', () => this.close());
	}

	private addWord(input: HTMLInputElement): void {
		const raw = input.value.trim();
		if (!raw) return;
		const rule = raw.includes('->') ? raw : toYoRule(raw);
		if (!rule) {
			new Notice(t('notices.yoWordNoYo'));
			return;
		}
		const exists = listYoWords(this.getText()).some((line) => line.toLowerCase() === rule.toLowerCase());
		if (exists) {
			new Notice(t('notices.yoWordExists'));
			return;
		}
		const current = this.getText().trim();
		this.update(current ? `${current}\n${rule}` : rule);
		input.value = '';
	}

	private update(text: string): void {
		this.setText(text);
		this.render();
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
