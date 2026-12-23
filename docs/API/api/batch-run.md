# `batch/run`

Исходный файл: `src/batch/run.ts`

Прогон пакетной обработки папки (RFC 0001, Фаза 7).

Только markdown; неизменённые файлы не перезаписываются; при включённых
бэкапах «до» сохраняется в системный tmp и пишется манифест для отката.

Режимы: `dryRun` — только подсчёт (для предпросмотра), без записи.

## Экспорт

### интерфейс `BatchProcessor`

```typescript
export interface BatchProcessor
```

### интерфейс `BatchRunHooks`

```typescript
export interface BatchRunHooks
```

### функция `runFolderBatch`

```typescript
export async function runFolderBatch( app: App, folder: string, options: FolderBatchOptions, processor: BatchProcessor, hooks: BatchRunHooks = {} ): Promise<{ report: BatchReport; manifest: BatchMa…
```
