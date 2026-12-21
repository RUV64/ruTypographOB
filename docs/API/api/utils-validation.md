# `utils/validation`

Исходный файл: `src/utils/validation.ts`

Проверки значений из UI перед записью в настройки.

Значения приходят из `addDropdown`/`addOption`, но источник может
измениться (или данные окажутся повреждены) — валидируем явно,
без небезопасных приведений `as`.

## Экспорт

### функция `isLanguageSetting`

```typescript
export function isLanguageSetting(value: unknown): value is LanguageSetting
```

### функция `isTypographyMode`

```typescript
export function isTypographyMode(value: unknown): value is TypographyMode
```
