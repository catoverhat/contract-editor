// The contract between the editor and the flows. PROPOSAL.md documents the same shapes.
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

// Every rule here must also run on the server before writing to Mongo.
export function checkPublish(
  contract: Contract,
  html: string,
  changeNote: string,
): string[] {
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
  if (
    contract.draft &&
    contract.draft.basedOnVersion !== contract.published.version
  )
    problems.push(
      `Version ${contract.published.version} was published after this draft started. Review it before publishing.`,
    );
  if (!changeNote.trim()) problems.push("Write what changed and why.");
  return problems;
}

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
