#!/usr/bin/env bash
#
# Install the "Русская-ПМ" and "English-PM" XKB keyboard layouts system-wide.
#
# Usage:  ./install.sh                       # will call sudo if needed
#         XKB_DIR=/somewhere ./install.sh    # override target tree (testing)
#         FLAGS_DIR=/somewhere ./install.sh  # override flag icon dir (testing)
#
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
XKB_DIR="${XKB_DIR:-/usr/share/X11/xkb}"
FLAGS_DIR="${FLAGS_DIR:-/usr/share/iso-flag-png}"

LST="${XKB_DIR}/rules/evdev.lst"
XML="${XKB_DIR}/rules/evdev.xml"
STAMP="$(date +%Y%m%d-%H%M%S)"

# One entry per layout:
#   name | description | short description | ISO 3166 country | ISO 639 language | flag source
LAYOUTS=(
    "ru_pm|Русская-ПМ|ru|RU|rus|ru"
    "en_pm|English-PM|en|US|eng|us"
)

# --- Helpers ---------------------------------------------------------------

# Copy a file to "<file>.bak-<stamp>", once per run (idempotent).
backup_once() {
    local f="$1"
    if [[ ! -e "${f}.bak-${STAMP}" ]]; then
        cp -a "${f}" "${f}.bak-${STAMP}"
    fi
}

# Register "<name>  <desc>" in the "! layout" section of evdev.lst.
register_lst() {
    local name="$1" desc="$2"

    [[ -f "${LST}" ]] || return 0
    if grep -qE "^[[:space:]]+${name}[[:space:]]" "${LST}"; then
        return 0
    fi

    backup_once "${LST}"
    awk -v name="${name}" -v desc="${desc}" '
        /^! layout/             { in_layout = 1 }
        /^! / && !/^! layout/   { if (in_layout) { printf "  %-15s %s\n", name, desc; in_layout = 0 } }
        { print }
        END                     { if (in_layout) printf "  %-15s %s\n", name, desc }
    ' "${LST}" > "${LST}.tmp" && mv "${LST}.tmp" "${LST}"
    echo "patched:   ${LST} (backup: ${LST}.bak-${STAMP})"
}

# Append a <layout> block before </layoutList> in evdev.xml.
register_xml() {
    local name="$1" desc="$2" short="$3" country="$4" lang="$5"

    [[ -f "${XML}" ]] || return 0
    if grep -q "<name>${name}</name>" "${XML}"; then
        return 0
    fi

    backup_once "${XML}"
    awk -v name="${name}" -v desc="${desc}" -v short="${short}" \
        -v country="${country}" -v lang="${lang}" '
        /<\/layoutList>/ && !done {
            print "    <layout>"
            print "      <configItem>"
            print "        <name>" name "</name>"
            print "        <shortDescription>" short "</shortDescription>"
            print "        <description>" desc "</description>"
            print "        <countryList><iso3166Id>" country "</iso3166Id></countryList>"
            print "        <languageList><iso639Id>" lang "</iso639Id></languageList>"
            print "      </configItem>"
            print "    </layout>"
            done = 1
        }
        { print }
    ' "${XML}" > "${XML}.tmp" && mv "${XML}.tmp" "${XML}"
    echo "patched:   ${XML} (backup: ${XML}.bak-${STAMP})"
}

# --- Sanity checks (before asking for root) --------------------------------

for entry in "${LAYOUTS[@]}"; do
    IFS='|' read -r name _ <<<"${entry}"
    if [[ ! -r "${SRC_DIR}/symbols/${name}" ]]; then
        echo "error: ${SRC_DIR}/symbols/${name} not found" >&2
        exit 1
    fi
done

if [[ "${EUID}" -ne 0 ]]; then
    echo "Root privileges are required; re-running with sudo..."
    # `env` (run as root) re-exports the overrides, so they survive sudo's
    # env_reset without needing a SETENV rule in sudoers.
    exec sudo -- env XKB_DIR="${XKB_DIR}" FLAGS_DIR="${FLAGS_DIR}" "$0" "$@"
fi

# --- Install every layout --------------------------------------------------

for entry in "${LAYOUTS[@]}"; do
    IFS='|' read -r name desc short country lang flag <<<"${entry}"

    # 1. Symbols file --------------------------------------------------------
    install -Dm644 "${SRC_DIR}/symbols/${name}" "${XKB_DIR}/symbols/${name}"
    echo "installed: ${XKB_DIR}/symbols/${name}"

    # 2. Flag icon -----------------------------------------------------------
    #    The Cinnamon / MATE panel applet looks for a flag named after the XKB
    #    layout at ${FLAGS_DIR}/<layout>.png (keyboardManager.js). Without it
    #    the applet falls back to a text label ("RU" / "EN").
    if [[ -d "${FLAGS_DIR}" && -f "${FLAGS_DIR}/${flag}.png" && ! -e "${FLAGS_DIR}/${name}.png" ]]; then
        install -Dm644 "${FLAGS_DIR}/${flag}.png" "${FLAGS_DIR}/${name}.png"
        echo "installed: ${FLAGS_DIR}/${name}.png (flag)"
    fi

    # 3. Register the layout for setxkbmap and the GUI switchers -------------
    register_lst "${name}" "${desc}"
    register_xml "${name}" "${desc}" "${short}" "${country}" "${lang}"
done

cat <<EOF

Done.

IMPORTANT (Cinnamon / MATE / Xfce): these desktops read the list of layouts
from evdev.xml once, when the session starts. After installing a new layout
you must restart the panel so it notices it:

  Cinnamon:  Alt+F2 -> type "r" -> Enter     (or:  cinnamon --replace & )
  MATE:      mate-panel --replace &
  Xfce:      xfce4-panel -r &
  ...or simply log out and log back in.

Use a layout right now in the current session:
  setxkbmap ru_pm          # or:  setxkbmap en_pm

Both layouts together, toggled with Ctrl+Shift:
  setxkbmap en_pm,ru_pm -option grp:ctrl_shift_toggle

In GNOME/Cinnamon, add them as input sources:
  gsettings set org.gnome.desktop.input-sources sources "[('xkb','en_pm'),('xkb','ru_pm')]"
  gsettings set org.cinnamon.desktop.input-sources sources "[('xkb','en_pm'),('xkb','ru_pm')]"
EOF
