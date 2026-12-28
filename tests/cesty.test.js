import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

function zkontroluj(image) {
  const d = mkdtempSync(join(tmpdir(), 'fb-'));
  cpSync(join(ROOT, 'scripts'), join(d, 'scripts'), { recursive: true });
  cpSync(join(ROOT, 'package.json'), join(d, 'package.json'));
  mkdirSync(join(d, 'posts'));
  mkdirSync(join(d, 'assets'));
  writeFileSync(join(d, 'assets', 'a.png'), 'x');
  writeFileSync(join(d, 'mimo.png'), 'x');
  writeFileSync(join(d, 'posts', 'p.json'), JSON.stringify({ type: 'photo', image, text: 't', publish_at: '2026-12-10T18:00:00+01:00', approved_by: 'test' }));
  return spawnSync(process.execPath, [join(d, 'scripts', 'publish-fb.js'), '--check'], { encoding: 'utf8' }).status;
}

test('příloha smí být jen z assets/', () => {
  assert.equal(zkontroluj('assets/a.png'), 0);
  for (const cesta of ['mimo.png', 'assets/../mimo.png', '/proc/self/environ']) assert.equal(zkontroluj(cesta), 1, cesta);
});
