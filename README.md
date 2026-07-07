# capq-cli

A local job queue for image captioning runs. Jobs move through queued, running, done, and failed states in one JSON store, so a separate worker can poll the file without a database.

```sh
node --experimental-strip-types src/cli.ts add ./img --store q.json
node --experimental-strip-types src/cli.ts list --store q.json
```

Use `--json` for machine-readable output. Change status with `status <id> running`. Tests run with `node --experimental-strip-types --test tests/queue.test.ts`.
