#!/usr/bin/env fish

if test (count $argv) -ne 1
    echo "Usage: install-plugin.fish <plugin-folder>" >&2
    exit 1
end

set PLUGIN_SRC (realpath $argv[1])
set PLUGIN_NAME (basename $PLUGIN_SRC)

if not test -d "$PLUGIN_SRC"
    echo "Error: $PLUGIN_SRC is not a directory" >&2
    exit 1
end

set SRC_NORM (realpath -m $PLUGIN_SRC 2>/dev/null; or echo $PLUGIN_SRC)
set count 0

for root in "$HOME/Documents" "$HOME/Документы"
    test -d "$root"; or continue

    for obsidian_dir in (find $root -type d -name .obsidian -prune -print0 2>/dev/null | string split0)
        set vault (dirname $obsidian_dir)
        set plugins_dir "$vault/.obsidian/plugins"
        set target "$plugins_dir/$PLUGIN_NAME"
        set target_norm (realpath -m $target 2>/dev/null; or echo $target)

        if test "$target_norm" = "$SRC_NORM"
            echo "Skipping (source == target): $target"
            continue
        end

        echo "Installing -> $target"
        mkdir -p "$plugins_dir"
        rm -rf "$target"
        cp -R "$PLUGIN_SRC" "$target"
        set count (math $count + 1)
    end
end

echo
echo "Installed to $count vault(s)."
