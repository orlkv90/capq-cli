import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { emptyStore, loadStore, saveStore } from '../src/store.ts';
import { addSources, listJobs, setStatus, summarize } from '../src/queue.ts';
import { parseArgs } from '../src/cli.ts';

const NOW = '2024-01-01T00:00:00.000Z';

test('addSources creates queued jobs and skips repeats', () => {
  const result = addSources(emptyStore(), ['a.png', 'b.jpg', 'a.png'], NOW);
  assert.equal(result.added.length, 2);
  assert.deepEqual(result.skipped, ['a.png']);
  assert.equal(result.added[0].status, 'queued');
  assert.notEqual(result.added[0].id, result.added[1].id);
});

test('setStatus updates timestamps and notes', () => {
  const { store } = addSources(emptyStore(), ['a.png'], NOW);
  const id = store.jobs[0].id;
  const later = '2024-01-02T00:00:00.000Z';
  const job = setStatus(store, id, 'running', later, 'gpu 1');
  assert.equal(job?.status, 'running');
  assert.equal(job?.updatedAt, later);
  assert.equal(job?.note, 'gpu 1');
  assert.equal(setStatus(store, 'missing', 'done', later), undefined);
});

test('listJobs filters and summarize counts states', () => {
  const { store } = addSources(emptyStore(), ['a.png', 'b.jpg'], NOW);
  setStatus(store, store.jobs[0].id, 'done', NOW);
  assert.equal(listJobs(store, 'done').length, 1);
  assert.deepEqual(summarize(store), { queued: 1, running: 0, done: 1, failed: 0 });
});

test('store round-trips through a temporary file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'capq-'));
  const file = join(dir, 'q.json');
  try {
    const { store } = addSources(emptyStore(), ['a.png'], NOW);
    saveStore(file, store);
    const loaded = loadStore(file);
    assert.equal(loaded.version, 1);
    assert.equal(loaded.jobs.length, 1);
    assert.ok(readFileSync(file, 'utf8').includes('version'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseArgs reads store and note flags', () => {
  const opts = parseArgs(['status', 'abc', 'done', '--store', 'q.json', '--note', 'ok', '--json']);
  assert.equal(opts.command, 'status');
  assert.equal(opts.id, 'abc');
  assert.equal(opts.status, 'done');
  assert.equal(opts.store, 'q.json');
  assert.equal(opts.note, 'ok');
  assert.equal(opts.json, true);
});

test('setStatus records an optional failure note', () => {
  const { store } = addSources(emptyStore(), ['a.png'], NOW);
  const job = setStatus(store, store.jobs[0].id, 'failed', NOW, 'decode error');
  assert.equal(job?.status, 'failed');
  assert.equal(job?.note, 'decode error');
});
