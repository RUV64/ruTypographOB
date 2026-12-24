# `transforms/custom`

Исходный файл: `src/transforms/custom.ts`

Пользовательские замены (RFC 0001, Фаза 2c).

Источники (по приоритету):
  1. `customRulesText` — новый простой формат:
       # комментарий
       текст -> замена
       ~регулярка/флаги -> замена
  2. `customReplacements` — устаревший формат (v1), если новый пуст.

Защита фраз (`protectedPhrasesText`) обрабатывается в protect.ts,
ё-слова (`yoWordsText`) — в transforms/yo.ts.

Модуль не импортирует `obsidian`: об ошибке сообщаем через ctx.onError.

## Экспорт

### константа `applyCustomReplacements`

```typescript
export const applyCustomReplacements: Transform = (text, ctx) =>
```
