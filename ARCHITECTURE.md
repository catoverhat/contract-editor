# Contract Editor: architecture and flows

How the contract editor is built, the API it exposes, the main sequences, and how the mock maps onto each part. The proposal (what and why) is in [PROPOSAL.md](PROPOSAL.md).

## 1. The system

```mermaid
flowchart LR
    legal([Legal editor])
    viewer([Read-only user])
    customer([Customer])
    sso[Company SSO]

    subgraph editor [Contract Editor]
        ui[Editor web app<br/>TanStack Start]
        api[Contracts API<br/>editor + flow endpoints]
    end

    db[(MongoDB<br/>contracts<br/>contract_versions)]

    subgraph projects [Project flows]
        f1[customer-app]
        f2[partner-portal]
        f3[checkout]
    end

    legal --> ui
    viewer --> ui
    ui -- sign-in --> sso
    ui -- "session cookie" --> api
    api --> db
    f1 & f2 & f3 -- "service token, read only" --> api
    f1 & f2 & f3 --> customer
```

| Part | What it does | Talks to |
|---|---|---|
| Editor web app | List, editor, preview, history, publish. Runs the publish checks to explain problems early. | Contracts API only |
| Contracts API | The only writer to MongoDB. Checks roles, cleans HTML, runs the publish checks again, writes versions. Serves the flows. | MongoDB, SSO |
| MongoDB | Stores contracts and their history. Its validation rules reject any document with the wrong shape. | — |
| Company SSO | Signs people in. Their SSO group decides the role. | — |
| Project flows | Fetch the contract, fill the fields, show it, record the version a customer accepted. | Contracts API, read only |

TanStack Start can serve the editor and the API routes from one deployment. Whether the API instead lives in a service the flows already call is an open question in the proposal.

## 2. Data

```mermaid
erDiagram
    contracts ||--o{ contract_versions : "has history"
    contracts {
        ObjectId _id
        string key "unique with locale"
        string locale
        string title
        array projects "who may call it"
        array placeholders "fields flows fill"
        object published "what flows read"
        object draft "null or work in progress"
    }
    contract_versions {
        ObjectId _id
        ObjectId contractId
        int version "unique per contract"
        string html
        string changeNote
        date publishedAt
        string publishedBy
    }
```

Field by field, with examples: [PROPOSAL.md, "The structure in MongoDB"](PROPOSAL.md#the-structure-in-mongodb).

**Enforced by MongoDB itself** ([mongo/setup.js](mongo/setup.js)):

- Validation rules on both collections: required fields, types, `key` and project names in `lower-kebab-case`, field names as identifiers, versions of at least 1, no unknown fields, and a draft that is either complete or `null`.
- Unique indexes: `{ key, locale }` on `contracts`, `{ contractId, version }` on `contract_versions`.
- Index on `projects`, for the project check on every flow read.

**Recommended database permissions:** the API's database user gets a custom role allowing `find`, `insert` and `update` on `contracts`, but only `find` and `insert` on `contract_versions`. Then even a bug in the API can't change or delete history.

## 3. API

Errors always have the shape `{ "error": "…", "problems": ["…"] }`.

### Editor endpoints (session cookie from SSO)

| Method and path | Who | What it does | Errors |
|---|---|---|---|
| `GET /api/session` | Anyone | Current user and role | 401 |
| `GET /api/contracts` | Signed in | All contracts | 401 |
| `GET /api/contracts/:id` | Signed in | One contract | 401, 404 |
| `GET /api/contracts/:id/versions` | Signed in | History, newest first | 401, 404 |
| `PUT /api/contracts/:id/draft` | Legal editor | Save a draft: `{ html, basedOnVersion }`. HTML is cleaned. | 401, 403, 404 |
| `DELETE /api/contracts/:id/draft` | Legal editor | Discard the draft | 401, 403, 404 |
| `POST /api/contracts/:id/publish` | Legal editor | Publish: `{ html, changeNote, basedOnVersion }` | 401, 403, 404, 409, 422 |

### Flow endpoints (service token per project, read only)

| Method and path | What it returns | Errors |
|---|---|---|
| `GET /api/projects/:project/contracts/:key?locale=` | Latest published version: `{ key, locale, version, html, placeholders }` | 404 |
| `GET /api/projects/:project/contracts/:key/versions/:version?locale=` | One earlier version, to show what a customer accepted | 404 |

A 404 covers both "no such contract" and "this project doesn't use it", so a flow can't probe other projects' contracts.

### What publish does on the server

1. Check the session and the legal editor role (401, 403).
2. Clean the HTML with DOMPurify, allowing only `h2 h3 p br strong em u ul ol li` (`ALLOWED_TAGS` in [src/lib/contracts.ts](src/lib/contracts.ts)).
3. Run `checkPublish`, the same function the editor runs: every field present, no unknown fields, text not empty, something changed, change note written, not based on an old version. A stale base gives 409; any other problem gives 422.
4. In one MongoDB transaction:
   - insert the new version into `contract_versions`;
   - update the contract with the filter `{ _id, "published.version": basedOnVersion }`. If nothing matched, someone published in between: abort and return 409. This closes the gap between the check and the write.
5. Return the updated contract.

## 4. Sequence flows

### 4.1 Sign in

```mermaid
sequenceDiagram
    actor U as Legal user
    participant App as Editor app
    participant SSO as Company SSO
    participant API as Contracts API

    U->>App: Open the editor
    App->>API: GET /api/session
    API-->>App: 401 (no session)
    App->>SSO: Redirect to sign in
    SSO-->>App: Back with identity and groups
    App->>API: Create session
    API-->>App: User and role (legal editor or read-only)
    App-->>U: Contract list
```

### 4.2 Edit and publish

```mermaid
sequenceDiagram
    actor L as Legal editor
    participant App as Editor app
    participant API as Contracts API
    participant DB as MongoDB

    L->>App: Open a contract
    App->>API: GET /api/contracts/:id and /versions
    API->>DB: findOne, find history
    API-->>App: Contract (live version N) and history
    L->>App: Edit text (fields are locked blocks)
    L->>App: Save draft
    App->>API: PUT /draft { html, basedOnVersion: N }
    API->>DB: Clean HTML, $set draft
    API-->>App: Contract with draft (flows still get N)
    L->>App: Publish with a change note
    App->>App: checkPublish shows any problem before sending
    App->>API: POST /publish { html, changeNote, basedOnVersion: N }
    API->>API: Role, clean HTML, checkPublish
    alt A check fails
        API-->>App: 422 with the problems
    else Someone published version N+1 first
        API-->>App: 409, and the app reloads to show N+1
    else All checks pass
        API->>DB: Transaction: insert version N+1, update contract where published.version = N
        API-->>App: Contract, live version N+1
        App-->>L: "Version N+1 is live"
    end
```

Restoring an earlier version uses the same path: the app saves that version's text as a draft, and legal publishes it as a new version.

### 4.3 A flow shows a contract and a customer accepts

```mermaid
sequenceDiagram
    actor C as Customer
    participant Flow as Project flow
    participant API as Contracts API
    participant DB as MongoDB

    C->>Flow: Reach the contract step
    Flow->>API: GET /api/projects/checkout/contracts/purchase-conditions?locale=en
    API->>DB: findOne({ key, locale, projects: "checkout" })
    alt Not found, or checkout doesn't use it
        API-->>Flow: 404
        Flow-->>C: Stop: the contract can't be shown
    else Found
        API-->>Flow: { version: 4, html, placeholders }
        Flow->>Flow: Fill every placeholder, escaping the values
        Flow-->>C: Show the contract
        C->>Flow: Accept
        Flow->>Flow: Store key, locale and version 4 with the acceptance
    end
```

### 4.4 Show what a customer accepted

```mermaid
sequenceDiagram
    actor S as Support or legal
    participant Flow as Project flow
    participant API as Contracts API
    participant DB as MongoDB

    S->>Flow: Open a customer's acceptance
    Flow->>Flow: Read the stored key, locale and version
    Flow->>API: GET /api/projects/checkout/contracts/purchase-conditions/versions/4?locale=en
    API->>DB: find contract by key and locale, then contract_versions { contractId, version: 4 }
    API-->>Flow: Exact text of version 4
    Flow-->>S: The text the customer saw, filled with their data
```

## 5. How the mock maps onto this

The mock is a static site on GitHub Pages, so it has no server and no database. Each real part is replaced by a stand-in in the browser that keeps the same shape:

```mermaid
flowchart LR
    browser([Browser]) --> routes[TanStack Router<br/>routes and loaders]
    routes --> mockapi[Mock API<br/>src/mock-api/api.ts]
    mockapi --> ls[(localStorage<br/>contracts<br/>contract_versions)]
    seed[mongo/*.json<br/>Extended JSON] -- "seed on first visit" --> ls
    seed -- "mongo/setup.js" --> mongo[(Real MongoDB)]
```

| Real part | In the mock | Where |
|---|---|---|
| Company SSO | An account picker with two demo users: Laura (legal editor) and Pablo (read-only). No password. | [src/routes/login.tsx](src/routes/login.tsx) |
| Session and role checks | Session kept in `localStorage`. The mock API checks the role on every write, as the real one would. | [src/mock-api/api.ts](src/mock-api/api.ts) |
| Contracts API | One async function per endpoint, with the same inputs, outputs and error codes. Each has the MongoDB query it stands for in a comment. | [src/mock-api/api.ts](src/mock-api/api.ts) |
| Publish checks | The same `checkPublish` runs in the editor and in the mock API. It has unit tests. | [src/lib/contracts.ts](src/lib/contracts.ts) |
| HTML cleaning on the server | DOMPurify with the same allowlist, run inside the mock API | [src/mock-api/api.ts](src/mock-api/api.ts) |
| MongoDB | The two collections, stored in `localStorage` and seeded from the same files a real MongoDB loads. Read on every call, so two tabs behave like two users on one server. | [src/mock-api/db.ts](src/mock-api/db.ts) |
| Validation rules and indexes | Only in a real MongoDB. Not simulated. | [mongo/setup.js](mongo/setup.js) |
| Transaction and conditional update | A version check before writing (409). Real concurrency only exists on a server. | `publish` in [src/mock-api/api.ts](src/mock-api/api.ts) |
| Project flows | The "What flows receive" tab calls the flow endpoint function for any project and shows the response, or the 404. | [src/components/contract-view.tsx](src/components/contract-view.tsx) |

**Not in the mock:** the version endpoint for flows (4.4), real SSO, service tokens, and audit of who viewed what.

### From mock to real

1. Build the endpoints in section 3, as TanStack Start server routes or in an existing service, using the queries noted in `src/mock-api/api.ts`.
2. Replace the body of each function in `src/mock-api/api.ts` with a `fetch` to its endpoint. Routes and components don't change, because they only call these functions.
3. Replace the account picker with SSO, and map SSO groups to the two roles.
4. Create the database with `mongo/setup.js`, without `SAMPLE_DATA`.
