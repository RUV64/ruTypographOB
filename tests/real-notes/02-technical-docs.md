# API Reference

Метод `getUser(id)` возвращает объект пользователя.

```js
const user = getUser(42);
console.log(user.name); // "Иван"
```

Параметры:

- `id` (number) — идентификатор
- `options` (object?) — опции запроса

> [!warning] Deprecated
> В версии 2.0 метод `getUser()` будет удалён. Используйте `users.get()`.

Пример curl:

```bash
curl -X GET https://api.example.com/users/42
```
