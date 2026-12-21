# `utils/regex`

Исходный файл: `src/utils/regex.ts`

Экранирует строку для безопасной вставки в RegExp.

## Экспорт

### функция `escapeRegex`

```typescript
export function escapeRegex(value: string): string
```

### функция `patternWithFlexibleSpaces`

```typescript
export function patternWithFlexibleSpaces(escaped: string): string
```

Превращает экранированный шаблон с пробелами в шаблон,
допускающий произвольные пробельные последовательности.
