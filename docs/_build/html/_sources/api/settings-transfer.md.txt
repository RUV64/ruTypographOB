# `settings-transfer`

Исходный файл: `src/settings-transfer.ts`

Импорт/экспорт настроек (релиз 3.0, §3).

Экспорт — весь объект настроек в JSON (включая поля профилей).
Импорт — безопасный: берём только известные ключи и только при совпадении
типа значения с типом по умолчанию. Модуль headless.

## Экспорт

### функция `exportSettings`

```typescript
export function exportSettings(settings: RushyfenSettings): string
```

Сериализует настройки в читаемый JSON.

### интерфейс `ImportResult`

```typescript
export interface ImportResult
```

### функция `parseImportedSettings`

```typescript
export function parseImportedSettings(json: string): ImportResult
```

Разбирает JSON и оставляет только известные ключи с подходящим типом.
Не бросает: ошибки возвращаются в поле `error`.
