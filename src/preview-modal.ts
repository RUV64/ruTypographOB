/**
 * Модалка предпросмотра (RFC 0001, Фаза 3b).
 *
 * Возможности:
 *   • построчный diff (LCS) с контекстом и сворачиванием неизменённых строк;
 *   • пословная подсветка изменений внутри строки;
 *   • навигация «предыдущее/следующее изменение», клавиши n/p, Esc, Enter;
 *   • переключатели «только изменённые» и «показывать невидимые» (NBSP/SHY);
 *   • копирование результата; ограничение по числу строк + «показать все»;
 *   • доступность: aria-live для счётчика, фокус на панели навигации.
 *
 * Невидимые символы: NBSP → ␣, SHY → ¬ (только отображение).
 */
import { App, Modal, Notice } from 'obsidian';
import type { StatEntry } from './types';
import { t } from './i18n';
import { changedRowIndexes, diffLines, withContext, type DiffRow, type DiffViewRow, type Segment } from './preview/diff';
import { visualizeInvisibles } from './visible';

const ROW_LIMIT = 200;
const CONTEXT = 2;

export interface PreviewRuleOption {
	id: string;
	name: string;
}

export interface PreviewOptions {
	/** Правила для интерактивного включения/выключения. */
	rules?: PreviewRuleOption[];
	/** Пересчёт результата при изменении набора правил (opt-in). */
	recompute?: (disabled: ReadonlySet<string>) => { text: string; stats: StatEntry[] };
}

export class PreviewModal extends Modal {
	private rows: DiffRow[] = [];
	private viewRows: DiffViewRow[] = [];
	private onlyChanged = false;
	private showInvisible = true;
	private showAll = false;
	private currentChange = -1;

	constructor(
		app: App,
		private original: string,
		private result: string,
		private stats: StatEntry[],
		private isSelection: boolean,
		private onApply: () => void,
		private onDisablePreview: () => void,
		private options: PreviewOptions = {}
	) {
		super(app);
	}

	private disabledRules = new Set<string>();

	onOpen(): void {
		this.rows = diffLines(this.original, this.result);
		// Клавиатурные клавиши регистраются один раз на открытие модалки,
		// а не на каждый перерисовывающий render() (иначе обработчики клонятся).
		this.scope.register([], 'n', (evt) => { evt.preventDefault(); this.goToChange(1); });
		this.scope.register([], 'p', (evt) => { evt.preventDefault(); this.goToChange(-1); });
		this.scope.register([], 'Enter', (evt) => { evt.preventDefault(); this.apply(); });
		this.render();
	}

	onClose(): void {
		this.contentEl.empty();
	}

	// ─── Отрисовка ────────────────────────────────────────────────────

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('rutypograph-preview');

		const total = this.stats.reduce((sum, s) => sum + s.count, 0);
		const context = this.isSelection ? t('preview.contextSelection') : t('preview.contextAll');

		const header = contentEl.createEl('h2', { text: t('preview.title', { context, total }) });
		header.setAttribute('aria-live', 'polite');

		// Diff — первое, что видит пользователь. Статистика и правила свёрнуты
		// в <details> и идут ниже: на узких экранах не должно быть длинной
		// предварительной простыни перед собственно изменениями.
		this.renderToolbar(contentEl);
		this.renderDiff(contentEl);
		this.renderStats(contentEl);
		this.renderRules(contentEl);
		this.renderFooter(contentEl);
	}

	/** Свёрнутая секция с краткой сводкой в заголовке. */
	private collapsibleSection(parent: HTMLElement, summary: string): HTMLElement {
		const details = parent.createEl('details', { cls: 'rutypograph-preview-details' });
		details.createEl('summary', { text: summary });
		return details;
	}

	private renderStats(parent: HTMLElement): void {
		if (this.stats.length === 0) return;
		const details = this.collapsibleSection(parent, `${t('preview.changesByRule')} (${this.stats.length})`);
		const ul = details.createEl('ul');
		for (const { name, count } of this.stats) {
			ul.createEl('li', { text: `${name}: ${count}` });
		}
	}

	private renderRules(parent: HTMLElement): void {
		const rules = this.options.rules;
		if (!rules || rules.length === 0 || !this.options.recompute) return;

		const details = this.collapsibleSection(parent, `${t('preview.rules.title')} (${rules.length})`);
		const box = details.createDiv({ cls: 'rutypograph-preview-rules' });
		for (const rule of rules) {
			const label = box.createEl('label', { cls: 'rutypograph-preview-check' });
			const cb = label.createEl('input', { type: 'checkbox' });
			cb.checked = !this.disabledRules.has(rule.id);
			cb.addEventListener('change', () => {
				if (cb.checked) this.disabledRules.delete(rule.id);
				else this.disabledRules.add(rule.id);
				const next = this.options.recompute?.(this.disabledRules);
				if (next) {
					this.result = next.text;
					this.stats = next.stats;
				}
				this.rows = diffLines(this.original, this.result);
				this.render();
			});
			label.appendText(' ' + rule.name);
		}
	}

	private renderToolbar(parent: HTMLElement): void {
		const bar = parent.createDiv({ cls: 'rutypograph-preview-toolbar' });

		const prev = bar.createEl('button', { text: '↑ ' + t('preview.prevChange') });
		prev.addEventListener('click', () => this.goToChange(-1));
		const next = bar.createEl('button', { text: t('preview.nextChange') + ' ↓' });
		next.addEventListener('click', () => this.goToChange(1));

		const only = bar.createEl('label', { cls: 'rutypograph-preview-check' });
		const onlyCb = only.createEl('input', { type: 'checkbox' });
		onlyCb.checked = this.onlyChanged;
		onlyCb.addEventListener('change', () => { this.onlyChanged = onlyCb.checked; this.render(); });
		only.appendText(' ' + t('preview.onlyChanged'));

		const invis = bar.createEl('label', { cls: 'rutypograph-preview-check' });
		const invisCb = invis.createEl('input', { type: 'checkbox' });
		invisCb.checked = this.showInvisible;
		invisCb.addEventListener('change', () => { this.showInvisible = invisCb.checked; this.render(); });
		invis.appendText(' ' + t('preview.showInvisible'));

		const copy = bar.createEl('button', { text: t('preview.copyResult') });
		copy.addEventListener('click', () => { void this.copyResult(); });

		// Фокус на панели — для клавиатурной навигации.
		prev.focus();
	}

	private renderDiff(parent: HTMLElement): void {
		const changed = changedRowIndexes(this.rows);
		if (changed.length === 0) {
			parent.createEl('p', { text: t('preview.noChanges') });
			return;
		}

		const source = this.onlyChanged
			? this.rows.filter((r) => r.kind === 'change')
			: withContext(this.rows, CONTEXT);
		this.viewRows = this.showAll ? source : source.slice(0, ROW_LIMIT);

		const table = parent.createDiv({ cls: 'rutypograph-diff' });
		const header = table.createDiv({ cls: 'rutypograph-diff-header' });
		header.createDiv({ text: t('preview.columnBefore') });
		header.createDiv({ text: t('preview.columnAfter') });
		for (const row of this.viewRows) {
			if ('count' in row && row.kind === 'gap') {
				table.createDiv({ cls: 'rutypograph-diff-gap', text: t('preview.gap', { n: row.count }) });
				continue;
			}
			this.renderRow(table, row);
		}

		if (!this.showAll && source.length > ROW_LIMIT) {
			const more = parent.createEl('button', {
				cls: 'rutypograph-preview-more',
				text: t('preview.showAll', { n: source.length })
			});
			more.addEventListener('click', () => { this.showAll = true; this.render(); });
		}

		parent.createEl('p', { cls: 'setting-item-description', text: t('preview.legend') });
	}

	private renderRow(table: HTMLElement, row: DiffRow): void {
		const el = table.createDiv({ cls: `rutypograph-diff-row${row.kind === 'change' ? ' is-changed' : ''}` });
		el.dataset.beforeNo = row.beforeNo === null ? '' : String(row.beforeNo);
		el.dataset.afterNo = row.afterNo === null ? '' : String(row.afterNo);

		const left = el.createDiv({ cls: 'rutypograph-diff-before' });
		left.createSpan({ cls: 'rutypograph-diff-col-label', text: t('preview.columnBefore') + ': ' });
		left.createSpan({ cls: 'rutypograph-diff-no', text: row.beforeNo === null ? '' : String(row.beforeNo) });
		this.appendSegments(left, row.beforeSegments, row.before);

		const right = el.createDiv({ cls: 'rutypograph-diff-after' });
		right.createSpan({ cls: 'rutypograph-diff-col-label', text: t('preview.columnAfter') + ': ' });
		right.createSpan({ cls: 'rutypograph-diff-no', text: row.afterNo === null ? '' : String(row.afterNo) });
		this.appendSegments(right, row.afterSegments, row.after);
	}

	private appendSegments(parent: HTMLElement, segments: Segment[] | undefined, fallback: string): void {
		if (!segments) {
			parent.appendText(this.escapeVisible(fallback));
			return;
		}
		for (const segment of segments) {
			if (segment.changed) {
				parent.createSpan({ cls: 'is-word-changed', text: this.escapeVisible(segment.text) });
			} else {
				parent.appendText(this.escapeVisible(segment.text));
			}
		}
	}

	private renderFooter(parent: HTMLElement): void {
		const footer = parent.createDiv({ cls: 'rutypograph-preview-footer' });
		const btnRow = footer.createDiv({ cls: 'rutypograph-btn-row' });

		const applyBtn = btnRow.createEl('button', { text: t('preview.apply'), cls: 'mod-cta' });
		applyBtn.addEventListener('click', () => this.apply());

		const cancelBtn = btnRow.createEl('button', { text: t('preview.cancel') });
		cancelBtn.addEventListener('click', () => this.close());

		const disableRow = footer.createDiv({ cls: 'rutypograph-preview-toggle' });
		const checkboxId = `rutypograph-disable-preview-${Date.now()}`;
		const checkbox = disableRow.createEl('input', { type: 'checkbox' });
		checkbox.id = checkboxId;
		checkbox.addEventListener('change', () => {
			if (checkbox.checked) this.onDisablePreview();
		});
		disableRow.createEl('label', { text: t('preview.dontShowAgain'), attr: { for: checkboxId } });
	}

	// ─── Действия ─────────────────────────────────────────────────────

	private apply(): void {
		this.onApply();
		this.close();
	}

	private goToChange(delta: number): void {
		const changed = changedRowIndexes(this.rows);
		if (changed.length === 0) return;
		this.currentChange = (this.currentChange + delta + changed.length) % changed.length;
		const lineNo = this.rows[changed[this.currentChange]].beforeNo ?? this.rows[changed[this.currentChange]].afterNo;
		const target = this.contentEl.querySelector(`[data-before-no="${lineNo}"], [data-after-no="${lineNo}"]`);
		(target as HTMLElement | null)?.scrollIntoView({ block: 'center' });
		(target as HTMLElement | null)?.addClass('is-current');
	}

	private async copyResult(): Promise<void> {
		try {
			await navigator.clipboard.writeText(this.result);
			new Notice(t('preview.copied'), 3000);
		} catch {
			new Notice(t('preview.copyFailed'), 4000);
		}
	}

	private escapeVisible(text: string): string {
		return this.showInvisible ? visualizeInvisibles(text) : text;
	}
}
