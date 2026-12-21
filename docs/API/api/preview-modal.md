# `preview-modal`

Исходный файл: `src/preview-modal.ts`

Модалка предпросмотра (RFC 0001, Фаза 3b).

Возможности:
  • построчный diff (LCS) с контекстом и сворачиванием неизменённых строк;
  • пословная подсветка изменений внутри строки;
  • навигация «предыдущее/следующее изменение», клавиши n/p, Esc, Enter;
  • переключатели «только изменённые» и «показывать невидимые» (NBSP/SHY);
  • копирование результата; ограничение по числу строк + «показать все»;
  • доступность: aria-live для счётчика, фокус на панели навигации.

Невидимые символы: NBSP → ␣, SHY → ¬ (только отображение).

## Экспорт

### интерфейс `PreviewRuleOption`

```typescript
export interface PreviewRuleOption
```

### интерфейс `PreviewOptions`

```typescript
export interface PreviewOptions
```

### класс `PreviewModal`

```typescript
export class PreviewModal extends Modal
```
