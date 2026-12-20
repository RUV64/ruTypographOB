/**
 * Единая точка сборки контекста ядра (`ProcessingContext`).
 *
 * Контекст собирался по месту в нескольких точках (`main.ts`, `src/typography.ts`) —
 * здесь он собирается один раз: структура (settings/hypher/yoDictionary) и проброс
 * `onError` больше не дублируются.
 */
import type { Hypher } from '../vendor/hypher';
import type { RushyfenSettings, YoDictionary } from '../types';
import type { ProcessingContext } from './processor';

/** Минимум, который ядру нужен от хоста (плагин или оркестратор). */
export interface ProcessingDeps {
	settings: RushyfenSettings;
	hypher: Hypher;
	yoDictionary: YoDictionary;
}

/**
 * Собирает `ProcessingContext` из зависимостей хоста.
 *
 * @param deps    настройки и сервисы хоста на момент вызова;
 * @param onError необязательный приёмник ошибок правил (как показать — решает UI).
 */
export function createProcessingContext(
	deps: ProcessingDeps,
	onError?: (detail: string) => void
): ProcessingContext {
	return {
		settings: deps.settings,
		hypher: deps.hypher,
		yoDictionary: deps.yoDictionary,
		onError
	};
}
