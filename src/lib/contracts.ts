// The contract between the editor, the API and the flows. ARCHITECTURE.md documents the same shapes.
// No imports on purpose: the test runs this file directly with Node.

export type Placeholder = {
  name: string; // what the flow fills in: {{name}}
  label: string; // what legal sees
  example: string; // used in the preview
};

export type Contract = {
  _id: string;
  key: string; // stable id the flows call; never edited by legal
  locale: string;
  title: string;
  projects: string[]; // projects whose flows are allowed to call this contract
  placeholders: Placeholder[];
  published: {
    version: number;
    html: string;
    publishedAt: string;
    publishedBy: string;
  };
  draft: {
    html: string;
    basedOnVersion: number;
    updatedAt: string;
    updatedBy: string;
  } | null;
};

export type ContractVersion = {
  _id: string;
  contractId: string;
  version: number;
  html: string;
  changeNote: string;
  publishedAt: string;
  publishedBy: string;
};

const PLACEHOLDER = /\{\{(\w+)\}\}/g;

export function findPlaceholders(html: string): string[] {
  return [...new Set([...html.matchAll(PLACEHOLDER)].map((m) => m[1]))];
}

// The only tags and attributes a contract may contain. The API cleans every save with this list.
export const ALLOWED_TAGS = [
  "h2",
  "h3",
  "p",
  "br",
  "strong",
  "em",
  "u",
  "ul",
  "ol",
  "li",
];
export const ALLOWED_ATTR = ["start"];

export type PublishInput = {
  html: string;
  changeNote: string;
  basedOnVersion: number; // the live version the editor started from
};

// Run by the editor to explain, and by the API to enforce, before anything is written.
export function checkPublish(
  contract: Contract,
  input: PublishInput,
): string[] {
  const { html, changeNote, basedOnVersion } = input;
  const problems: string[] = [];
  const expected = contract.placeholders.map((p) => p.name);
  const found = findPlaceholders(html);

  for (const name of expected) {
    if (!found.includes(name))
      problems.push(
        `Missing field {{${name}}}: flows send it and it must appear in the text.`,
      );
  }
  for (const name of found) {
    if (!expected.includes(name))
      problems.push(
        `Unknown field {{${name}}}: no flow sends it, so it would show as raw text.`,
      );
  }
  if (!html.replace(/<[^>]*>|\{\{\w+\}\}/g, "").trim())
    problems.push("The contract text is empty.");
  if (html === contract.published.html)
    problems.push("Nothing changed since the published version.");
  if (isStale(contract, basedOnVersion))
    problems.push(
      `Version ${contract.published.version} went live after this draft was started on version ${basedOnVersion}. Check History, then save the draft again to confirm it.`,
    );
  if (!changeNote.trim()) problems.push("Write what changed and why.");
  return problems;
}

export const isStale = (contract: Contract, basedOnVersion: number) =>
  basedOnVersion !== contract.published.version;

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

// What a flow does with the HTML it receives. Values are escaped: they come from end users.
export function fillPlaceholders(
  html: string,
  values: Record<string, string>,
): string {
  return html.replace(PLACEHOLDER, (match, name: string) =>
    name in values
      ? values[name].replace(/[&<>"']/g, (c) => ESCAPES[c])
      : match,
  );
}

// The response a flow gets from GET /projects/{project}/contracts/{key}?locale=…
export function toFlowResponse(contract: Contract) {
  return {
    key: contract.key,
    locale: contract.locale,
    version: contract.published.version,
    html: contract.published.html,
    placeholders: contract.placeholders.map((p) => p.name),
  };
}
