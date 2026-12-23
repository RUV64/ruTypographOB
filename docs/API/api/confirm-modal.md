# `confirm-modal`

Исходный файл: `src/confirm-modal.ts`

Модалка подтверждения для деструктивных действий.

Используется командой «Убрать все типографские символы»:
удаление &nbsp;/\u00A0 из файла необратимо (кроме Ctrl+Z),
и затрагивает даже символы, вставленные пользователем вручную.

Параметры:
  app           — Obsidian App
  title         — заголовок («Убрать все типографские символы?»)
  message       — описание последствий (что именно будет удалено)
  confirmLabel  — текст подтверждающей кнопки
  cancelLabel   — текст кнопки отмены
  onConfirm     — callback при подтверждении

Параметры title/message/confirmLabel/cancelLabel передаются
из typography.ts через t() — модалка сама не знает про локализацию.

## Экспорт

### класс `ConfirmModal`

```typescript
export class ConfirmModal extends Modal
```
