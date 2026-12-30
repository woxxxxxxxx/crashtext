import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { browserChannel } from './browser.mjs';

const exec = promisify(execFile);
async function run(...args) {
  try { return {code:0, ...await exec(process.execPath, ['bin/crashtext.mjs',...args])}; }
  catch (e) {
    if (typeof e.code !== 'number') throw e;
    return e;
  }
}

test('CLI flags, invalid inputs and missing browser paths have distinct errors', async () => {
  assert.match((await run('--help')).stdout,/--scenarios/);
  for (const args of [
    ['--demo','--widths','12'], ['--demo','--scenarios','missing'], ['--demo','--screenshots'],
    ['--demo','--limit','0'], ['--demo','--browser','other'], ['--demo','--selector',' '],
    ['--demo','--text',''], ['--demo','--wait','-10'], ['README.md'],
  ]) {
    const r = await run(...args);
    assert.equal(r.code,2,args.join(' '));
    assert.match(r.stderr,/CrashText/);
  }
});

test('gate fails even after a successful trial, writes usable files and protects previous output',async t => {
  const root = await mkdtemp(join(tmpdir(),'crashtext-test-'));
  t.after(() => rm(root,{recursive:true,force:true}));
  const out = join(root,'results');
  const runArgs = ['--demo','--browser',await browserChannel(),'--widths','360','--scenarios','email,original','--check','--out',out,'--screenshots','--json'];
  const r = await run(...runArgs);
  assert.equal(r.code,1,r.stderr);
  const data = JSON.parse(r.stdout);
  assert.equal(data.summary.failures,1);
  assert.equal(data.runs[0].repair.cleared,1);
  assert.deepEqual(data,JSON.parse(await readFile(join(out,'report.json'),'utf8')));
  const html = await readFile(join(out,'index.html'),'utf8');
  for (const path of Object.values(data.runs[0].images)) {
    const bytes = await readFile(join(out,path));
    assert.equal(bytes.subarray(1,4).toString(),'PNG');
    assert.ok(html.includes(path));
  }
  assert.equal((await run(...runArgs)).code,2);
});

test('a responsive local component passes the original and stressed checks',async t => {
  const root = await mkdtemp(join(tmpdir(),'crashtext-test-'));
  t.after(() => rm(root,{recursive:true,force:true}));
  const file = join(root,'ok page.html');
  await writeFile(file,'<!doctype html><style>h2{overflow-wrap:anywhere}</style><h2>My heading</h2>');
  const r = await run(file,'--selector','h2','--browser',await browserChannel(),'--widths','320,390','--scenarios','all','--no-repair','--check','--json');
  assert.equal(r.code,0,r.stderr || r.stdout.slice(0,600));
  const data = JSON.parse(r.stdout);
  assert.equal(data.summary.runs,24);
  assert.equal(data.summary.failures,0);
  assert.ok(data.runs.every(result => !result.repair));
});
