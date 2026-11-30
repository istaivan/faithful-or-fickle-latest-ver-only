#!/usr/bin/env bash
# tools/ship.sh — Faithful or Fickle v12.30 release pipeline with streaming (X/Y) & red PRIOR-DISPLAY pre-notes.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WIN_ROOT="$(cygpath -w "$ROOT" 2>/dev/null || pwd -W 2>/dev/null || echo "$ROOT")"
VER="$(tr -d '\r\n ' < "$ROOT/VERSION")"
UVER="${VER//./_}"
OUT="$ROOT/_out/ship-v$UVER"
WIN_OUT="$(cygpath -w "$OUT" 2>/dev/null || echo "$WIN_ROOT\\_out\\ship-v$UVER")"
mkdir -p "$OUT"
STATUS="$OUT/SHIP_STATUS.txt"
: > "$STATUS"

BLUE=$'\033[1;34m'
RED=$'\033[1;31m'
RESET=$'\033[0m'

SHIP_TOTAL=5
SHIP_DONE=0
FAIL=0

ts() { date '+%H:%M:%S'; }

emit_prenote() {
  local step="$1"
  local reason="$2"
  local upcoming=$((SHIP_DONE + 1))
  local line="[PRE-NOTE: TIME-INTENSIVE] $step starting next ($reason) ... (upcoming $upcoming/$SHIP_TOTAL)"
  echo "$line" >> "$STATUS"
  printf "%s%s%s\n" "$RED" "$line" "$RESET"
}

step_done() {
  local step="$1"
  local rc="$2"
  SHIP_DONE=$((SHIP_DONE + 1))
  local line="[$(ts)] $step exit=$rc ($SHIP_DONE/$SHIP_TOTAL)"
  echo "$line" >> "$STATUS"
  printf "%s%s%s\n" "$BLUE" "$line" "$RESET"
  [[ "$rc" -ne 0 ]] && FAIL=1
}

# 1/5 preflight (music db + split parity + syntax)
(
  python "$ROOT/live/tools/build_split.py" &&
  python "$ROOT/tools/check_music_db.py" &&
  node "$ROOT/live/tools/hud_smoke_test.js"
) >"$OUT/preflight.log" 2>&1
step_done "preflight" "$?"
[[ "$FAIL" -ne 0 ]] && { cat "$OUT/preflight.log"; exit 1; }

# 2/5 ue5_l3 (verify L3 receipt; only invoke UBT if DLL missing or older than source)
emit_prenote "ue5_l3" "UE5.8 L3 migration gate & DLL verification (~12s)"
(
  if ! powershell -ExecutionPolicy Bypass -File "$ROOT/tools/verify_migration.ps1" -Payload "$ROOT" | tee "$OUT/ue5_verify.log" | grep -q "L3 REACHED"; then
    powershell -ExecutionPolicy Bypass -File "$ROOT/tools/ubt_build.ps1" -SkipGenerate &&
    powershell -ExecutionPolicy Bypass -File "$ROOT/tools/verify_migration.ps1" -Payload "$ROOT"
  fi
) >"$OUT/ue5_l3.log" 2>&1
step_done "ue5_l3" "$?"
[[ "$FAIL" -ne 0 ]] && { tail -n 40 "$OUT/ue5_l3.log"; exit 1; }

# 3/5 zips (KEEP-FOREVER itch + FULL + ARCHIVE_FULL)
emit_prenote "zips" "packaging -itch.zip + _FULL.zip + _ARCHIVE_FULL.zip (~35s)"
python "$ROOT/tools/package_ffx_zips.py" "$@" >"$OUT/zips.log" 2>&1
step_done "zips" "$?"
[[ "$FAIL" -ne 0 ]] && { cat "$OUT/zips.log"; exit 1; }

# 4/5 verify (zip integrity test)
python -c "
import zipfile, pathlib
root = pathlib.Path(r'$WIN_ROOT')
for name in ('faithful-or-fickle-v${UVER}-itch.zip', 'faithful-or-fickle-v${UVER}_FULL.zip', 'faithful-or-fickle-v${UVER}_ARCHIVE_FULL.zip'):
    p = root / name
    with zipfile.ZipFile(p) as z:
        bad = z.testzip()
        if bad: raise SystemExit(f'CORRUPT {name}: {bad}')
        print(f'OK {name}: {len(z.namelist())} entries ({p.stat().st_size/(1024*1024):.2f} MB)')
" >"$OUT/verify.log" 2>&1
step_done "verify" "$?"
[[ "$FAIL" -ne 0 ]] && { cat "$OUT/verify.log"; exit 1; }

# 5/5 receipt (SHA-256 manifest)
python -c "
import hashlib, pathlib
root = pathlib.Path(r'$WIN_ROOT')
out = pathlib.Path(r'$WIN_OUT') / 'SHA256SUMS.txt'
lines = []
for name in ('faithful-or-fickle-v${UVER}-itch.zip', 'faithful-or-fickle-v${UVER}_FULL.zip', 'faithful-or-fickle-v${UVER}_ARCHIVE_FULL.zip'):
    p = root / name
    h = hashlib.sha256(p.read_bytes()).hexdigest()
    lines.append(f'{h}  {name}  ({p.stat().st_size} bytes)')
out.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print('\n'.join(lines))
" >"$OUT/receipt.log" 2>&1
step_done "receipt" "$?"

DONE_LINE="SHIP DONE v$VER ($([ "$FAIL" -eq 0 ] && echo OK || echo FAIL)) ($SHIP_DONE/$SHIP_TOTAL)"
echo "$DONE_LINE" >> "$STATUS"
printf "%s%s%s\n" "$BLUE" "$DONE_LINE" "$RESET"
exit "$FAIL"
