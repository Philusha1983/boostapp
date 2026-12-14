#!/usr/bin/env bash
# Site + README images for Auto-Book 2.0, all RENDERED from invented data
# (no retouching): the Chrome popup by popup.js, the phone screens by the
# Android harness. Writes WebP files to docs/assets/v2/.
#   scripts/screenshots/site.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"; OUT="$ROOT/docs/assets/v2"; mkdir -p "$OUT"
for L in en he; do
  node "$ROOT/scripts/screenshots/popup.js" "$TMP/pop" --lang=$L
  node "$ROOT/android-app/tools/ui-harness.js" "$TMP/phone" --lang=$L
done
python3 - "$TMP" "$OUT" <<'PY'
import sys, os
from PIL import Image
tmp, out = sys.argv[1], sys.argv[2]
pop = ["agenda", "month", "add", "subscription", "history", "settings"]
phone = {"01-agenda": "agenda", "03-month": "month", "05-add": "add", "06i-invite-compose": "invite",
         "07-subscription": "subscription", "08-history": "history", "08b-history-health-bottom": "health",
         "10d-calendar-connected": "calendar", "12b-help-idea-shot": "help", "16-review-part-a": "review"}
for lang in ("en", "he"):
    sfx = "" if lang == "en" else "-he"
    for v in pop:
        Image.open(f"{tmp}/pop/popup-{v}{sfx}.png").convert("RGB").save(f"{out}/popup-{v}{sfx}.webp", quality=85)
    for k, v in phone.items():
        Image.open(f"{tmp}/phone/{lang}-{k}.png").convert("RGB").save(f"{out}/phone-{v}{sfx}.webp", quality=85)
print("wrote", len(os.listdir(out)), "files to", out)
PY
rm -rf "$TMP"
