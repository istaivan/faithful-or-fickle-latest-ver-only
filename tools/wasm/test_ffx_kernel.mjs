import { execFileSync } from 'child_process';
import { writeFileSync, unlinkSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import * as twin from './ffx_kernel_ref.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const cSrc = join(dir, 'ffx_kernel.c');
const harness = join(dir, '_ffx_harness.c');
const exe = join(dir, process.platform === 'win32' ? '_ffx_harness.exe' : '_ffx_harness');

const linesC = [
  '#include <stdio.h>',
  'unsigned int ffx_start_lives(void);',
  'unsigned int ffx_star_rating(unsigned int, int);',
  'int main(void) {',
  '  printf("lives %u\\n", ffx_start_lives());',
  '  printf("star %u\\n", ffx_star_rating(9, 200));',
  '  printf("star %u\\n", ffx_star_rating(7, 115));',
  '  printf("star %u\\n", ffx_star_rating(5, 30));',
  '  printf("star %u\\n", ffx_star_rating(4, 0));',
  '  printf("star %u\\n", ffx_star_rating(2, 80));',
  '  printf("star %u\\n", ffx_star_rating(1, 10));',
  '  return 0;',
  '}',
];
writeFileSync(harness, linesC.join('\n'));
execFileSync('gcc', [cSrc, harness, '-o', exe, '-lm', '-std=c99'], { stdio: 'inherit' });
const out = execFileSync(exe, { encoding: 'utf8' });
const lines = out.trim().split(/\r?\n/);
const expected = [
  twin.ffx_start_lives(),
  twin.ffx_star_rating(9, 200),
  twin.ffx_star_rating(7, 115),
  twin.ffx_star_rating(5, 30),
  twin.ffx_star_rating(4, 0),
  twin.ffx_star_rating(2, 80),
  twin.ffx_star_rating(1, 10),
];
let fails = 0, n = 0;
for (let i = 0; i < lines.length && i < expected.length; i++) {
  const m = /[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/.exec(lines[i].split(' ').pop());
  const cVal = m ? parseFloat(m[0]) : NaN;
  n++;
  if (Math.abs(cVal - expected[i]) > 1e-9) { console.error('FAIL', lines[i], cVal, expected[i]); fails++; }
  else console.log('ok', lines[i]);
}
try { unlinkSync(harness); unlinkSync(exe); } catch {}
if (fails) { console.error('PARITY FAIL', fails); process.exit(1); }
console.log('PARITY OK — ' + n + ' lines, C kernel === JS twin (1e-9)');
process.exit(0);
