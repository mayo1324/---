#!/usr/bin/env bash
# Downloads free fonts from Fontsource (npm) into <site>/fonts as woff2: Hebrew and Latin subsets,
# weights 300, 400, 500 and 400 italic. Usage:
#   bash fonts.sh <site folder> <fontsource id> [<fontsource id> ...]
#   bash fonts.sh ../my-site bellefair bodoni-moda ibm-plex-sans-hebrew
# Find ids at fontsource.org (the id is the last part of the font's page address).
set -euo pipefail
SITE="$1"; shift
mkdir -p "$SITE/fonts"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
for F in "$@"; do
  ( cd "$T" && npm pack "@fontsource/$F" --silent >/dev/null && tar xzf fontsource-"$F"-*.tgz && rm -f fontsource-"$F"-*.tgz )
  n=0
  for f in "$T"/package/files/"$F"-*.woff2; do
    b="$(basename "$f")"
    [[ "$b" =~ -(hebrew|latin)-(300|400|500)-normal\.woff2$ || "$b" =~ -(hebrew|latin)-400-italic\.woff2$ ]] || continue
    cp "$f" "$SITE/fonts/"; n=$((n+1))
  done
  echo "$F: $n files"
  rm -rf "$T/package"
done
ls "$SITE/fonts"
