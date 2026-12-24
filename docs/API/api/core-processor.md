# `core/processor`

Исходный файл: `src/core/processor.ts`

## Экспорт

### интерфейс `ProcessingContext`

```typescript
export interface ProcessingContext
```

### интерфейс `ProcessingOptions`

```typescript
export interface ProcessingOptions
```

### функция `processTypographText`

```typescript
export function processTypographText( text: string, ctx: ProcessingContext, options: ProcessingOptions = {} ): { text: string; stats: StatEntry[] }
```

Единая точка выполнения типографского пайплайна.

`format: 'text'` (по умолчанию) обрабатывает строку целиком. `html` и `yaml`
применяют те же правила к «прозе» (текстовым узлам / значениям ключей),
оставляя разметку нетронутой.
