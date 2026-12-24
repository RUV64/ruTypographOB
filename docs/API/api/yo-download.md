# `yo-download`

Исходный файл: `src/yo-download.ts`

Загрузка словаря ёфикатора из сети по кнопке в настройках (гибридная схема).

Встроенный словарь (src/yo-builtin.ts) уже даёт ёфикатор сразу после
установки. Этот модуль позволяет обновить словарь без выпуска новой
версии плагина: скачать yo.json из GitHub Release (или другого HTTPS-адреса)
и положить его в <plugin>/data/yo.json. При следующей загрузке
loadYoDictionary() найдёт файл и он перекроет встроенный словарь.

requestUrl вместо fetch: он обходит CORS и одинаково работает в приложении
на десктопе и на мобильных.

## Экспорт

### интерфейс `YoDownloadResult`

```typescript
export interface YoDownloadResult
```

Результат загрузки словаря из сети.

### функция `isSupportedDictionaryUrl`

```typescript
export function isSupportedDictionaryUrl(url: string): boolean
```

Разрешаем только https: http и file-схемы небезопасны для загрузки.

### функция `downloadYoDictionary`

```typescript
export async function downloadYoDictionary( app: App, pluginDir: string, url: string, expectedSha256?: string ): Promise<YoDownloadResult>
```

Скачивает словарь по URL и сохраняет в <pluginDir>/data/yo.json.

Не бросает исключений: любая проблема возвращается в поле error, чтобы
настройки показали понятное сообщение, а плагин продолжил работать
со встроенным словарём.
