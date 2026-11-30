#!/usr/bin/env python3
"""Regenerate the loadable ffx-*.js parts from the single source of truth, main.js.

main.js uses NO import/export, so the parts are loaded as ORDERED CLASSIC <script> tags
that share one global lexical scope -- the concatenation of the parts (minus the per-file
'use strict'; prologue) is byte-for-byte identical to main.js, so behaviour cannot change.

Cut points are the stable structural boundaries:
  ffx-core.js     : everything up to `class Game`   (constants, data, helpers, WASM glue, Bullet/Spy)
  ffx-game.js     : the `class Game` body
  ffx-entities.js : `class Familiar` .. the world/entity classes
  ffx-boot.js     : the window load listener that does `new Game()` (must load last)

Edit main.js as usual; run `python3 tools/build_split.py` before zipping. Never hand-edit ffx-*.js.
"""
import re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'main.js').read_text(encoding='utf-8')
lines = src.split('\n')

def find(pattern):
    for i, l in enumerate(lines):
        if re.match(pattern, l):
            return i
    raise SystemExit(f'boundary not found: {pattern}')

game_i = find(r'^class Game\b')
ent_i = find(r'^class Familiar\b')
boot_i = find(r"^window\.addEventListener\('load'")

parts = {
    'ffx-core.js': lines[:game_i],
    'ffx-game.js': lines[game_i:ent_i],
    'ffx-entities.js': lines[ent_i:boot_i],
    'ffx-boot.js': lines[boot_i:],
}

PROLOGUE = "'use strict';\n"
bodies = []
for name, body_lines in parts.items():
    body = '\n'.join(body_lines)
    (root / name).write_text(PROLOGUE + body, encoding='utf-8')
    bodies.append(body)

# Verify: concatenation of the bodies (without prologues) is byte-identical to main.js.
rebuilt = '\n'.join(bodies)
if rebuilt != src:
    print('FATAL: rebuilt source does not match main.js -- aborting (split would change behaviour).')
    # show first divergence
    for i, (a, b) in enumerate(zip(rebuilt.split('\n'), lines)):
        if a != b:
            print(f'  first diff at line {i+1}:\n   rebuilt: {a!r}\n   source : {b!r}')
            break
    sys.exit(1)

print('split OK -> ' + ', '.join(parts.keys()))
print(f'  ffx-core.js     lines 1..{game_i}')
print(f'  ffx-game.js     lines {game_i+1}..{ent_i}')
print(f'  ffx-entities.js lines {ent_i+1}..{boot_i}')
print(f'  ffx-boot.js     lines {boot_i+1}..{len(lines)}')
print('  verified: concatenation == main.js (byte-identical)')
