/**
 * Типы реестра правил (RFC 0001, Фаза 1).
 *
 * Реестр — единый источник истины о правилах: порядок пайплайна, флаги,
 * группы, риск, опции, справка и принадлежность пресетам.
 */
import type { RushyfenSettings, Transform, TransformToggleKey } from '../types';

/** Группа правил. Совпадает с группами настроек, чтобы UI строился из реестра. */
export type RuleGroup =
	| 'service'          // служебные проходы (BOM)
	| 'hyphens'          // переносы
	| 'spacesAndJoins'   // пробелы и склейки
	| 'symbols'          // символы
	| 'typos'            // опечатки раскладки
	| 'numbers'          // числа и валюта
	| 'quotesAndDashes'  // кавычки и тире
	| 'yo'               // ёфикатор
	| 'advanced'         // пользовательские замены и прочее
	| 'structure';       // структурные правила (релиз 3.0, отдельный проход)

/** Риск ложных срабатываний — для UI и документации. */
export type Risk = 'safe' | 'moderate' | 'aggressive';

/** Идентификаторы пресетов (совпадают с id пресетов в настройках). */
export type PresetId = 'strict' | 'soft' | 'publishing' | 'hyphens-only';

/**
 * Параметр правила (например, minWordLength у переносов).
 * Заполняется в Фазе 2, когда настройки строятся из реестра.
 */
export interface RuleOption {
	key: keyof RushyfenSettings;
	nameKey: string;
	descriptionKey: string;
	control:
		| { type: 'slider'; min: number; max: number; step: number }
		| { type: 'dropdown'; options: Record<string, string> }
		| { type: 'text'; placeholder?: string }
		| { type: 'toggle' };
}

export interface RuleDefinition {
	/** Стабильный идентификатор правила. */
	id: string;
	/**
	 * Человекочитаемое имя для статистики в превью.
	 * Должно совпадать с историческим `PipelineEntry.name`.
	 */
	name: string;
	transform: Transform;
	group: RuleGroup;
	/** Вид правила: 'inline' (пайплайн, по умолчанию) или 'structural' (отдельный проход). */
	kind?: 'inline' | 'structural';
	risk: Risk;
	/** Ключ флага, которым пайплайн гейтит правило (нет у alwaysOn). */
	enabledKey?: TransformToggleKey;
	/** Выполнять всегда; гейт — внутри transform (например, заголовки). */
	alwaysOn?: boolean;
	/**
	 * Ключ настройки для UI, если он отличается от `enabledKey`
	 * (пример: заголовки — alwaysOn, но имеют отдельный флаг).
	 */
	toggleKey?: keyof RushyfenSettings;
	/** Значение флага по умолчанию (для alwaysOn без флага — true). */
	defaultEnabled: boolean;
	/** Ключ названия в UI (заполняется в Фазе 2). */
	titleKey?: string;
	/** Ключ описания в UI (заполняется в Фазе 2). */
	descriptionKey?: string;
	/** Ключ длинной справки (заполняется в Фазе 2b). */
	helpKey?: string;
	/** Подгруппа внутри группы «Структура» (ключ локализации подзаголовка). */
	subgroup?: string;
	/** Секция настроек, если отличается от `group` (перенос между разделами UI). */
	uiSection?: string;
	/** Параметры правила (Фаза 2). */
	options?: RuleOption[];
	/** Принадлежность пресетам (Фаза 4). */
	presets?: Partial<Record<PresetId, boolean>>;
	/** Порядок в UI внутри группы (по умолчанию — порядок в реестре). */
	uiOrder?: number;
}
