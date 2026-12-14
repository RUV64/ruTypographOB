# Русская-ПМ и English-PM — раскладки клавиатуры для Linux (XKB)

Набор из двух раскладок с общим принципом: **символы** с цифровых клавиш
переезжают на нижний регистр (без Shift), а **цифры** набираются с Shift.

* **Русская-ПМ** (`ru_pm`) — стандартная русская раскладка (системная `ru`,
  вариант `winkeys`), в которой изменён верхний ряд и переставлены несколько
  букв.
* **English-PM** (`en_pm`) — стандартная американская раскладка (`us`), в
  которой изменён только верхний ряд.

Такой порядок верхнего ряда повторяет французскую AZERTY и классическую
пишущую машинку (ГОСТ 6431-75 / ГОСТ 14289-88), отсюда и «ПМ».

Цифры по-прежнему удобно набирать на цифровом блоке (Numpad), где Shift не
нужен.

## Верхний ряд

### Русская-ПМ

Клавиши `-` и `=` остаются как в стандартной раскладке (`-`/`_` и `=`/`+`).

| Клавиша | Раньше (`winkeys`, без Shift / Shift) | Русская-ПМ (без Shift / Shift) |
|--------:|:-------------------------------------:|:------------------------------:|
| `1`     | `1` / `!`                             | `!` / `1`                      |
| `2`     | `2` / `"`                             | `"` / `2`                      |
| `3`     | `3` / `№`                             | `№` / `3`                      |
| `4`     | `4` / `;`                             | `;` / `4`                      |
| `5`     | `5` / `%`                             | `%` / `5`                      |
| `6`     | `6` / `:`                             | `:` / `6`                      |
| `7`     | `7` / `?`                             | `?` / `7`                      |
| `8`     | `8` / `*`                             | `*` / `8`                      |
| `9`     | `9` / `(`                             | `(` / `9`                      |
| `0`     | `0` / `)`                             | `)` / `0`                      |
| `-`     | `-` / `_`                             | `-` / `_`                      |
| `=`     | `=` / `+`                             | `=` / `+`                      |

### English-PM

Клавиши `-` и `=` остаются как в стандартной раскладке (`-`/`_` и `=`/`+`).

| Клавиша | Раньше (`us`, без Shift / Shift) | English-PM (без Shift / Shift) |
|--------:|:--------------------------------:|:------------------------------:|
| `1`     | `1` / `!`                        | `!` / `1`                      |
| `2`     | `2` / `@`                        | `@` / `2`                      |
| `3`     | `3` / `#`                        | `#` / `3`                      |
| `4`     | `4` / `$`                        | `$` / `4`                      |
| `5`     | `5` / `%`                        | `%` / `5`                      |
| `6`     | `6` / `^`                        | `^` / `6`                      |
| `7`     | `7` / `&`                        | `&` / `7`                      |
| `8`     | `8` / `*`                        | `*` / `8`                      |
| `9`     | `9` / `(`                        | `(` / `9`                      |
| `0`     | `0` / `)`                        | `)` / `0`                      |
| `-`     | `-` / `_`                        | `-` / `_`                      |
| `=`     | `=` / `+`                        | `=` / `+`                      |

Всё остальное в English-PM полностью совпадает со стандартной раскладкой `us`.

## Буквы и знаки препинания (только Русская-ПМ)

Буквы `ю/Ю` и `б/Б` переставлены, а освободившиеся клавиши отдают английскую
пунктуацию. `ё/Ё` доступна на AltGr-уровне клавиши `~`:

| Клавиша | Раньше (`winkeys`) | Русская-ПМ (без Shift / Shift) | AltGr / Shift+AltGr |
|--------:|:------------------:|:------------------------------:|:-------------------:|
| `ё` (`~`) | `ё` / `Ё`        | **`ю` / `Ю`**                  | **`ё` / `Ё`**       |
| `,<`    | `б` / `Б`          | **`,` / `<`**                  | —                   |
| `.>`    | `ю` / `Ю`          | **`.` / `>`**                  | —                   |
| `/?`    | `.` / `,`          | **`б` / `Б`**                  | —                   |
| `\` (`|`) | `\` / `/`        | **`/` / `|`**                  | —                   |

### AltGr (только Русская-ПМ)

Для уровня AltGr используется **правый Alt** (включён `level3(ralt_switch)`).
Помимо `ё/Ё` он также даёт:

* `₽` (рубль) — `AltGr+8`.

## Состав

```
keyboard-layout/
├── symbols/ru_pm     # раскладка Русская-ПМ (файл XKB symbols)
├── symbols/en_pm     # раскладка English-PM (файл XKB symbols)
├── install.sh        # установка в /usr/share/X11/xkb + регистрация в GUI
└── README.md
```

## Установка

### Вариант 1. Скриптом (рекомендуется)

```bash
./install.sh
```

Скрипт скопирует `symbols/ru_pm` и `symbols/en_pm` в
`/usr/share/X11/xkb/symbols/` и добавит записи в `rules/evdev.lst` и
`rules/evdev.xml`, чтобы раскладки появились в списке системных (GNOME, KDE
и т. п.). Перед изменением файлов правил создаются резервные копии
`*.bak-<дата>`.

Каталог с раскладками и каталог с флагами можно переопределить (удобно для
проверки без правки системы):

```bash
XKB_DIR=/tmp/xkb FLAGS_DIR=/tmp/flags ./install.sh
```

### Вариант 2. Вручную

```bash
sudo cp symbols/ru_pm /usr/share/X11/xkb/symbols/ru_pm
sudo cp symbols/en_pm /usr/share/X11/xkb/symbols/en_pm
```

После этого раскладку уже можно включить через `setxkbmap` (см. ниже).
Чтобы она появилась в графическом переключателе раскладок, добавьте записи
в `rules/evdev.xml` (внутри секции `<layoutList>`) и строки в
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
    <layout>
      <configItem>
        <name>en_pm</name>
        <shortDescription>en</shortDescription>
        <description>English-PM</description>
        <countryList><iso3166Id>US</iso3166Id></countryList>
        <languageList><iso639Id>eng</iso639Id></languageList>
      </configItem>
    </layout>
```

```
  ru_pm              Русская-ПМ
  en_pm              English-PM
```

## Использование

Включить одну раскладку:

```bash
setxkbmap ru_pm
setxkbmap en_pm
```

Использовать вместе, переключение по Ctrl+Shift:

```bash
setxkbmap en_pm,ru_pm -option grp:ctrl_shift_toggle
```

Сделать постоянной в GNOME:

```bash
gsettings set org.gnome.desktop.input-sources sources "[('xkb','en_pm'),('xkb','ru_pm')]"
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
`/usr/share/iso-flag-png/<раскладка>.png`, т.е. для нас — `ru_pm.png` и
`en_pm.png`. Если файла нет, апплет показывает текстовую метку («RU»/«EN»).
`install.sh` копирует `ru.png` в `ru_pm.png`, а `us.png` — в `en_pm.png`,
поэтому флаги отображаются. Вручную:

```bash
sudo cp /usr/share/iso-flag-png/ru.png /usr/share/iso-flag-png/ru_pm.png
sudo cp /usr/share/iso-flag-png/us.png /usr/share/iso-flag-png/en_pm.png
```

Проверить, что система видит раскладку, можно без перезапуска сессии:

```bash
cjs -c 'const C=imports.gi.CinnamonDesktop;
let i=C.XkbInfo.new_with_extras();
print(JSON.stringify(i.get_layout_info("ru_pm")));
print(JSON.stringify(i.get_layout_info("en_pm")));'
# → [true,"Русская-ПМ","ru","ru_pm",""]
# → [true,"English-PM","en","en_pm",""]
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
    xkb_symbols   { include "pc+en_pm+inet(evdev)" };
    xkb_geometry  { include "pc(pc105)" };
};
EOF
xkbcomp -I. -I/usr/share/X11/xkb -xkb test.xkb "$DISPLAY"
```

`-I.` указывает xkbcomp искать `symbols/en_pm` (или `symbols/ru_pm`) рядом с
текущим каталогом, `-I/usr/share/X11/xkb` — базовую поставку XKB для `pc`,
`inet(evdev)` и т. д.

## Удаление

```bash
sudo rm -f /usr/share/X11/xkb/symbols/ru_pm /usr/share/X11/xkb/symbols/en_pm
sudo rm -f /usr/share/iso-flag-png/ru_pm.png /usr/share/iso-flag-png/en_pm.png
# при необходимости восстановите rules из резервных копий:
sudo ls /usr/share/X11/xkb/rules/evdev.*.bak-* 2>/dev/null
```
