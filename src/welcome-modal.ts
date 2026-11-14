/**
 * Welcome-модалка при первом запуске.
 *
 * Показывается один раз — до тех пор, пока settings.welcomeShown === false.
 * После закрытия (любая кнопка) — welcomeShown = true, сохраняется
 * в data.json.
 *
 * Содержит:
 *   • приветствие + краткое описание;
 *   • быстрый старт (3 горячие клавиши);
 *   • важные предупреждения (что защищено, undo, количество правил);
 *   • список пресетов;
 *   • кнопки «Понятно» / «Открыть настройки».
 *
 * Текст — из locales/*.json. Многострочные списки хранятся как строки
 * с \n между пунктами (чтобы не раздувать JSON массивами).
 */
import { App, Modal } from 'obsidian';
import { t } from './i18n';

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

		contentEl.createEl('h2', { text: t('welcome.title') });
		contentEl.createEl('p', { text: t('welcome.intro') });

		// Универсальный хелпер для секции «заголовок + список пунктов».
		// itemsKey — ключ локализации со строкой, в которой пункты
		// разделены \n. Это проще, чем хранить массивы в JSON:
		// JSON с массивами сложнее править руками в локализации.
		const addList = (title: string, itemsKey: string) => {
			contentEl.createEl('h3', { text: title });
			const ul = contentEl.createEl('ul');
			for (const item of t(itemsKey).split('\n')) {
				ul.createEl('li', { text: item });
			}
		};

		addList(t('welcome.quickStartTitle'), 'welcome.quickStartItems');
		addList(t('welcome.importantTitle'), 'welcome.importantItems');
		addList(t('welcome.presetsTitle'), 'welcome.presetsItems');

		// ─── Кнопки ────────────────────────────────────────────────────
		const btnRow = contentEl.createEl('div');
		btnRow.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px';

		const okBtn = btnRow.createEl('button', { text: t('welcome.okButton'), cls: 'mod-cta' });
		okBtn.addEventListener('click', () => {
			this.onCloseAction({});
			this.close();
		});

		const settingsBtn = btnRow.createEl('button', { text: t('welcome.settingsButton') });
		settingsBtn.addEventListener('click', () => {
			this.onCloseAction({ openSettings: true });
			this.close();
		});
	}

	onClose() {
		this.contentEl.empty();
	}
}
