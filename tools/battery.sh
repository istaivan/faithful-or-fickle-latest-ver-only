#!/usr/bin/env bash
# tools/battery.sh — Faithful or Fickle v12.30 RAM-aware 2-lane harness runner.
# Streaming (X/Y) in ANSI blue + PRIOR-DISPLAY red pre-notes + midstride gentle.py release.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-$ROOT/_out/battery-v$(tr -d '\r\n ' < "$ROOT/VERSION" | tr '.' '_')}"
mkdir -p "$OUT"
SUMMARY="$OUT/SUMMARY"
GENTLE_LOG="$OUT/GENTLE.log"
GENTLE="D:/dps phaser projects/tools/gentle.py"
: > "$SUMMARY"
: > "$GENTLE_LOG"

BLUE=$'\033[1;34m'
RED=$'\033[1;31m'
RESET=$'\033[0m'

# Lane 1 (light parallel): 8 checks; Lane 2 (serialized heavy): 2 checks -> TOTAL=10
LANE1=(
  "syntax_check"
  "split_parity"
  "music_db_audit"
  "c_kernel_parity"
  "hud_layout_smoke"
  "runtime_smoke"
  "randomization_smoke"
  "content_and_terrain"
)
LANE2=(
  "ue5_migration_gate"
  "ui_music_cdp_harness"
)

TOTAL=$(( ${#LANE1[@]} + ${#LANE2[@]} ))
DONE=0
OK=0
NOT=0

run_check_cmd() {
  local name="$1"
  local log="$OUT/$name.log"
  local rc=0
  case "$name" in
    syntax_check)
      (
        node --check "$ROOT/live/MusicManager.js" &&
        node --check "$ROOT/live/persist.js" &&
        node --check "$ROOT/live/steamach.js" &&
        node --check "$ROOT/live/ffx-core.js" &&
        node --check "$ROOT/live/ffx-game.js" &&
        node --check "$ROOT/live/ffx-entities.js" &&
        node --check "$ROOT/live/ffx-boot.js" &&
        node --check "$ROOT/live/main.js" &&
        echo "8 JS files syntax OK"
      ) >"$log" 2>&1 || rc=$?
      ;;
    split_parity)
      python "$ROOT/live/tools/build_split.py" >"$log" 2>&1 || rc=$?
      ;;
    music_db_audit)
      python "$ROOT/tools/check_music_db.py" >"$log" 2>&1 || rc=$?
      ;;
    c_kernel_parity)
      (
        export PATH="$PATH:/c/Users/exede/AppData/Local/Microsoft/WinGet/Packages/BrechtSanders.WinLibs.POSIX.UCRT_Microsoft.Winget.Source_8wekyb3d8bbwe/mingw64/bin"
        node "$ROOT/tools/wasm/test_ffx_kernel.mjs"
      ) >"$log" 2>&1 || rc=$?
      ;;
    hud_layout_smoke)
      node "$ROOT/live/tools/hud_smoke_test.js" >"$log" 2>&1 || rc=$?
      ;;
    runtime_smoke)
      node "$ROOT/live/tools/runtime_smoke.cjs" >"$log" 2>&1 || rc=$?
      ;;
    randomization_smoke)
      node "$ROOT/live/tools/randomization_smoke.cjs" >"$log" 2>&1 || rc=$?
      ;;
    content_and_terrain)
      (
        cd "$ROOT/live" &&
        node tools/content_check.cjs &&
        echo "content & terrain OK (4 eras concerns + liquids + 200 precipice seeds + minibosses + dragons)"
      ) >"$log" 2>&1 || rc=$?
      ;;
    ue5_migration_gate)
      powershell -ExecutionPolicy Bypass -File "$ROOT/tools/verify_migration.ps1" -Payload "$ROOT" >"$log" 2>&1 || rc=$?
      ;;
    ui_music_cdp_harness)
      node "$ROOT/tools/ui_music_harness.mjs" >"$log" 2>&1 || rc=$?
      ;;
    *)
      echo "Unknown check: $name" >"$log"; rc=1 ;;
  esac
  echo "$rc" > "$OUT/$name.rc"
}

record_result() {
  local name="$1"
  local rc
  rc="$(cat "$OUT/$name.rc" 2>/dev/null || echo 1)"
  local summary
  summary="$(grep -E 'PASS|OK|PARITY|All clear|L3 REACHED|MUSIC DB|syntax OK|verified' "$OUT/$name.log" 2>/dev/null | tail -n 1 | tr -d '\r' | cut -c1-110)"
  if [[ -z "$summary" ]]; then
    summary="$(tail -n 1 "$OUT/$name.log" 2>/dev/null | tr -d '\r' | cut -c1-110)"
  fi
  DONE=$((DONE + 1))
  if [[ "$rc" == "0" ]]; then OK=$((OK + 1)); else NOT=$((NOT + 1)); fi
  local line="$name exit=$rc :: $summary ($DONE/$TOTAL)"
  echo "$line" >> "$SUMMARY"
  printf "%s%s%s\n" "$BLUE" "$line" "$RESET"
}

emit_prenote() {
  local next_step="$1"
  local reason="$2"
  local upcoming=$((DONE + 1))
  local line="[PRE-NOTE: TIME-INTENSIVE] $next_step starting next ($reason) ... (upcoming $upcoming/$TOTAL)"
  echo "$line" >> "$SUMMARY"
  printf "%s%s%s\n" "$RED" "$line" "$RESET"
}

# Lane 1: bounded RAM-aware parallel pool (1..4 workers)
WORKERS="$(python "$GENTLE" headroom --per-gb 1.0 --floor-gb 3 --most 4 2>/dev/null | tr -dc '0-9')"
[[ -z "$WORKERS" || "$WORKERS" -lt 1 ]] && WORKERS=2
[[ "$WORKERS" -gt 4 ]] && WORKERS=4

echo "=== FAITHFUL OR FICKLE BATTERY ($TOTAL checks; Lane 1 workers=$WORKERS) ==="

declare -a PIDS=()
declare -a NAMES=()
for name in "${LANE1[@]}"; do
  while [[ "${#PIDS[@]}" -ge "$WORKERS" ]]; do
    wait "${PIDS[0]}" || true
    record_result "${NAMES[0]}"
    PIDS=("${PIDS[@]:1}")
    NAMES=("${NAMES[@]:1}")
  done
  run_check_cmd "$name" &
  PIDS+=("$!")
  NAMES+=("$name")
done
for i in "${!PIDS[@]}"; do
  wait "${PIDS[$i]}" || true
  record_result "${NAMES[$i]}"
done

# Midstride gentle.py release before Lane 2 heavy checks
if [[ -f "$GENTLE" ]]; then
  python "$GENTLE" release 2>&1 | tee -a "$GENTLE_LOG"
fi

# Lane 2: strictly serialized heavy checks with PRIOR-DISPLAY red pre-notes
for name in "${LANE2[@]}"; do
  if [[ "$name" == "ui_music_cdp_harness" ]]; then
    emit_prenote "$name" "headless Chrome CDP full DOM + 32-track music sync + overlap check (~15s)"
  else
    emit_prenote "$name" "UE5 UHT lint + C kernel sync + parity + L3 DLL verification (~12s)"
  fi
  run_check_cmd "$name"
  record_result "$name"
done

DONE_LINE="BATTERY DONE $OK ok / $NOT not ($DONE/$TOTAL)"
echo "$DONE_LINE" >> "$SUMMARY"
printf "%s%s%s\n" "$BLUE" "$DONE_LINE" "$RESET"
[[ "$NOT" -eq 0 ]]
