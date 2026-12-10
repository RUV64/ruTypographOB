#!/usr/bin/env bash
#
# Install the "Русская-ПМ" XKB keyboard layout system-wide.
#
# Usage:  ./install.sh          # will call sudo if needed
#         XKB_DIR=/somewhere ./install.sh   # override target tree (testing)
#
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
XKB_DIR="${XKB_DIR:-/usr/share/X11/xkb}"
LAYOUT="ru_pm"
DESC="Русская-ПМ"

if [[ ! -r "${SRC_DIR}/symbols/${LAYOUT}" ]]; then
    echo "error: ${SRC_DIR}/symbols/${LAYOUT} not found" >&2
    exit 1
fi

if [[ "${EUID}" -ne 0 ]]; then
    echo "Root privileges are required; re-running with sudo..."
    exec sudo -- "$0" "$@"
fi

STAMP="$(date +%Y%m%d-%H%M%S)"

# 1. Symbols file -----------------------------------------------------------
install -Dm644 "${SRC_DIR}/symbols/${LAYOUT}" "${XKB_DIR}/symbols/${LAYOUT}"
echo "installed: ${XKB_DIR}/symbols/${LAYOUT}"

# 1b. Flag icon -------------------------------------------------------------
#    The Cinnamon / MATE panel applet looks for a flag named after the XKB
#    layout at /usr/share/iso-flag-png/<layout>.png (keyboardManager.js).
#    Without it the applet falls back to a text label ("RU"), so we provide
#    the Russian flag under the new layout name.
FLAGS_DIR="/usr/share/iso-flag-png"
if [[ -d "${FLAGS_DIR}" && -f "${FLAGS_DIR}/ru.png" && ! -e "${FLAGS_DIR}/${LAYOUT}.png" ]]; then
    install -Dm644 "${FLAGS_DIR}/ru.png" "${FLAGS_DIR}/${LAYOUT}.png"
    echo "installed: ${FLAGS_DIR}/${LAYOUT}.png (flag)"
fi

# 2. rules/evdev.lst — register inside the "! layout" section --------------
#    (used by setxkbmap and the console tools)
LST="${XKB_DIR}/rules/evdev.lst"
if [[ -f "${LST}" ]] && ! grep -qE "^[[:space:]]+${LAYOUT}[[:space:]]" "${LST}"; then
    cp -a "${LST}" "${LST}.bak-${STAMP}"
    awk -v line="  ${LAYOUT}              ${DESC}" '
        /^! layout/                { in_layout = 1 }
        /^! / && !/^! layout/      { if (in_layout) { print line; in_layout = 0 } }
        { print }
        END                        { if (in_layout) print line }
    ' "${LST}" > "${LST}.tmp" && mv "${LST}.tmp" "${LST}"
    echo "patched:   ${LST} (backup: ${LST}.bak-${STAMP})"
fi

# 3. rules/evdev.xml — register for GUI layout switchers (GNOME, KDE, ...) --
XML="${XKB_DIR}/rules/evdev.xml"
if [[ -f "${XML}" ]] && ! grep -q "<name>${LAYOUT}</name>" "${XML}"; then
    cp -a "${XML}" "${XML}.bak-${STAMP}"
    awk -v name="${LAYOUT}" -v desc="${DESC}" '
        /<\/layoutList>/ && !done {
            print "    <layout>"
            print "      <configItem>"
            print "        <name>" name "</name>"
            print "        <shortDescription>ru</shortDescription>"
            print "        <description>" desc "</description>"
            print "        <countryList><iso3166Id>RU</iso3166Id></countryList>"
            print "        <languageList><iso639Id>rus</iso639Id></languageList>"
            print "      </configItem>"
            print "    </layout>"
            done = 1
        }
        { print }
    ' "${XML}" > "${XML}.tmp" && mv "${XML}.tmp" "${XML}"
    echo "patched:   ${XML} (backup: ${XML}.bak-${STAMP})"
fi

cat <<EOF

Done.

IMPORTANT (Cinnamon / MATE / Xfce): these desktops read the list of layouts
from evdev.xml once, when the session starts. After installing a new layout
you must restart the panel so it notices it:

  Cinnamon:  Alt+F2 -> type "r" -> Enter     (or:  cinnamon --replace & )
  MATE:      mate-panel --replace &
  Xfce:      xfce4-panel -r &
  ...or simply log out and log back in.

(Your running Cinnamon was started before the install, which is why the
layout is listed in the settings but does not appear on the panel.)

Use it right now in the current session:
  setxkbmap ${LAYOUT}

or alongside the US layout, toggled with Ctrl+Shift:
  setxkbmap us,${LAYOUT} -option grp:ctrl_shift_toggle

In GNOME/Cinnamon, add it as an input source:
  gsettings set org.gnome.desktop.input-sources sources "[('xkb','us'),('xkb','${LAYOUT}')]"
  gsettings set org.cinnamon.desktop.input-sources sources "[('xkb','us'),('xkb','${LAYOUT}')]"
EOF
