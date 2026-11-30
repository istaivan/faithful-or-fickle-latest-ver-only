<#
  env_probe.ps1  --  "Probe before you balk."
  Detects the compile/build toolchains actually present on THIS Windows machine
  and prints a capability matrix, so a runner (Claude, Grok Build, Douglas)
  stops assuming "I can't compile" when a full toolchain is sitting on C:.

  Forged 2026-07-21 on the Pac Wyrm III arc after discovering VS 2022 + VS 2026
  and installing GCC where the sandbox had wrongly reported "no C compiler."

  Usage:   powershell -ExecutionPolicy Bypass -File tools\env_probe.ps1
  Exit 0 always; this only reports. Copy anywhere; it takes no arguments.
#>

function Find-Cmd($name) { (Get-Command $name -ErrorAction SilentlyContinue | Select-Object -First 1).Source }

# A freshly-spawned shell inherits the PARENT's (possibly stale) PATH, so a
# just-installed WinGet toolchain can look "absent". Repair PATH from the
# WinGet Packages store before probing.
if (-not (Get-Command gcc -ErrorAction SilentlyContinue)) {
  $wl = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter gcc.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($wl) { $env:Path = (Split-Path $wl.FullName) + ';' + $env:Path }
}

Write-Host "==================== TOOLCHAIN PROBE ====================" -ForegroundColor Cyan
$C = Get-PSDrive C
Write-Host ("C: free {0:N1} GB / {1:N1} GB" -f ($C.Free/1GB), (($C.Free+$C.Used)/1GB))

# ---- Visual Studio (the thing runners forget to look for) ----
Write-Host "`n-- Visual Studio / MSVC (UE5's real compiler) --" -ForegroundColor Yellow
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$msvc = $null
if (Test-Path $vswhere) {
  $instances = & $vswhere -all -prerelease -products * -format json 2>$null | ConvertFrom-Json
  foreach ($inst in $instances) {
    $p = $inst.installationPath
    Write-Host ("  VS: {0}" -f $inst.displayName)
    $cl = Get-ChildItem "$p\VC\Tools\MSVC" -Recurse -Filter cl.exe -ErrorAction SilentlyContinue |
          Where-Object { $_.FullName -match 'Hostx64\\x64' } | Select-Object -First 1
    if ($cl) {
      if (-not $msvc) { $msvc = $cl.FullName }
      $vcvars = Join-Path $p "VC\Auxiliary\Build\vcvars64.bat"
      Write-Host ("       cl.exe  : {0}" -f $cl.FullName)
      Write-Host ("       vcvars64: {0}" -f $vcvars)
    }
  }
} else { Write-Host "  vswhere not found -> no VS installer registered" }
if (-not $msvc) { Write-Host "  MSVC cl.exe: ABSENT" -ForegroundColor Red }

# ---- GNU toolchain (kernel parity, native C twin) ----
Write-Host "`n-- GNU / MinGW-w64 --" -ForegroundColor Yellow
foreach ($t in 'gcc','g++','gfortran','gdb','mingw32-make','cmake') {
  $s = Find-Cmd $t
  if ($s) { $v = (& $t --version 2>$null | Select-Object -First 1); Write-Host ("  {0,-14} {1}" -f $t, $v) }
  else    { Write-Host ("  {0,-14} ABSENT" -f $t) }
}

# ---- Managed / scripting ----
Write-Host "`n-- Managed & scripting --" -ForegroundColor Yellow
foreach ($t in 'dotnet','node','python','git') {
  $s = Find-Cmd $t
  if ($s) { $v = (& $t --version 2>$null | Select-Object -First 1); Write-Host ("  {0,-14} {1,-12} {2}" -f $t, $v, $s) }
  else    { Write-Host ("  {0,-14} ABSENT" -f $t) }
}

# ---- Graft-only langs (vol.3 engines) -- absence here is fine ----
Write-Host "`n-- Optional graft toolchains (install on demand, per engine) --" -ForegroundColor Yellow
foreach ($t in 'cargo','java','go','lua','luajit','emcc') {
  $s = Find-Cmd $t
  Write-Host ("  {0,-8} {1}" -f $t, $(if ($s) { $s } else { "absent (fine)" }))
}

# ---- Verdict ----
Write-Host "`n==================== VERDICT ====================" -ForegroundColor Cyan
$haveNativeC = [bool]((Find-Cmd gcc) -or $msvc)
$haveUBT     = [bool]$msvc          # UBT needs MSVC + an installed engine
Write-Host ("  Can compile C kernel natively (parity battery) : {0}" -f $(if ($haveNativeC) {'YES'} else {'NO'}))
Write-Host ("  Can run UHT lint (python)                      : {0}" -f $(if (Find-Cmd python) {'YES'} else {'NO'}))
Write-Host ("  Can run JS twin (node)                         : {0}" -f $(if (Find-Cmd node) {'YES'} else {'NO'}))
Write-Host ("  MSVC present for UnrealBuildTool               : {0}" -f $(if ($haveUBT) {'YES -- UBT is a LOCAL build, not a blocker'} else {'no'}))
Write-Host "`n  Rule: never answer 'I can't compile' before this probe has run." -ForegroundColor Green
