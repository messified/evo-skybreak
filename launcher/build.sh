#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/evo-launch.XXXXXXXX")"
cache="${TMPDIR:-/tmp}/evo-skybreak-modules"
target="$(uname -m)-apple-macosx13.0"
app="$tmp/EVO Skybreak.app"
dest="${EVO_OUTPUT:-../release}"
game="${EVO_PAGE:-../dist/index.html}"
art="${EVO_PORTRAIT:-../assets/portrait.png}"
bin="$app/Contents/MacOS/EVO-Skybreak"
res="$app/Contents/Resources"
mkdir -p "$res" "$app/Contents/MacOS"
cp Info.plist "$app/Contents/"
swiftc -swift-version 5 -module-cache-path "$cache" -target "$target" -O Server.swift main.swift -o "$bin"
if [[ -f "$art" ]]; then
    cp "$art" "$res/EVO.png"
    swiftc -swift-version 5 -module-cache-path "$cache" Icon.swift -o "$tmp/make-icon"
    "$tmp/make-icon" "$art" "$res/EVO.icns"
fi
if [[ "${1:-}" = "--compile-only" ]]; then
    echo "Swift executable and resources built in $tmp"
    exit 0
fi
if ! [[ -s "$game" ]]; then
    echo "Build the standalone game at $game first." >&2
    exit 1
fi
cp "$game" "$res/index.html"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict "$app"
mkdir -p "$dest"
out="$dest/EVO Skybreak.app"
if [[ -e "$out" ]]; then
    if [[ -L "$out" ]] || [[ "$(plutil -extract CFBundleIdentifier raw "$out/Contents/Info.plist")" != local.skybreak.evo ]]; then
        echo "Unrecognized destination. Choose a new EVO_OUTPUT directory." >&2
        exit 1
    fi
    mv "$out" "$tmp/EVO Skybreak.previous.app"
    echo "Prior build retained in $tmp"
fi
mv "$app" "$out"
echo "Ready: $(cd "$dest" && pwd)/EVO Skybreak.app"
