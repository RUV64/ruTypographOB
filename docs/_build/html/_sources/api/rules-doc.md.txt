# `rules/doc`

Исходный файл: `src/rules/doc.ts`

Генерация каталога правил для документации (RFC 0001, Фаза 5).

Данные берутся из реестра правил, поэтому таблица всегда соответствует
реальному составу пайплайна. Актуальность проверяется тестом
tests/rules-doc.test.ts (обновление: npm run rules:doc).

## Экспорт

### функция `buildRulesDoc`

```typescript
export function buildRulesDoc(): string
```
