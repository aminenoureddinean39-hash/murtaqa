#!/bin/sh
# يبني التطبيق وينقله إلى مستودع الموقع https://murtaqa39.github.io (بجوار هذا المستودع)، ثمّ يُراجع ويُرفع من هناك
set -e
cd "$(dirname "$0")/.."
SITE=${1:-../murtaqa39.github.io}
[ -f "$SITE/.well-known/assetlinks.json" ] || { echo "not the site repo: $SITE"; exit 1; }
python3 tools/build_web.py
cp -r dist/. "$SITE/"
git -C "$SITE" status --short
