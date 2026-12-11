"use client";

import { diffWords } from "diff";

// Legal compares wording, not markup: diff the visible text, one line per block.
function toText(html: string) {
  const withBreaks = html.replace(/<\/(p|h[1-6])>/g, "$&\n");
  return (
    new DOMParser().parseFromString(withBreaks, "text/html").body.textContent ??
    ""
  );
}

export function VersionDiff({
  before,
  after,
}: {
  before: string;
  after: string;
}) {
  const parts = diffWords(toText(before), toText(after));
  return (
    <div className="whitespace-pre-wrap rounded-md border bg-background p-4 text-sm leading-relaxed">
      {parts.map((p, i) =>
        p.added ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: diff parts have no id and never reorder
          <ins key={i} className="bg-green-100 text-green-900 no-underline">
            {p.value}
          </ins>
        ) : p.removed ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: diff parts have no id and never reorder
          <del key={i} className="bg-red-100 text-red-900">
            {p.value}
          </del>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: diff parts have no id and never reorder
          <span key={i}>{p.value}</span>
        ),
      )}
    </div>
  );
}
