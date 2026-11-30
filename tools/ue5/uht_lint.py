#!/usr/bin/env python3
"""uht_lint.py — a container-sized stand-in for UnrealHeaderTool.

UBT cannot run here: it needs the engine's headers, its .NET host and a
platform toolchain, none of which fit in a sandbox. What DOES fit is the
class of mistake UHT rejects, and those are detectable statically. This
lints exactly the errors that stop a first compile dead, so the payload
that reaches a real machine has already had its stupid mistakes removed.

Usage: python3 tools/ue5/uht_lint.py <Source dir> [--module-api WYRM_PAC_III_API]
"""
import os, re, sys

REFLECTED = re.compile(r'^\s*(UCLASS|USTRUCT|UENUM|UINTERFACE)\s*\(', re.M)
UCLASS_LINE = re.compile(r'^\s*UCLASS\s*\([^)]*\)\s*$', re.M)
CLASS_DECL = re.compile(r'^\s*class\s+(?:(\w+_API)\s+)?([A-Z]\w+)\s*(?::|$)', re.M)
STRUCT_DECL = re.compile(r'^\s*struct\s+(?:(\w+_API)\s+)?([A-Z]\w+)\s*(?::|$)', re.M)
INCLUDE = re.compile(r'^\s*#include\s+"([^"]+)"', re.M)
ADDDYNAMIC = re.compile(r'AddDynamic\s*\(\s*this\s*,\s*&\s*(\w+)::(\w+)\s*\)')

def lint_header(path, text, module_api, errors, warnings):
    name = os.path.basename(path)
    stem = name[:-2] if name.endswith('.h') else name
    reflected = bool(REFLECTED.search(text))

    if '#pragma once' not in text:
        errors.append(f'{name}: missing #pragma once')

    includes = INCLUDE.findall(text)
    gen = f'{stem}.generated.h'
    if reflected:
        if gen not in includes:
            errors.append(f'{name}: reflected types present but "{gen}" is not included')
        elif includes[-1] != gen:
            errors.append(f'{name}: "{gen}" must be the LAST include '
                          f'(currently followed by {includes[includes.index(gen)+1]})')
        if 'CoreMinimal.h' not in includes and 'CoreTypes.h' not in includes:
            warnings.append(f'{name}: reflected header without CoreMinimal.h')
    elif gen in includes:
        errors.append(f'{name}: includes {gen} but declares no reflected type')

    # GENERATED_BODY per reflected declaration
    for m in re.finditer(r'^\s*(UCLASS|USTRUCT|UINTERFACE)\s*\(', text, re.M):
        tail = text[m.end():m.end() + 900]
        body_end = tail.find('};')
        segment = tail if body_end < 0 else tail[:body_end]
        if 'GENERATED_BODY()' not in segment and 'GENERATED_UCLASS_BODY()' not in segment:
            line = text[:m.start()].count('\n') + 1
            errors.append(f'{name}:{line}: {m.group(1)} without GENERATED_BODY()')

    # Exported types in Public/ should carry the module API macro
    if os.sep + 'Public' + os.sep in path:
        for decl in list(CLASS_DECL.finditer(text)):
            api, cname = decl.group(1), decl.group(2)
            before = text[max(0, decl.start() - 200):decl.start()]
            if 'UCLASS(' in before and not api:
                line = text[:decl.start()].count('\n') + 1
                warnings.append(f'{name}:{line}: class {cname} in Public/ lacks {module_api}')

    # UPROPERTY on a raw UObject pointer -> TObjectPtr in modern UE
    for m in re.finditer(r'UPROPERTY\([^)]*\)\s*\n\s*(?:class\s+)?(U|A)(\w+)\s*\*\s*(\w+)', text):
        line = text[:m.start()].count('\n') + 1
        warnings.append(f'{name}:{line}: raw pointer UPROPERTY {m.group(3)} — prefer TObjectPtr')

def lint_source(path, text, headers_ufuncs, errors, warnings):
    name = os.path.basename(path)
    for m in ADDDYNAMIC.finditer(text):
        cls, fn = m.group(1), m.group(2)
        if fn not in headers_ufuncs:
            line = text[:m.start()].count('\n') + 1
            errors.append(f'{name}:{line}: AddDynamic binds {cls}::{fn}, '
                          f'which is not declared UFUNCTION() in any header')

def main():
    root = sys.argv[1] if len(sys.argv) > 1 else 'Source'
    module_api = 'MODULE_API'
    if '--module-api' in sys.argv:
        module_api = sys.argv[sys.argv.index('--module-api') + 1]

    errors, warnings, ufuncs = [], [], set()
    headers, sources = [], []
    for dirpath, _dirs, files in os.walk(root):
        for f in files:
            p = os.path.join(dirpath, f)
            if f.endswith('.h'):
                headers.append(p)
            elif f.endswith('.cpp'):
                sources.append(p)

    for p in headers:
        text = open(p, encoding='utf-8', errors='replace').read()
        for m in re.finditer(r'UFUNCTION\([^)]*\)', text):
            # The declaration may share the line or follow it; take the first
            # identifier that is immediately followed by an argument list.
            tail = text[m.end():m.end() + 250]
            nm = re.search(r'(\w+)\s*\(', tail)
            if nm:
                ufuncs.add(nm.group(1))
        lint_header(p, text, module_api, errors, warnings)

    for p in sources:
        text = open(p, encoding='utf-8', errors='replace').read()
        lint_source(p, text, ufuncs, errors, warnings)

    print(f'uht_lint: {len(headers)} headers, {len(sources)} sources')
    for w in warnings:
        print(f'  WARN  {w}')
    for e in errors:
        print(f'  ERROR {e}')
    if errors:
        print(f'LINT FAILED — {len(errors)} error(s)')
        return 1
    print(f'LINT OK — 0 errors, {len(warnings)} warning(s)')
    return 0

if __name__ == '__main__':
    sys.exit(main())
