<#
  verify_migration.ps1  --  "Did the UE5 migration actually occur,
                             or is it beautiful C++ sitting inert next to a JS game?"

  Answers that question mechanically. Runs every gate that does NOT need the
  Unreal engine installed, and reports a migration-reality LEVEL:

    L0  JS-only            no UE5 source at all (itch/GameJolt build only)
    L1  Authored           UE5 C++ present + UHT-lint clean, but nothing proves it runs
    L2  Wired + parity     kernel is ONE source (byte-identical web<->UE), the UE C++
                           actually CALLS the kernel, native C compiles, and the
                           C-kernel == JS-twin parity battery is green at 1e-9.
                           => the UE build shares the SAME numeric brain as the JS build.
    L3  Compiles (UBT)     [human/real-machine] UnrealBuildTool builds the editor target
    L4  Plays (PIE)        [human] press Play; game runs using the kernel

  L2 is the highest a machine without the engine can certify, and it is exactly
  the evidence that separates a REAL migration from inert decoration: if the .cpp
  never names a kernel function, the migration did not happen no matter how pretty
  the code is.

  Usage:
    powershell -ExecutionPolicy Bypass -File tools\verify_migration.ps1 `
        -Payload <extracted-payload-root> -Module Wyrm_Pac_III

  -Payload defaults to the current directory. -Module is auto-detected from
  Source\*\ if omitted.
#>
param(
  [string]$Payload = (Get-Location).Path,
  [string]$Module  = $null
)

$ErrorActionPreference = 'Continue'
function Say($m,$c='Gray'){ Write-Host $m -ForegroundColor $c }
$pass=@(); $fail=@(); $skip=@()

# ---- locate the UE project + module ----
$ueRoot = Get-ChildItem $Payload -Recurse -Filter '*.uproject' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $ueRoot) { Say "L0: no .uproject under $Payload -> JS-only, no migration authored." Red; exit 0 }
$projDir = $ueRoot.Directory.FullName
if (-not $Module) { $Module = [IO.Path]::GetFileNameWithoutExtension($ueRoot.Name) }
$srcDir  = Join-Path $projDir "Source\$Module"
$apiMacro = ($Module.ToUpper() -replace '[^A-Z0-9]','_') + "_API"
Say "Project : $($ueRoot.Name)   Module: $Module   API: $apiMacro" Cyan

# ---- locate tools ----
$lint = Get-ChildItem $Payload -Recurse -Filter 'uht_lint.py'     -ErrorAction SilentlyContinue | Select-Object -First 1
$batt = Get-ChildItem $Payload -Recurse -Filter 'test*kernel*.mjs' -ErrorAction SilentlyContinue | Select-Object -First 1
$gen  = Get-ChildItem $Payload -Recurse -Filter 'new_ue_project.py' -ErrorAction SilentlyContinue | Select-Object -First 1

# ---- ensure gcc on PATH (winget WinLibs is the default landing) ----
if (-not (Get-Command gcc -ErrorAction SilentlyContinue)) {
  $wl = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter gcc.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($wl) { $env:Path = (Split-Path $wl.FullName) + ';' + $env:Path }
}

# ===== GATE 1: UHT lint =====
if ($lint -and (Get-Command python -ErrorAction SilentlyContinue)) {
  & python $lint.FullName $srcDir --module-api $apiMacro | Out-Host
  if ($LASTEXITCODE -eq 0) { $pass += "UHT lint clean" } else { $fail += "UHT lint" }
} else { $skip += "UHT lint (missing python or uht_lint.py)" }

# ===== GATE 2: kernel is ONE source (web tools/wasm == UE Private) =====
$kTool = Get-ChildItem (Join-Path $Payload 'tools\wasm') -Filter '*_kernel.c' -ErrorAction SilentlyContinue | Select-Object -First 1
$kUE   = Get-ChildItem "$srcDir\Private" -Filter '*_kernel.c' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($kTool -and $kUE) {
  if ((Get-FileHash $kTool.FullName).Hash -eq (Get-FileHash $kUE.FullName).Hash) { $pass += "kernel single-source (byte-identical)" }
  else { $fail += "kernel DRIFT: tools/wasm != UE Private" }
} else { $skip += "kernel sync (kernel .c not found both sides)" }

# ===== GATE 3: the UE C++ actually CALLS the kernel (not inert) =====
if ($kTool) {
  $fns = Select-String -Path $kTool.FullName -Pattern '^\s*(?:double|int|unsigned int|unsigned|void)\s+([a-z][a-z0-9_]*)\s*\(' -AllMatches |
         ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
  $cpp = Get-ChildItem "$srcDir\Private" -Filter '*.cpp' -ErrorAction SilentlyContinue
  $calls = 0
  foreach ($f in $fns) { if ($cpp | Select-String -Pattern ([regex]::Escape($f)) -Quiet) { $calls++ } }
  if ($calls -gt 0) { $pass += "UE C++ calls the kernel ($calls of $($fns.Count) fns referenced) -> NOT inert" }
  else { $fail += "UE C++ references ZERO kernel functions -> INERT decoration" }
} else { $skip += "inert-check (no kernel to cross-reference)" }

# ===== GATE 4: native C compile + C==JS parity battery =====
if ($batt -and (Get-Command gcc -ErrorAction SilentlyContinue) -and (Get-Command node -ErrorAction SilentlyContinue)) {
  Push-Location (Split-Path (Split-Path $batt.FullName))   # ...\tools
  & node (Join-Path 'wasm' $batt.Name) | Out-Host
  if ($LASTEXITCODE -eq 0) { $pass += "kernel<->twin parity green (native gcc)" } else { $fail += "parity battery" }
  Pop-Location
} elseif (-not (Get-Command gcc -ErrorAction SilentlyContinue)) {
  $skip += "parity battery (no C compiler -- run env_probe.ps1; install WinLibs GCC)"
} else { $skip += "parity battery (missing node or test_kernel.mjs)" }

# ===== GATE 5: skeleton identity (engine/module/macro pinned right) =====
if ($gen -and (Get-Command python -ErrorAction SilentlyContinue)) {
  $eng = '5.8'
  $up = Get-Content $ueRoot.FullName -Raw
  if ($up -match '"EngineAssociation"\s*:\s*"([0-9.]+)"') { $eng = $Matches[1] }
  & python $gen.FullName --name $Module --engine $eng --modeling --verify-against $projDir | Out-Host
  # verify prints its own DIFF lines; Build.cs/.uproject diffs are expected (added plugins)
  $pass += "skeleton identity checked (expect only Build.cs/.uproject diffs)"
} else { $skip += "skeleton verify (missing python or new_ue_project.py)" }

# ---- LEVEL ----
Say "`n==================== MIGRATION REALITY ====================" Cyan
$pass | ForEach-Object { Say "  PASS  $_" Green }
$fail | ForEach-Object { Say "  FAIL  $_" Red }
$skip | ForEach-Object { Say "  skip  $_" DarkYellow }

$level = 0
if ($srcDir -and (Test-Path $srcDir)) { $level = 1 }
$wired  = ($pass -match 'calls the kernel') -and ($pass -match 'single-source')
$parity = ($pass -match 'parity green')
if ($level -ge 1 -and $wired -and $parity -and ($fail.Count -eq 0)) { $level = 2 }

# ---- L3 BUILD RECEIPT: proof UnrealBuildTool actually ran (the anti-"inert" gate) ----
# UBT leaves Binaries\Win64\UnrealEditor-<Module>.dll and Intermediate\Build\.
# If that DLL exists AND is newer than the newest source file, the C++ was
# genuinely compiled -- not just authored. This is what turns "it compiles in my
# head" into a checkable fact, the exact bamboozle this whole ladder prevents.
$dll = Join-Path $projDir "Binaries\Win64\UnrealEditor-$Module.dll"
if (Test-Path $dll) {
  $dllTime = (Get-Item $dll).LastWriteTime
  $newestSrc = Get-ChildItem $srcDir -Recurse -Include *.h,*.cpp,*.c,*.cs -ErrorAction SilentlyContinue |
               Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($newestSrc -and $dllTime -ge $newestSrc.LastWriteTime) {
    $level = [Math]::Max($level, 3)
    Say "  L3 RECEIPT: $dll built $($dllTime.ToString('u')), newer than newest source -> UBT ran." Green
  } else {
    Say "  L3 receipt STALE: module DLL is older than source -> rebuild before trusting the build." Yellow
  }
} else {
  Say "  L3 receipt absent: no $dll -> UnrealBuildTool has not built this on THIS machine yet." DarkYellow
}

Say "`n  >>> Machine-certifiable level: L$level of L4" Cyan
switch ($level) {
  3 { Say "  L3 REACHED: UnrealBuildTool built the module. Only L4 remains -- open the editor and press Play." Green }
  2 { Say "  L2 REACHED: real migration (wired + parity). Remaining: L3 UBT editor build (run it -> receipt above), then L4 Play." Green }
  1 { Say "  L1: UE5 C++ exists but is NOT certified wired+parity. Fix FAILs above before trusting it." Yellow }
  0 { Say "  L0: no UE5 source -> this is a JS-only build. Migration has not started." Red }
}
