# `utils/errors`

Исходный файл: `src/utils/errors.ts`

Приведение неизвестной ошибки к человекочитаемому сообщению.

В JS в `catch` попадает что угодно (string, объект, null). Приведение
`(e as Error).message` вводит в заблуждение и может дать `undefined`.

## Экспорт

### функция `errorMessage`

```typescript
export function errorMessage(error: unknown): string
```
