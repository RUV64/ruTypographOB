# Русская-ПМ — раскладка клавиатуры для Linux (XKB)

Раскладка **Русская-ПМ** — это стандартная русская раскладка (системная
`ru`, вариант `winkeys`), в которой изменён верхний ряд и переставлены
несколько букв.

## Верхний ряд

* **символы** с цифровых клавиш переехали на нижний регистр (без Shift);
* **цифры** теперь набираются с Shift;
* клавиши `-` и `=` остаются как в стандартной раскладке (`-`/`_` и `=`/`+`).

| Клавиша | Раньше (без Shift / Shift) | Русская-ПМ (без Shift / Shift) |
|--------:|:--------------------------:|:------------------------------:|
| `1`     | `1` / `!`                  | `!` / `1`                      |
| `2`     | `2` / `"`                  | `"` / `2`                      |
| `3`     | `3` / `№`                  | `№` / `3`                      |
| `4`     | `4` / `;`                  | `;` / `4`                      |
| `5`     | `5` / `%`                  | `%` / `5`                      |
| `6`     | `6` / `:`                  | `:` / `6`                      |
| `7`     | `7` / `?`                  | `?` / `7`                      |
| `8`     | `8` / `*`                  | `*` / `8`                      |
| `9`     | `9` / `(`                  | `(` / `9`                      |
| `0`     | `0` / `)`                  | `)` / `0`                      |
| `-`     | `-` / `_`                  | `-` / `_`                      |
| `=`     | `=` / `+`                  | `=` / `+`                      |

Такой порядок верхнего ряда повторяет французскую AZERTY и классическую
пишущую машинку (ГОСТ 6431-75 / ГОСТ 14289-88), отсюда и «ПМ».

Цифры по-прежнему удобно набирать на цифровом блоке (Numpad), где Shift не
нужен.

## Буквы и знаки препинания

Буквы `ю/Ю` и `б/Б` переставлены, а освободившиеся клавиши отдают английскую
пунктуацию. `ё/Ё` доступна на AltGr-уровне клавиши `~`:

| Клавиша | Раньше (`winkeys`) | Русская-ПМ (без Shift / Shift) | AltGr / Shift+AltGr |
|--------:|:------------------:|:------------------------------:|:-------------------:|
| `ё` (`~`) | `ё` / `Ё`        | **`ю` / `Ю`**                  | **`ё` / `Ё`**       |
| `,<`    | `б` / `Б`          | **`,` / `<`**                  | —                   |
| `.>`    | `ю` / `Ю`          | **`.` / `>`**                  | —                   |
| `/?`    | `.` / `,`          | **`б` / `Б`**                  | —                   |
| `\` (`|`) | `\` / `/`        | **`/` / `|`**                  | —                   |

### AltGr

Для уровня AltGr используется **правый Alt** (включён `level3(ralt_switch)`).
Помимо `ё/Ё` он также даёт:

* `₽` (рубль) — `AltGr+8`.

Всё остальное полностью совпадает со стандартной раскладкой `ru`
(`winkeys`).

## Состав

```
keyboard-layout/
├── symbols/ru_pm     # сама раскладка (файл XKB symbols)
├── install.sh        # установка в /usr/share/X11/xkb + регистрация в GUI
└── README.md
```

## Установка

### Вариант 1. Скриптом (рекомендуется)

```bash
./install.sh
```

Скрипт скопирует `symbols/ru_pm` в `/usr/share/X11/xkb/symbols/` и добавит
запись в `rules/evdev.lst` и `rules/evdev.xml`, чтобы раскладка появилась в
списке системных (GNOME, KDE и т. п.). Перед изменением файлов правил
создаются резервные копии `*.bak-<дата>`.

### Вариант 2. Вручную

```bash
sudo cp symbols/ru_pm /usr/share/X11/xkb/symbols/ru_pm
```

После этого раскладку уже можно включить через `setxkbmap` (см. ниже).
Чтобы она появилась в графическом переключателе раскладок, добавьте запись
в `rules/evdev.xml` (внутри секции `<layoutList>`) и строку в
`rules/evdev.lst` (в секции `! layout`):

```xml
    <layout>
      <configItem>
        <name>ru_pm</name>
        <shortDescription>ru</shortDescription>
        <description>Русская-ПМ</description>
        <countryList><iso3166Id>RU</iso3166Id></countryList>
        <languageList><iso639Id>rus</iso639Id></languageList>
      </configItem>
    </layout>
```

```
  ru_pm              Русская-ПМ
```

## Использование

Включить только эту раскладку:

```bash
setxkbmap ru_pm
```

Использовать вместе с английской, переключение по Ctrl+Shift:

```bash
setxkbmap us,ru_pm -option grp:ctrl_shift_toggle
```

Сделать постоянной в GNOME:

```bash
gsettings set org.gnome.desktop.input-sources sources "[('xkb','us'),('xkb','ru_pm')]"
```

В KDE — «Параметры системы → Ввод → Раскладки клавиатуры».

### Cinnamon / MATE / Xfce (важно)

Эти окружения (через `libcinnamon-desktop` / `libxklavier`) читают список
раскладок из `rules/evdev.xml` **один раз, при старте сессии**. Поэтому
после установки новой раскладки панель/апплет её не видит до перезапуска:

```bash
# Cinnamon
cinnamon --replace &        # или Alt+F2 → r → Enter, или просто перелогиниться
```

**Про иконку.** Апплет раскладок Cinnamon ищет флаг по имени XKB-раскладки:
`/usr/share/iso-flag-png/<раскладка>.png`, т.е. для нас — `ru_pm.png`.
Если файла нет, апплет показывает текстовую метку («RU»). `install.sh`
копирует `ru.png` в `ru_pm.png`, поэтому флаг отображается. Вручную:

```bash
sudo cp /usr/share/iso-flag-png/ru.png /usr/share/iso-flag-png/ru_pm.png
```

Проверить, что система видит раскладку, можно без перезапуска сессии:

```bash
cjs -c 'const C=imports.gi.CinnamonDesktop;
let i=C.XkbInfo.new_with_extras();
print(JSON.stringify(i.get_layout_info("ru_pm")));'
# → [true,"Русская-ПМ","ru","ru_pm",""]
```

## Проверка без установки в систему

Можно собрать карту клавиш локально и загрузить её в текущую сессию X
(действует до перезапуска X / следующего `setxkbmap`):

```bash
cd keyboard-layout
cat > test.xkb <<'EOF'
xkb_keymap {
    xkb_keycodes  { include "evdev+aliases(qwerty)" };
    xkb_types     { include "complete" };
    xkb_compat    { include "complete" };
    xkb_symbols   { include "pc+ru_pm+inet(evdev)" };
    xkb_geometry  { include "pc(pc105)" };
};
EOF
xkbcomp -I. -I/usr/share/X11/xkb -xkb test.xkb "$DISPLAY"
```

`-I.` указывает xkbcomp искать `symbols/ru_pm` рядом с текущим каталогом,
`-I/usr/share/X11/xkb` — базовую поставку XKB для `pc`, `inet(evdev)` и т. д.

## Удаление

```bash
sudo rm -f /usr/share/X11/xkb/symbols/ru_pm
sudo rm -f /usr/share/iso-flag-png/ru_pm.png
# при необходимости восстановите rules из резервных копий:
sudo ls /usr/share/X11/xkb/rules/evdev.*.bak-* 2>/dev/null
```
