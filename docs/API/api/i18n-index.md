# `i18n/index`

Исходный файл: `src/i18n/index.ts`

Локализация плагина.

Архитектура:
  • строки вынесены в locales/{ru,en,be,uk,de,zh-CN,fr}.json (плоские ключи через точку);
  • JSON импортируются и компилируются прямо в main.js: во время работы
    плагин не читает файлы локалей с диска (важно для каталога Obsidian,
    куда попадают только main.js, manifest.json и styles.css);
  • t() — единая точка доступа: t('notices.applied', { count: 5 }).

Почему JSON, а не .ts:
  • переводчику не нужен TypeScript;
  • diff в git читаемее (только строки, а не объект с функциями).

Что НЕ локализуется:
  • manifest.json.description — поле Community Plugins, обычно на английском;
  • имена команд в Ctrl+P после смены языка — Obsidian не поддерживает
    переименование addCommand без перезагрузки плагина.

## Экспорт

### тип `Locale`

```typescript
export type Locale = 'ru' | 'en' | 'be' | 'uk' | 'de' | 'zh-CN' | 'fr';
```

Поддерживаемые локали.
Чтобы добавить новую — расширить union, добавить импорт JSON
и добавить в LOCALES + bundled + detectLocale + nativeName.

`zh-CN` — упрощённый китайский. Obsidian хранит для него код `zh`,
традиционный (`zh-TW`) не подхватывается автоматически.

### тип `LanguageSetting`

```typescript
export type LanguageSetting = 'auto' | Locale;
```

Настройка «Язык интерфейса». `auto` — по системе.
Хранится в data.json как строка.

### тип `MessageKey`

```typescript
export type MessageKey = keyof typeof ruBundled;
```

Тип ключа локализации. Выводится из ru.json: если добавили новый ключ
в ru.json — он автоматически доступен в t() с проверкой на этапе
компиляции.

Использование: t('notices.applied') — TS проверит, что ключ существует.
Если передать произвольную строку — TS не пожалуется (в t() есть
`MessageKey | string`), но в IDE не будет автодополнения.

### функция `detectLocale`

```typescript
export function detectLocale(): Locale
```

Определяет текущий язык системы.

Приоритет:
  1. getLanguage() — язык интерфейса Obsidian (API 1.8.7+).
  2. navigator.language — язык браузера/ОС (например, 'uk-UA').
  3. Fallback — 'en'.

Язык из getLanguage() проверяется по точному коду: 'zh-TW' не должен
превращаться в упрощённый китайский. В navigator.language допускаются
региональные суффиксы ('fr-CA', 'zh-Hans-CN') и подчёркивание вместо
дефиса ('zh_CN').

try/catch — getLanguage()/navigator могут быть недоступны в некоторых
sandbox-сценариях (тесты, SSR). Безопасно возвращаем 'en'.

### функция `resolveLocale`

```typescript
export function resolveLocale(setting: LanguageSetting): Locale
```

Преобразует настройку в конкретную локаль.
'auto' → detectLocale(), иначе — как есть.

### функция `setLocale`

```typescript
export function setLocale(locale: Locale): void
```

Устанавливает текущую локаль.
Защита: если locale нет в messages (теоретически невозможно, но
при повреждении данных) — откатываемся на 'en'.

### функция `getLocale`

```typescript
export function getLocale(): Locale
```

Возвращает текущую локаль (для отладки/тестов).

### функция `nativeName`

```typescript
export function nativeName(locale: Locale): string
```

Нативное название языка — для выпадающего списка в настройках.
«Русский», а не «Russian», чтобы пользователь узнавал свой язык
даже если случайно переключился на непонятный.

### функция `t`

```typescript
export function t(key: string, params?: Record<string, string | number>): string
```

Возвращает строку для ключа на текущем языке.

Приоритет поиска:
  1. messages\[currentLocale\]\[key\] — текущая локаль;
  2. messages.en\[key\] — английский fallback;
  3. key — сам ключ (для отладки: если в UI видно «settings.groups.symbols»,
     значит ключ отсутствует в словарях).

Интерполяция: t('notices.applied', { count: 5 }) →
  "применено замен — 5."
Плейсхолдеры в JSON: "применено замен — {count}."

Замена \u00A0 → ␣ НЕ делается — это UI-специфика превью-модалки,
которая сама вызывает escapeVisible.
