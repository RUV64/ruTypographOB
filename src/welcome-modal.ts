import { App, Modal } from 'obsidian';

export class WelcomeModal extends Modal {
	constructor(
		app: App,
		private onCloseAction: (opts: { openSettings?: boolean }) => void
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();

		contentEl.createEl('h2', { text: '👋 Добро пожаловать в ruTypographOB' });
		contentEl.createEl('p', {
			text: 'Плагин автоматически расставляет типографику в русском тексте: «ёлочки», неразрывные пробелы, мягкие переносы, тире, числа, валюту и многое другое.'
		});

		contentEl.createEl('h3', { text: 'Быстрый старт' });
		const ul = contentEl.createEl('ul');
		ul.createEl('li', { text: 'Ctrl/Cmd+Shift+T — применить типографику к заметке или выделению' });
		ul.createEl('li', { text: 'Ctrl/Cmd+Shift+Alt+T — мягкие переносы + типографика' });
		ul.createEl('li', { text: 'Ctrl/Cmd+Alt+T — вкл/выкл live-режим (автоприменение при вводе)' });

		contentEl.createEl('h3', { text: 'Что важно знать' });
		const ul2 = contentEl.createEl('ul');
		ul2.createEl('li', { text: 'Код, формулы, ссылки, frontmatter, callouts, Templater — защищены' });
		ul2.createEl('li', { text: 'Undo (Ctrl+Z) откатывает применение одним шагом' });
		ul2.createEl('li', { text: '30+ правил в 7 группах, 4 пресета настроек' });

		contentEl.createEl('h3', { text: 'Пресеты' });
		const ul3 = contentEl.createEl('ul');
		ul3.createEl('li', { text: 'Строгая — все правила' });
		ul3.createEl('li', { text: 'Мягкая — только безопасные' });
		ul3.createEl('li', { text: 'Издательская — для вёрстки (без переносов)' });
		ul3.createEl('li', { text: 'Только переносы — без остальных правил' });

		const btnRow = contentEl.createEl('div');
		btnRow.style.display = 'flex';
		btnRow.style.gap = '8px';
		btnRow.style.justifyContent = 'flex-end';
		btnRow.style.marginTop = '16px';

		const okBtn = btnRow.createEl('button', { text: 'Понятно', cls: 'mod-cta' });
		okBtn.addEventListener('click', () => {
			this.onCloseAction({});
			this.close();
		});

		const settingsBtn = btnRow.createEl('button', { text: 'Открыть настройки' });
		settingsBtn.addEventListener('click', () => {
			this.onCloseAction({ openSettings: true });
			this.close();
		});
	}

	onClose() {
		this.contentEl.empty();
	}
}
