import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const STATUSES = ['queued', 'running', 'done', 'failed'] as const;

export type JobStatus = (typeof STATUSES)[number];

export interface CaptionJob {
  id: string;
  source: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  note?: string;
}

export interface StoreFile {
  version: 1;
  jobs: CaptionJob[];
}

export function isStatus(value: string): value is JobStatus {
  return (STATUSES as readonly string[]).includes(value);
}

export function loadStore(file: string): StoreFile {
  const full = resolve(file);
  if (!existsSync(full)) return emptyStore();
  const raw = readFileSync(full, 'utf8');
  if (!raw.trim()) return emptyStore();
  const parsed = JSON.parse(raw) as Partial<StoreFile>;
  if (parsed.version !== 1 || !Array.isArray(parsed.jobs)) {
    throw new Error(`invalid store: ${file}`);
  }
  for (const job of parsed.jobs) {
    if (!job || typeof job.id !== 'string' || typeof job.source !== 'string') {
      throw new Error(`invalid job in store: ${file}`);
    }
    if (!isStatus(job.status)) throw new Error(`invalid status: ${job.status}`);
  }
  return { version: 1, jobs: parsed.jobs as CaptionJob[] };
}

export function saveStore(file: string, store: StoreFile): void {
  const full = resolve(file);
  mkdirSync(dirname(full), { recursive: true });
  const temp = `${full}.tmp`;
  writeFileSync(temp, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
  renameSync(temp, full);
}

export function makeJobId(source: string, existing: Set<string>): string {
  const base = createHash('sha1').update(source).digest('hex').slice(0, 10);
  if (!existing.has(base)) return base;
  let suffix = 2;
  while (existing.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

export function emptyStore(): StoreFile {
  return { version: 1, jobs: [] };
}
