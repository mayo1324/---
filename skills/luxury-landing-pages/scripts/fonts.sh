#!/usr/bin/env bash
# Downloads free fonts from Fontsource (npm) into <site>/fonts as woff2 (Hebrew and Latin subsets)
# and writes <site>/fonts/fonts.css with the matching @font-face rules (link it before styles.css).
# Usage:
#   bash fonts.sh <site folder> <font>[:<weights>] [...]
#   bash fonts.sh ../my-site bellefair bodoni-moda ibm-plex-sans-hebrew          # default weights 300,400,500,400i
#   bash fonts.sh ../my-site frank-ruhl-libre:300,400 cormorant-garamond:300,400,500,400i assistant:300,400,500
# A weight ending in "i" is italic. Every style in references/styles/ lists its exact command.
# Find ids at fontsource.org (the id is the last part of the font's page address).
set -euo pipefail
SITE="$1"; shift
mkdir -p "$SITE/fonts"
CSS="$SITE/fonts/fonts.css"
: > "$CSS"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
for SPEC in "$@"; do
  F="${SPEC%%:*}"
  W="300,400,500,400i"; [[ "$SPEC" == *:* ]] && W="${SPEC#*:}"
  ( cd "$T" && npm pack "@fontsource/$F" --silent >/dev/null && tar xzf fontsource-"$F"-*.tgz && rm -f fontsource-"$F"-*.tgz )
  n=0
  IFS=',' read -ra WS <<< "$W"
  for w in "${WS[@]}"; do
    style=normal; sfx=""
    if [[ "$w" == *i ]]; then style=italic; sfx="-italic"; w="${w%i}"; fi
    for sub in hebrew latin; do
      f="$T/package/files/$F-$sub-$w-$style.woff2"
      [[ -f "$f" ]] || continue
      cp "$f" "$SITE/fonts/"; n=$((n+1))
    done
    c="$T/package/$w$sfx.css"
    if [[ -f "$c" ]]; then
      # keep the hebrew and latin blocks (with unicode-range), only the woff2 source, pointed at the local file
      awk -v RS='/\\*' 'NR>1 && ($0 ~ /-hebrew-/ || $0 ~ /-latin-[0-9]/) {printf "/*%s\n", $0}' "$c" \
        | sed -E -e 's#url\(\./files/([^)]+\.woff2)\) format\(.woff2.\), url\([^)]+\) format\(.woff.\)#url(\1) format("woff2")#' \
                 -e 's#font-display: *[a-z]+#font-display: swap#' >> "$CSS"
    fi
  done
  echo "$F ($W): $n files"
  [[ $n -gt 0 ]] || echo "  warning: no files for $F, check the id and the weights" >&2
  rm -rf "$T/package"
done
ls "$SITE/fonts"
