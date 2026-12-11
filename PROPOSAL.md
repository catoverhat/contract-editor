# Contract Editor: proposal

**Status:** for review · **Mock:** [catoverhat.github.io/contract-editor](https://catoverhat.github.io/contract-editor/) · **Architecture and flows:** [ARCHITECTURE.md](ARCHITECTURE.md) · **December 2026**

## In short

- Legal edits and publishes contract texts themselves, without waiting for a developer.
- The flows that show contracts keep calling them the same way. The editor changes only the wording, and it checks every change before it goes live, so a flow can't break.
- Every published change becomes a new version. We can always show who changed what, why, and which text a customer accepted.

## The problem

Contracts are stored as HTML in MongoDB, and flows in several projects show them to customers. Without an editor:

- every wording change needs a developer to edit HTML by hand, and legal waits;
- a slip in the HTML, or in a field such as `{{clientName}}`, breaks a flow, and nobody notices until a customer does;
- there is no record of who changed a text, when, or why, and no reliable way to show which text a customer accepted.

> Before presenting: add real figures, such as how many text changes per month and how long each one waits.

## What the MVP does

**For legal**

1. See every contract, the projects that use it, and the version that is live.
2. Edit the text in a normal editor (headings, bold, lists). Fields that the flows fill in appear as locked blocks.
3. Save a draft. Flows never see drafts.
4. Publish. The editor checks the text first; once published, it is live in every project that uses the contract.
5. See the history, compare any version with the one before, and restore an old version.

**For developers:** register a contract: its key, language, projects, and fields. Legal doesn't create contracts, because a flow has to be built to use one.

**For flows:** one read API, described below.

**Not in the MVP:** legal creating contracts or fields, approval by a second person, scheduled publishing ("live on 1 January"), e-signature, PDFs, clause libraries, renewal reminders.

## How it works

A contract is always live in one published version, and legal works on a draft beside it. The system, the API and every sequence (sign-in, edit and publish, a flow showing a contract, proving what a customer accepted) are in [ARCHITECTURE.md](ARCHITECTURE.md).

```mermaid
stateDiagram-v2
    [*] --> Published: Developer registers it (version 1)
    Published --> Draft: Legal edits
    Draft --> Draft: Save draft
    Draft --> Published: Publish, checks pass (new version)
    Draft --> Published: Discard draft
```

## The structure in MongoDB

### `contracts`: one document per contract and language

This is what the flows read.

```json
{
  "_id": "6650a1c2e4b0f1a2b3c4d501",
  "key": "terms-of-service",
  "locale": "en",
  "title": "Terms of Service",
  "projects": ["customer-app", "partner-portal"],
  "placeholders": [
    { "name": "clientName", "label": "Client name", "example": "Maria Lopez" },
    { "name": "accountId", "label": "Account number", "example": "AC-10442" }
  ],
  "published": {
    "version": 3,
    "html": "<h2>1. Agreement</h2><p>… {{clientName}} (account {{accountId}}) …</p>",
    "publishedAt": "2026-10-20T15:05:00Z",
    "publishedBy": "laura.legal@example.com"
  },
  "draft": null
}
```

| Field | Set by | Rule |
|---|---|---|
| `key` | Developers | Never changes: it is what the flows call. |
| `locale` | Developers | One document per language. |
| `projects` | Developers | Projects allowed to call this contract. Any other project gets 404. |
| `placeholders` | Developers | Fields the flows send. Legal can move them in the text, not rename, add or remove them. |
| `published` | The API, on publish | What the flows get. Only publishing changes it. |
| `draft` | Legal | Work in progress (`html`, `basedOnVersion`, `updatedAt`, `updatedBy`), or `null`. Flows never see it. |

Indexes: unique `{ key: 1, locale: 1 }`, and `{ projects: 1 }`. MongoDB itself enforces this structure with validation rules, so it rejects any document the flows couldn't use ([mongo/setup.js](mongo/setup.js)).

### `contract_versions`: one document per published version

```json
{
  "contractId": "6650a1c2e4b0f1a2b3c4d501",
  "version": 3,
  "html": "…",
  "changeNote": "Added data retention clause.",
  "publishedAt": "2026-10-20T15:05:00Z",
  "publishedBy": "laura.legal@example.com"
}
```

Index: unique `{ contractId: 1, version: 1 }`. Versions are only ever added, never changed or deleted.

**Why two collections:** a flow's read is one lookup on a small document, however long the history grows. And because versions are never changed, they work as evidence of what a customer saw.

## How flows call a contract

```
GET /api/projects/{project}/contracts/{key}?locale={locale}
```

`200 OK`:

```json
{
  "key": "terms-of-service",
  "locale": "en",
  "version": 3,
  "html": "<h2>1. Agreement</h2><p>… {{clientName}} …</p>",
  "placeholders": ["clientName", "accountId", "effectiveDate"]
}
```

`404 Not Found`, `{ "error": "contract_not_found" }`: no contract with that key and language, or the project isn't in its `projects`.

```
GET /api/projects/{project}/contracts/{key}/versions/{version}?locale={locale}
```

Returns the exact text of an earlier version, for example to show a customer what they accepted.

**Rules for every flow**

1. Call the API, never MongoDB directly. Then storage can change without touching any flow.
2. Fill every field listed in `placeholders`, and escape the values: they come from users.
3. When a customer accepts, store `key`, `locale` and `version` with the acceptance.
4. If the API can't answer, don't let the customer continue without seeing the contract.

## What keeps the flows safe

Every check runs on the server when legal publishes. The editor shows the same checks earlier, but the server is the one that counts.

| Risk | Guard |
|---|---|
| Legal changes how flows find the contract | Key, language, projects and fields are read-only in the editor, and the API ignores them in legal's requests. |
| A field is deleted or mistyped | Fields are locked blocks. Publishing is refused if a field is missing or an unknown one appears. |
| Broken or dangerous HTML (pasted from Word, `<script>`) | The editor allows only headings, paragraphs, bold, italic, underline and lists. The server cleans the HTML again with the same list. |
| Two people edit at once | The editor sends the version it started from. If another version went live in the meantime, the API refuses (409) and shows the newer one. |
| A document with the wrong shape reaches the database | MongoDB's validation rules reject it, whatever wrote it. |
| A wrong change goes live | Restore the previous version as a draft and publish it. Nothing is lost. |
| Nobody knows who changed what | Each version stores who, when, and a required note on what changed and why. |

## Security and access

- Sign-in with company accounts (SSO). Roles: **legal editor** (edit and publish), **developer** (register contracts and fields), **read-only** for everyone else.
- Only the API writes to these collections. Flows only read, through the API.
- Contracts are templates and hold no customer data. Customer data appears only when a flow fills the fields.
- The server cleans the HTML before saving, so flows can insert it into a page safely.
- There is no way to change or delete a published version.

## The grilling: hard questions and answers

1. **Why not keep developers editing the HTML?** Every change waits for a developer, and a hand edit to production data has no check and no record. The editor lets legal work alone, and it checks and records every change.

2. **Why not a headless CMS (Payload, Strapi, Contentful)?** A CMS brings editing, roles and history ready-made, and Payload even runs on MongoDB. But what matters most here would be custom anyway: locked fields, publish checks, the project link and the flow API. The flows would also depend on the CMS's data format. The custom editor is small: two screens and a handful of endpoints. If the scope grows (approvals, many kinds of content), compare it with a CMS again. Any CMS would need its own evaluation first.

3. **What if legal deletes a field?** Publishing is refused with a message naming the field, and "Insert field" puts it back.

4. **What if legal needs a new field, such as the client's address?** That goes to developers: the flows must send the value first. Then a developer adds the field to the contract, and legal can use it.

5. **If several projects use one contract, does one edit change them all?** Yes, on purpose: the same legal text everywhere. The publish window lists every project affected. If a project needs different wording, it gets its own contract with its own key.

6. **Can we prove what a customer accepted?** Yes, as long as the flow stores key, language and version when the customer accepts (rule 3). Versions are never changed or deleted.

7. **What if a published change is wrong?** Restore the previous version and publish it. It becomes a new version, so the history shows both the mistake and the fix.

8. **What if two lawyers edit the same contract?** In the MVP there is one shared draft per contract, and the last save wins. Publishing is different: the editor sends the version it started from, and if someone published in the meantime the API refuses and shows the newer text. An old draft can never overwrite a newer published one.

9. **Can the HTML be used to attack customers?** The editor can't produce scripts or styles, and the server cleans the HTML again before saving. The flows escape field values.

10. **A publish goes live immediately. Is that too risky?** Going live without a developer is the point of the project. The safeguards are the checks, the preview and the required note. If legal wants a second person to approve, that's phase 4.

11. **What about the contracts that already exist?** A one-time script imports each one as version 1, detects its fields from the HTML, and a developer confirms them. Flows then switch to the API one at a time, and customers see no change.

12. **What if the API is down?** Host the read endpoint in a service the flows already depend on, so it isn't a new point of failure. If it can't answer, the flow stops rather than skipping the contract.

## Plan

1. **Agree:** review this structure, the API and the rules for flows with legal and the owners of each flow.
2. **Read API and import:** build the read endpoint, import existing contracts as version 1, and switch flows one at a time. Nothing changes for customers.
3. **Editor for legal:** list, editor, publish checks, history, sign-in and roles.
4. **Later, if needed:** second-person approval, scheduled publishing, more languages.

Estimates come after step 1, once the flow owners confirm the structure.

## Open questions

- Which sign-in (SSO) do we use, and which group counts as legal?
- Do any flows read MongoDB directly today? They move to the API in step 2.
- When a contract is missing in a language, should the flow fall back to another one, and which?
- Does legal want a second person to approve before publishing?
- Where will the editor and the API run: in an existing service or a new one?
- Who maintains it after launch?
- How long must old versions be kept? The default is forever; they are small.

## Try the mock

The mock is a static site with sample data, built with TanStack Start and shadcn/ui. A mock API in the browser stands in for the server and MongoDB, with the same endpoints, checks and errors. [ARCHITECTURE.md](ARCHITECTURE.md#5-how-the-mock-maps-onto-this) explains how each part maps to the real one. Nothing leaves your browser.

1. Sign in as **Pablo Ruiz** (read-only) and open a contract. He can read it, compare versions and see what flows receive, but he can't edit. Sign out.
2. Sign in as **Laura Gómez** (legal editor) and open **Terms of Service**. Click the `{{clientName}}` block, delete it, and click **Publish…**. Publishing is refused, with the reason. **Insert field** puts the field back.
3. Add a sentence and click **Save draft**. The list shows **Draft pending**, but **What flows receive** still shows the live version.
4. Click **Publish…**, write a change note, and publish. Version 4 is live.
5. In **History**, see what changed, then restore version 2 as a draft.
6. In **What flows receive**, choose `checkout` as the calling project. It gets 404, because checkout doesn't use this contract. Below it is the MongoDB query the API would run.
7. Optional: open the same contract in two tabs, publish from one, then try to publish from the other. The second is refused, because a newer version went live first.
8. **Reset demo** starts again from the sample data.
