# Contract Editor

A proposal and a clickable mock for an editor where legal updates contract texts without breaking the flows that use them.

- **[PROPOSAL.md](PROPOSAL.md)**: what to build, the MongoDB structure, the API the flows call, and the hard questions.
- **[Mock](https://catoverhat.github.io/contract-editor/)**: published to GitHub Pages from `main`. It uses sample data and saves changes only in your browser.

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # publish checks and field filling
npm run lint    # Biome
npm run build   # static site in out/
```

## How the mock maps to the proposal

| Proposal | Mock |
|---|---|
| `contracts` and `contract_versions` collections | `src/data/seed.ts` (same shape) |
| Publish checks the server must run | `src/lib/contracts.ts`, tested in `contracts.test.ts` |
| `GET /api/projects/{project}/contracts/{key}` | "What flows receive" tab |
| API and MongoDB | `src/lib/store.tsx` keeps everything in `localStorage` instead |
