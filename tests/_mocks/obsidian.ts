/**
 * Минимальный мок Obsidian API для unit-тестов.
 * Не тестируем UI (модалки, вкладки) — только чистую логику.
 */
import { vi } from 'vitest';

export class Notice {
	static instances: Notice[] = [];
	constructor(public message: string, public timeout?: number) {
		Notice.instances.push(this);
	}
	static clear() { Notice.instances = []; }
}

export class Component {
	registerEvent = vi.fn();
}

export class Plugin extends Component {
	app: App;
	manifest = { id: 'test-plugin', dir: 'test-plugin' };
	constructor(app: App) { super(); this.app = app; }
	async loadData() { return null; }
	async saveData(_: unknown) {}
	addCommand = vi.fn();
	addSettingTab = vi.fn();
}

export class PluginSettingTab {
	app: App;
	plugin: Plugin;
	containerEl: HTMLElement = document.createElement('div') as any;
	constructor(app: App, plugin: Plugin) { this.app = app; this.plugin = plugin; }
}

export class Setting {
	constructor(public el: HTMLElement) {}
	setName = vi.fn().mockReturnThis();
	setDesc = vi.fn().mockReturnThis();
	addToggle = vi.fn().mockReturnThis();
	addSlider = vi.fn().mockReturnThis();
	addText = vi.fn().mockReturnThis();
	addTextArea = vi.fn().mockReturnThis();
	addButton = vi.fn().mockReturnThis();
}

export class Modal {
	app: App;
	contentEl: HTMLElement = document.createElement('div') as any;
	constructor(app: App) { this.app = app; }
	open() {}
	close() {}
}

export interface App {
	vault: any;
}

export function normalizePath(p: string): string { return p; }

export class TFile { path = ''; }
export class TAbstractFile { path = ''; }
