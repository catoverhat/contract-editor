# Contract Editor

A proposal and a clickable mock for an editor where legal updates contract texts without breaking the flows that use them.

- **[PROPOSAL.md](PROPOSAL.md)**: what to build and why, the MongoDB structure, the API the flows call, and the hard questions.
- **[ARCHITECTURE.md](ARCHITECTURE.md)**: the system, the full API, the sequence flows, and how the mock maps onto each part.
- **[Mock](https://catoverhat.github.io/contract-editor/)**: published to GitHub Pages from `main`. Sample data, mock sign-in, and everything saved only in your browser.

Built with TanStack Start (SPA mode), shadcn/ui on Base UI, Tiptap, and Biome.

## Run the mock locally

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # publish checks and field filling
npm run lint    # Biome
npm run build   # static site in dist/client
```

## Load the same contracts into a real MongoDB

`mongo/` has the sample contracts as MongoDB Extended JSON (the mock reads the same files) and a `mongosh` script that creates both collections with their validation rules and indexes:

```bash
# a local MongoDB, for example: docker run -d -p 27017:27017 mongo:7
SAMPLE_DATA=1 mongosh "mongodb://localhost:27017/contract_editor" mongo/setup.js
```

Without `SAMPLE_DATA=1` it only sets up the collections, rules and indexes, so it's safe to run against a real database. It never drops or changes documents. Tested with MongoDB 6.0 and mongosh 2.14.

## Where things are

| Path | What |
|---|---|
| `src/routes/` | Pages: `login`, contract list (`_app/index`), contract (`_app/contracts.$id`). `_app` sends signed-out users to login. |
| `src/mock-api/api.ts` | Mock of the Contracts API: one function per endpoint |
| `src/mock-api/db.ts` | The two collections in `localStorage`, seeded from `mongo/*.json` |
| `src/lib/contracts.ts` | Types, publish checks, field filling: shared by the editor and the API |
| `src/components/` | Editor (Tiptap with locked fields), contract view, history diff |
| `mongo/` | Sample data and `setup.js` |
