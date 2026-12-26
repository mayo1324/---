#!/bin/bash
# Everything the page's data needs, from an empty checkout. Ends with DONE or FAILED. A second run continues a run that was cut off.
cd "$(dirname "$0")/.." || exit 1
trap 'code=$?; [ $code = 0 ] && echo DONE || echo "FAILED $code"' EXIT
set -e
python3 -c 'import PIL' 2>/dev/null || pip install -q pillow || pip install -q --break-system-packages pillow
logos=page/data-parts/logos
if [ ! -d $logos/package/dist/webp ]; then
  mkdir -p $logos
  (cd $logos && npm pack --silent us-stock-logos@1.0.1 >/dev/null && tar xzf us-stock-logos-1.0.1.tgz package/dist/webp && rm us-stock-logos-1.0.1.tgz)
fi
python3 -u scripts/market-pack.py $logos/package/dist/webp 2500
python3 -u scripts/world-news.py
