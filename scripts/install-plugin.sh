#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
    echo "Usage: $0 <plugin-folder>" >&2
    exit 1
fi

PLUGIN_SRC="$(cd "$1" && pwd -P)"
PLUGIN_NAME="$(basename "$PLUGIN_SRC")"

if [[ ! -d "$PLUGIN_SRC" ]]; then
    echo "Error: $PLUGIN_SRC is not a directory" >&2
    exit 1
fi

normalize() {
    realpath -m "$1" 2>/dev/null || readlink -f "$1" 2>/dev/null || echo "$1"
}

SRC_NORM="$(normalize "$PLUGIN_SRC")"
count=0

for root in "$HOME/Documents" "$HOME/Документы"; do
    [[ -d "$root" ]] || continue

    while IFS= read -r -d '' obsidian_dir; do
        vault="$(dirname "$obsidian_dir")"
        plugins_dir="$vault/.obsidian/plugins"
        target="$plugins_dir/$PLUGIN_NAME"

        if [[ "$(normalize "$target")" == "$SRC_NORM" ]]; then
            echo "Skipping (source == target): $target"
            continue
        fi

        echo "Installing -> $target"
        mkdir -p "$plugins_dir"
        rm -rf "$target"
        cp -R "$PLUGIN_SRC" "$target"
        count=$((count + 1))
    done < <(find "$root" -type d -name ".obsidian" -prune -print0 2>/dev/null)
done

echo
echo "Installed to $count vault(s)."
