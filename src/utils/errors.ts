/**
 * Приведение неизвестной ошибки к человекочитаемому сообщению.
 *
 * В JS в `catch` попадает что угодно (string, объект, null). Приведение
 * `(e as Error).message` вводит в заблуждение и может дать `undefined`.
 */
export function errorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	return typeof error === 'string' ? error : String(error);
}
