import { readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { CaptionJob, JobStatus } from './store.ts';
import { isStatus, loadStore, saveStore } from './store.ts';
import { addSources, listJobs, setStatus, summarize } from './queue.ts';

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const USAGE = 'usage: capq <add|list|status|summary> [args] [--store q.json] [--json]';

export interface Options {
  command: string;
  target?: string;
  id?: string;
  status?: JobStatus;
  note?: string;
  store: string;
  json: boolean;
}

function usage(): never {
  console.error(USAGE);
  process.exit(1);
}

export function parseArgs(argv: string[]): Options {
  const opts: Options = { command: '', store: 'capq.json', json: false };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--store') {
      const value = argv[++i];
      if (!value) usage();
      opts.store = value;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--note') {
      const value = argv[++i];
      if (value === undefined) usage();
      opts.note = value;
    } else if (arg.startsWith('--')) {
      usage();
    } else {
      positional.push(arg);
    }
  }
  const [command, ...rest] = positional;
  if (!command) usage();
  opts.command = command;
  if (command === 'add') opts.target = rest[0];
  if (command === 'status') {
    opts.id = rest[0];
    const status = rest[1];
    if (status && isStatus(status)) opts.status = status;
  }
  return opts;
}

function collectImages(input: string): string[] {
  const full = resolve(input);
  let info;
  try {
    info = statSync(full);
  } catch {
    return [];
  }
  if (info.isFile()) {
    return IMAGE_EXT.has(extname(full).toLowerCase()) ? [full] : [];
  }
  if (!info.isDirectory()) return [];
  const out: string[] = [];
  for (const name of readdirSync(full).sort()) {
    const child = join(full, name);
    const childInfo = statSync(child);
    if (childInfo.isDirectory()) out.push(...collectImages(child));
    else if (IMAGE_EXT.has(extname(child).toLowerCase())) out.push(child);
  }
  return out;
}

function printJobs(jobs: CaptionJob[], json: boolean): void {
  if (json) {
    console.log(JSON.stringify(jobs, null, 2));
    return;
  }
  for (const job of jobs) console.log(`${job.id}\t${job.status}\t${job.source}`);
}

export function run(argv: string[]): number {
  const opts = parseArgs(argv);
  const store = loadStore(opts.store);
  if (opts.command === 'add') {
    if (!opts.target) usage();
    const sources = collectImages(opts.target);
    const result = addSources(store, sources, new Date().toISOString());
    saveStore(opts.store, result.store);
    if (opts.json) {
      console.log(JSON.stringify({ added: result.added, skipped: result.skipped }, null, 2));
    } else {
      console.log(`added ${result.added.length}, skipped ${result.skipped.length}`);
    }
    return 0;
  }
  if (opts.command === 'list') {
    const jobs = listJobs(store, opts.status);
    printJobs(jobs, opts.json);
    return 0;
  }
  if (opts.command === 'status') {
    if (!opts.id || !opts.status) usage();
    const job = setStatus(store, opts.id, opts.status, new Date().toISOString(), opts.note);
    if (!job) return 2;
    saveStore(opts.store, store);
    printJobs([job], opts.json);
    return 0;
  }
  if (opts.command === 'summary') {
    const counts = summarize(store);
    if (opts.json) console.log(JSON.stringify(counts, null, 2));
    else console.log(`queued=${counts.queued} running=${counts.running} done=${counts.done} failed=${counts.failed}`);
    return 0;
  }
  usage();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = run(process.argv.slice(2));
}
