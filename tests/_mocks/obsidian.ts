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
	async saveData() {}
	addCommand = vi.fn();
	addSettingTab = vi.fn();
}

export class PluginSettingTab {
	app: App;
	plugin: Plugin;
	containerEl: MockElement = new MockElement('div');
	constructor(app: App, plugin: Plugin) { this.app = app; this.plugin = plugin; }
	update() {}
}

/**
 * Цепочка контрола (dropdown/toggle/textArea). Возвращает сам себя,
 * чтобы `dd.addOption(...).setValue(...).onChange(...)` работал в моках.
 */
function controlChain() {
	const control: Record<string, any> = {
		onChangeCallbacks: [] as Array<(value: any) => void>,
		onClickCallbacks: [] as Array<() => void>
	};
	control.addOption = () => control;
	control.addOptions = () => control;
	control.setValue = () => control;
	control.setLimits = () => control;
	control.setDynamicTooltip = () => control;
	control.setPlaceholder = () => control;
	control.setButtonText = () => control;
	control.setCta = () => control;
	if (requireApiVersion('1.13.0')) control.setDestructive = () => control;
	control.setWarning = () => control;
	control.setIcon = () => control;
	control.setTooltip = () => control;
	control.setDisabled = () => control;
	control.extraSettingsEl = new MockElement('div');
	control.inputEl = new MockElement('textarea');
	// В реальном Obsidian колбэк вызывается при действии пользователя,
	// а не при регистрации контрола.
	control.onChange = (cb: (value: any) => void) => {
		control.onChangeCallbacks.push(cb);
		return control;
	};
	control.onClick = (cb: () => void) => {
		control.onClickCallbacks.push(cb);
		return control;
	};
	return control;
}

export class Setting {
	static created: Setting[] = [];
	controlEl: MockElement = new MockElement('div');
	settingEl: MockElement = new MockElement('div');
	controls: Record<string, any>[] = [];

	constructor(public el: HTMLElement) {
		Setting.created.push(this);
		const parent = el as unknown as MockElement;
		parent.appendChild(this.settingEl);
		parent.appendChild(this.controlEl);
	}
	setName = vi.fn((name: string) => {
		this.settingEl.createDiv({ cls: 'setting-item-name', text: name });
		return this;
	});
	setDesc = vi.fn((desc: any) => {
		const box = this.settingEl.createDiv({ cls: 'setting-item-description' });
		if (typeof desc === 'string') box.textContent = desc;
		else if (desc && Array.isArray(desc.children)) {
			for (const child of desc.children) box.appendChild(child);
		}
		return this;
	});
	setHeading = vi.fn(() => {
		this.settingEl.addClass('setting-item-heading');
		return this;
	});
	setClass = vi.fn().mockReturnThis();
	setTooltip = vi.fn().mockReturnThis();
	setDisabled = vi.fn().mockReturnThis();
	private addControl(cb: (control: any) => void): this {
		const control = controlChain();
		this.controls.push(control);
		cb(control);
		return this;
	}
	addToggle = (cb: (control: any) => void): this => this.addControl(cb);
	addDropdown = (cb: (control: any) => void): this => this.addControl(cb);
	addSlider = (cb: (control: any) => void): this => this.addControl(cb);
	addText = (cb: (control: any) => void): this => this.addControl(cb);
	addTextArea = (cb: (control: any) => void): this => this.addControl(cb);
	addButton = (cb: (control: any) => void): this => this.addControl(cb);
	addExtraButton = (cb: (control: any) => void): this => this.addControl(cb);
}

/** Мок глобального createFragment из Obsidian. */
export function createFragment(cb: (frag: MockElement) => void): MockElement {
	const frag = new MockElement('#fragment');
	cb(frag);
	return frag;
}

/** Мок requireApiVersion: по умолчанию эмулируем Obsidian 1.13+. */
export const requireApiVersion = vi.fn((_version: string) => true);

export class Modal {
	app: App;
	contentEl: MockElement = new MockElement();
	modalEl: MockElement = new MockElement();
	scope = { register: vi.fn() };
	constructor(app: App) { this.app = app; }
	open() { this.onOpen(); }
	close() { this.onClose(); }
	onOpen() {}
	onClose() {}
}

export interface App {
	vault: any;
}

export function normalizePath(p: string): string { return p; }

/** Мок Obsidian getLanguage(): тесты задают возвращаемое значение. */
export const getLanguage = vi.fn(() => 'en');

/** Мок сетевого запроса Obsidian: тесты подменяют реализацию. */
export const requestUrl = vi.fn();

/** Мок Platform: пакетная обработка тестируется в десктоп-режиме. */
export const Platform = {
	isDesktop: true,
	isDesktopApp: true,
	isMobile: false,
	isMobileApp: false
};

export class TAbstractFile { path = ''; }
export class TFile extends TAbstractFile { extension = ''; }
export class TFolder extends TAbstractFile {
	name = '';
	children: TAbstractFile[] = [];
}

/**
 * Мок HTMLElement с достаточной эмуляцией для модалок.
 * Реальный Obsidian использует HTMLElement, но в Node.js его нет.
 */
class MockElement {
	tagName: string;
	textContent = '';
	children: MockElement[] = [];
	style: Record<string, string> = {};
	dataset: Record<string, string> = {};
	classList: { add: (...c: string[]) => void; remove: (...c: string[]) => void; contains: (c: string) => boolean };
	private attrs: Record<string, string> = {};
	private listeners: Record<string, Array<(...args: any[]) => void>> = {};
	parentElement: MockElement | null = null;

	constructor(tag = 'div') {
		this.tagName = tag.toLowerCase();
		this.classList = {
			add: (...c: string[]) => { this.addClass(...c); },
			remove: (...c: string[]) => { this.setAttr('_class', this.classNames().filter((n) => !c.includes(n)).join(' ')); },
			contains: (c: string) => this.classNames().includes(c)
		};
	}

	private classNames(): string[] {
		return (this.attrs['_class'] ?? '').split(/\s+/).filter(Boolean);
	}

	private setAttr(key: string, value: string): void {
		if (value) this.attrs[key] = value;
		else delete this.attrs[key];
	}

	closest(selector: string): MockElement | null {
		const cls = selector.startsWith('.') ? selector.slice(1) : null;
		if (cls ? this.classList.contains(cls) : this.tagName === selector) return this;
		return this.parentElement ? this.parentElement.closest(selector) : null;
	}

	contains(other: MockElement): boolean {
		if (other === this) return true;
		return other.parentElement ? this.contains(other.parentElement) : false;
	}

	querySelector(selector: string): MockElement | null {
		const cls = selector.startsWith('.') ? selector.slice(1) : null;
		const walk = (node: MockElement): MockElement | null => {
			for (const child of node.children) {
				if (cls ? child.classList.contains(cls) : child.tagName === selector) return child;
				const found = walk(child);
				if (found) return found;
			}
			return null;
		};
		return walk(this);
	}

	createEl(tag: string, opts?: { text?: string; cls?: string; href?: string; type?: string; placeholder?: string; attr?: Record<string, string> }): MockElement {
		const el = new MockElement(tag);
		el.parentElement = this;
		if (opts?.text) el.textContent = opts.text;
		if (opts?.cls) el.attrs['_class'] = opts.cls;
		if (opts?.href) el.attrs['href'] = opts.href;
		if (opts?.type) el.attrs['type'] = opts.type;
		if (opts?.placeholder) el.attrs['placeholder'] = opts.placeholder;
		if (opts?.attr) for (const [k, v] of Object.entries(opts.attr)) el.attrs[k] = v;
		this.children.push(el);
		return el;
	}

	createSpan(opts?: { text?: string; cls?: string }): MockElement {
		return this.createEl('span', opts);
	}

	createDiv(opts?: { text?: string; cls?: string }): MockElement {
		return this.createEl('div', opts);
	}

	empty(): void {
		for (const child of this.children) child.parentElement = null;
		this.children = [];
		this.textContent = '';
	}

	setText(value: string): void { this.textContent = value; }
	appendText(text: string): void { this.textContent += text; }
	append(child: MockElement): void { this.appendChild(child); }

	setAttribute(k: string, v: string): void { this.attrs[k] = v; }
	getAttribute(k: string): string | null { return this.attrs[k] ?? null; }
	addClass(...classes: string[]): void {
		this.setAttr('_class', [...new Set([...this.classNames(), ...classes])].join(' '));
	}
	toggleClass(c: string, force: boolean): void {
		const names = this.classNames().filter((n) => n !== c);
		if (force) names.push(c);
		this.setAttr('_class', names.join(' '));
	}
	remove(): void { /* noop */ }
	focus(): void { /* noop */ }
	scrollIntoView(): void { /* noop */ }

	addEventListener(evt: string, cb: (...args: any[]) => void): void {
		(this.listeners[evt] ??= []).push(cb);
	}

	click(): void {
		for (const cb of this.listeners['click'] ?? []) cb();
	}

	/** Вызвать зарегистрированные обработчики события (для keydown и т.п.). */
	dispatch(evt: string, ...args: any[]): void {
		for (const cb of this.listeners[evt] ?? []) cb(...args);
	}

	appendChild(child: MockElement): void {
		child.parentElement = this;
		this.children.push(child);
	}
}


