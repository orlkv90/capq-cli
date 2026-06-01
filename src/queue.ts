import type { CaptionJob, JobStatus, StoreFile } from './store.ts';
import { makeJobId } from './store.ts';

export interface AddResult {
  store: StoreFile;
  added: CaptionJob[];
  skipped: string[];
}

export function addSources(store: StoreFile, sources: string[], now: string): AddResult {
  const known = new Set(store.jobs.map((job) => job.source));
  const ids = new Set(store.jobs.map((job) => job.id));
  const added: CaptionJob[] = [];
  const skipped: string[] = [];
  for (const source of sources) {
    if (known.has(source)) {
      skipped.push(source);
      continue;
    }
    const id = makeJobId(source, ids);
    const job: CaptionJob = { id, source, status: 'queued', createdAt: now, updatedAt: now };
    store.jobs.push(job);
    added.push(job);
    known.add(source);
    ids.add(id);
  }
  return { store, added, skipped };
}

export function listJobs(store: StoreFile, status?: JobStatus): CaptionJob[] {
  return store.jobs
    .filter((job) => !status || job.status === status)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export function setStatus(
  store: StoreFile,
  id: string,
  status: JobStatus,
  now: string,
  note?: string,
): CaptionJob | undefined {
  const job = store.jobs.find((item) => item.id === id);
  if (!job) return undefined;
  job.status = status;
  job.updatedAt = now;
  if (note !== undefined) job.note = note;
  return job;
}

export function summarize(store: StoreFile): Record<JobStatus, number> {
  const counts: Record<JobStatus, number> = { queued: 0, running: 0, done: 0, failed: 0 };
  for (const job of store.jobs) counts[job.status] += 1;
  return counts;
}
