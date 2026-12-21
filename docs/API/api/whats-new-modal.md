# `whats-new-modal`

Исходный файл: `src/whats-new-modal.ts`

Окно «Что нового» (RFC 0001).

Показывается один раз после установки новой версии: сравниваем
`settings.lastSeenVersion` с `manifest.version`. На первом запуске
вместо него показывается WelcomeModal.

Заметки о выпуске — в src/changelog.ts (ru/en с fallback). Полный список
изменений открывается по ссылке на релизы репозитория.

## Экспорт

### класс `WhatsNewModal`

```typescript
export class WhatsNewModal extends Modal
```
