// Mock of the Contracts API in ARCHITECTURE.md: one function per endpoint, with the same
// inputs, outputs, checks and errors. Only the body is fake: it uses the in-browser collections
// in db.ts instead of fetch(). To go live, replace each body with a fetch to its endpoint.
import DOMPurify from "dompurify";
import {
  ALLOWED_ATTR,
  ALLOWED_TAGS,
  type Contract,
  type ContractVersion,
  checkPublish,
  isStale,
  type PublishInput,
  toFlowResponse,
} from "@/lib/contracts";
import { objectId, readDb, resetDb, writeDb } from "./db";

export type Role = "legal-editor" | "viewer";
export type User = {
  id: string;
  name: string;
  email: string;
  title: string;
  role: Role;
};

export const ROLE_LABEL: Record<Role, string> = {
  "legal-editor": "Legal editor",
  viewer: "Read-only",
};

// shortcut: fixed demo accounts instead of SSO; the real API gets the user and role from the SSO session.
export const DEMO_USERS: User[] = [
  {
    id: "u-laura",
    name: "Laura Gómez",
    email: "laura.legal@example.com",
    title: "Legal counsel",
    role: "legal-editor",
  },
  {
    id: "u-pablo",
    name: "Pablo Ruiz",
    email: "pablo.product@example.com",
    title: "Product manager",
    role: "viewer",
  },
];

export class ApiError extends Error {
  status: number;
  problems: string[];
  constructor(status: number, message: string, problems: string[] = []) {
    super(message);
    this.status = status;
    this.problems = problems;
  }
}

const SESSION_KEY = "contract-editor-session";

function sessionUser(): User | null {
  if (typeof localStorage === "undefined") return null;
  return (
    DEMO_USERS.find((u) => u.id === localStorage.getItem(SESSION_KEY)) ?? null
  );
}

function requireUser(): User {
  const user = sessionUser();
  if (!user) throw new ApiError(401, "Sign in first.");
  return user;
}

function requireEditor(): User {
  const user = requireUser();
  if (user.role !== "legal-editor")
    throw new ApiError(403, "Only legal editors can change contracts.");
  return user;
}

function findContract(id: string): Contract {
  // db.contracts.findOne({ _id: ObjectId(id) })
  const contract = readDb().contracts.find((c) => c._id === id);
  if (!contract) throw new ApiError(404, "contract_not_found");
  return contract;
}

function updateContract(id: string, change: Partial<Contract>): Contract {
  // db.contracts.updateOne({ _id: ObjectId(id) }, { $set: change })
  const db = readDb();
  const updated = { ...findContract(id), ...change };
  writeDb({
    ...db,
    contracts: db.contracts.map((c) => (c._id === id ? updated : c)),
  });
  return updated;
}

// The API cleans every save, whatever the editor sent.
const clean = (html: string) =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR });

// ---------- Session (real: SSO) ----------

// GET /api/session
export async function getSession(): Promise<User | null> {
  return sessionUser();
}

// POST /api/session (real: redirect to SSO and back)
export async function login(userId: string): Promise<User> {
  const user = DEMO_USERS.find((u) => u.id === userId);
  if (!user) throw new ApiError(400, "Unknown account.");
  localStorage.setItem(SESSION_KEY, user.id);
  return user;
}

// DELETE /api/session
export async function logout(): Promise<void> {
  localStorage.removeItem(SESSION_KEY);
}

// ---------- Editor API (signed-in users) ----------

// GET /api/contracts
export async function listContracts(): Promise<Contract[]> {
  requireUser();
  // db.contracts.find().sort({ title: 1 })
  return [...readDb().contracts].sort((a, b) => a.title.localeCompare(b.title));
}

// GET /api/contracts/:id
export async function getContract(id: string): Promise<Contract> {
  requireUser();
  return findContract(id);
}

// GET /api/contracts/:id/versions
export async function listVersions(id: string): Promise<ContractVersion[]> {
  requireUser();
  // db.contract_versions.find({ contractId: ObjectId(id) }).sort({ version: -1 })
  return readDb()
    .contract_versions.filter((v) => v.contractId === id)
    .sort((a, b) => b.version - a.version);
}

// PUT /api/contracts/:id/draft   { html, basedOnVersion }   legal editors only
export async function saveDraft(
  id: string,
  input: { html: string; basedOnVersion: number },
): Promise<Contract> {
  const user = requireEditor();
  return updateContract(id, {
    draft: {
      html: clean(input.html),
      basedOnVersion: input.basedOnVersion,
      updatedAt: new Date().toISOString(),
      updatedBy: user.email,
    },
  });
}

// DELETE /api/contracts/:id/draft   legal editors only
export async function discardDraft(id: string): Promise<Contract> {
  requireEditor();
  return updateContract(id, { draft: null });
}

// POST /api/contracts/:id/publish   { html, changeNote, basedOnVersion }   legal editors only
// 409 if another version went live first, 422 if any other check fails.
export async function publish(
  id: string,
  input: PublishInput,
): Promise<Contract> {
  const user = requireEditor();
  const contract = findContract(id);
  const html = clean(input.html);
  const problems = checkPublish(contract, { ...input, html });
  if (problems.length) {
    const conflict = isStale(contract, input.basedOnVersion);
    throw new ApiError(
      conflict ? 409 : 422,
      conflict
        ? "Someone published a newer version first."
        : "The contract can't be published yet.",
      problems,
    );
  }

  const published = {
    version: contract.published.version + 1,
    html,
    publishedAt: new Date().toISOString(),
    publishedBy: user.email,
  };
  // Real API: both writes in one MongoDB transaction.
  // db.contract_versions.insertOne({ contractId, ...published, changeNote })
  // db.contracts.updateOne({ _id, "published.version": basedOnVersion }, { $set: { published, draft: null } })
  const db = readDb();
  writeDb({
    ...db,
    contract_versions: [
      ...db.contract_versions,
      {
        _id: objectId(),
        contractId: id,
        changeNote: input.changeNote.trim(),
        ...published,
      },
    ],
  });
  return updateContract(id, { published, draft: null });
}

// ---------- Flow API (called by project flows with a service token, never by legal) ----------

// GET /api/projects/:project/contracts/:key?locale=
export async function getFlowContract(
  project: string,
  key: string,
  locale: string,
) {
  // db.contracts.findOne({ key, locale, projects: project })
  const contract = readDb().contracts.find(
    (c) => c.key === key && c.locale === locale && c.projects.includes(project),
  );
  if (!contract) throw new ApiError(404, "contract_not_found");
  return toFlowResponse(contract);
}

// ---------- Demo only ----------

export function resetDemo() {
  resetDb();
}
