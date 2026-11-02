// ─────────────────────────────────────────────────────────────────────────
// Rushyfen — точка входа плагина.
//
// Вся логика вынесена в src/:
//   src/typography.ts       — оркестрация пайплайна (applyTypography / remove)
//   src/transforms/index.ts — декларативный PIPELINE и его исполнитель
//   src/settings-tab.ts     — UI настроек
//   src/preview-modal.ts    — модалка предпросмотра
//   src/protect.ts          — маскирование кода/math/ссылок/frontmatter
//   src/format.ts           — Unicode ↔ HTML-сущности
// ─────────────────────────────────────────────────────────────────────────

import { Editor, MarkdownView, Plugin } from 'obsidian';
import type { RushyfenSettings } from './src/types';
import type Hypher from 'hypher';
import { DEFAULT_SETTINGS } from './src/defaults';
import { createHypher } from './src/hyphenator';
import { RushyfenSettingTab } from './src/settings-tab';
import { applyTypography, removeAllTypography, TypographerHost } from './src/typography';

export default class RushyfenPlugin extends Plugin implements TypographerHost {
	settings: RushyfenSettings;
	hypher: Hypher;

	async onload() {
		await this.loadSettings();
		this.hypher = createHypher();

		this.addCommand({
			id: 'apply-typography',
			name: 'Применить типографику к заметке',
			hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'T' }],
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				applyTypography(this, editor);
			}
		});

		this.addCommand({
			id: 'remove-all-typography',
			name: 'Убрать все типографские символы',
			hotkeys: [{ modifiers: ['Mod', 'Shift', 'Alt'], key: 'T' }],
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				removeAllTypography(this, editor);
			}
		});

		this.addSettingTab(new RushyfenSettingTab(this.app, this));
	}

	onunload() {}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
