/**
 * Модалка управления именованными профилями (релиз 3.4, §3).
 *
 * Показывает список профилей с удалением и добавлением нового — из ТЕКУЩИХ
 * настроек плагина. Не хранит состояние: читает/пишет JSON через getText/setText.
 */
import { App, Modal, Notice } from 'obsidian';
import { t } from '../i18n';
import { addProfile, listProfileNames, removeProfile, profileSnapshot } from '../profiles';
import type { RushyfenSettings } from '../types';

export class ProfilesModal extends Modal {
	constructor(
		app: App,
		private getText: () => string,
		private setText: (text: string) => void,
		private currentSettings: () => RushyfenSettings,
		private afterChange: () => void = () => {}
	) {
		super(app);
	}

	onOpen(): void {
		this.render();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-profiles');

		contentEl.createEl('h2', { text: t('profiles.title') });
		contentEl.createEl('p', { cls: 'setting-item-description', text: t('profiles.desc') });

		const names = listProfileNames(this.getText());
		if (names.length === 0) {
			contentEl.createEl('p', { text: t('profiles.empty') });
		} else {
			const list = contentEl.createEl('ul', { cls: 'rutypograph-profiles-list' });
			for (const name of names) {
				const item = list.createEl('li');
				item.createSpan({ text: name });
				const del = item.createEl('button', { cls: 'rutypograph-profiles-del', text: '✕' });
				del.setAttribute('aria-label', t('profiles.delete'));
				del.addEventListener('click', () => this.update(removeProfile(this.getText(), name)));
			}
		}

		const row = contentEl.createDiv({ cls: 'rutypograph-profiles-add' });
		const input = row.createEl('input', { type: 'text', placeholder: t('profiles.addPlaceholder') });
		const add = row.createEl('button', { cls: 'mod-cta', text: t('profiles.add') });
		add.addEventListener('click', () => this.addProfile(input));
		input.addEventListener('keydown', (evt) => {
			if (evt.key === 'Enter') { evt.preventDefault(); this.addProfile(input); }
		});

		const btnRow = contentEl.createDiv({ cls: 'rutypograph-btn-row' });
		const close = btnRow.createEl('button', { text: t('profiles.close') });
		close.addEventListener('click', () => this.close());
	}

	private addProfile(input: HTMLInputElement): void {
		const next = addProfile(this.getText(), input.value, profileSnapshot(this.currentSettings()));
		if (next === null) {
			new Notice(t('profiles.duplicate'));
			return;
		}
		input.value = '';
		this.update(next);
		new Notice(t('profiles.added'));
	}

	private update(json: string): void {
		this.setText(json);
		this.afterChange();
		this.render();
	}
}
