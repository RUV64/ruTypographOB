# `core/locale`

Исходный файл: `src/core/locale.ts`

Локаль типографики ядра (по мотивам polytypo).

В отличие от UI-локали (`src/i18n`), здесь нет тихого фолбэка: локаль
передаётся вызывающим кодом явно, а неизвестная — ошибка. Так интеграции
не получают неожиданно «английское» поведение вместо запрошенного.

Сейчас ядро реализует русскую типографику, поэтому поддерживается одна
локаль — `ru`. Список расширяется вместе с реализацией.

## Экспорт

### константа `SUPPORTED_LOCALES`

```typescript
export const SUPPORTED_LOCALES = ['ru'] as const;
```

Поддерживаемые локали типографики.

### тип `SupportedLocale`

```typescript
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
```

### константа `DEFAULT_LOCALE`

```typescript
export const DEFAULT_LOCALE: SupportedLocale = 'ru';
```

Локаль по умолчанию, если вызывающий код не передал её явно.

### функция `resolveLocale`

```typescript
export function resolveLocale(locale: string): SupportedLocale
```

Приводит строку к поддерживаемой локали.
Неизвестная локаль — ошибка (без тихого фолбэка на локаль по умолчанию).
