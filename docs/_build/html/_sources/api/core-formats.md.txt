# `core/formats`

Исходный файл: `src/core/formats.ts`

Режимы обработки по формату (по мотивам polytypo): text / html / yaml.

Реализовано собственными минимальными сканерами — без внешних зависимостей
(принцип проекта: ноль рантайм-зависимостей). Правила применяются только
к «прозе»:
  • html — к текстовым узлам (теги, атрибуты, комментарии и содержимое
    «кодовых» элементов не трогаются);
  • yaml — к значениям перечисленных ключей (простые скаляры).

В каждом режиме результат — исходная строка с набором замен только в
текстовых фрагментах; разметка возвращается байт-в-байт.

## Экспорт

### константа `HTML_SKIPPED_ELEMENTS`

```typescript
export const HTML_SKIPPED_ELEMENTS: readonly string[] = [
```

Элементы HTML, содержимое которых не трогаем (как в polytypo).

### функция `transformHtml`

```typescript
export function transformHtml(html: string, transform: (text: string) => string): string
```

Разбивает HTML на фрагменты и прогоняет `transform` по текстовым узлам.

### функция `transformYaml`

```typescript
export function transformYaml(yaml: string, keys: readonly string[], transform: (text: string) => string): string
```

Прогоняет `transform` по значениям ключей `keys` в YAML.
Обрабатываются простые скаляры (plain и двойные кавычки). Блочные скаляры
(`|`, `>`) и одинарные кавычки с экранированием не трогаются.
