import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Contract,
  checkPublish,
  fillPlaceholders,
  findPlaceholders,
} from "./contracts.ts";

const contract: Contract = {
  _id: "c1",
  key: "terms",
  locale: "en",
  title: "Terms",
  projects: ["app"],
  placeholders: [
    { name: "clientName", label: "Client name", example: "Ana" },
    { name: "startDate", label: "Start date", example: "1 May" },
  ],
  published: {
    version: 2,
    html: "<p>Hello {{clientName}}, from {{startDate}}.</p>",
    publishedAt: "",
    publishedBy: "",
  },
  draft: null,
};

test("finds each placeholder once", () => {
  assert.deepEqual(findPlaceholders("{{a}} {{b}} {{a}} {{ c }}"), ["a", "b"]);
});

test("a valid edit has no problems", () => {
  const html = "<p>Dear {{clientName}}, valid from {{startDate}}.</p>";
  assert.deepEqual(checkPublish(contract, html, "Wording"), []);
});

test("blocks missing, unknown and empty", () => {
  const problems = checkPublish(contract, "<p>{{clientname}}</p>", "x");
  assert.equal(problems.length, 4); // 2 missing, 1 unknown, empty text
  assert.match(problems.join(), /Missing field \{\{clientName\}\}/);
  assert.match(problems.join(), /Unknown field \{\{clientname\}\}/);
});

test("blocks no change, no note and a stale draft", () => {
  const stale = {
    ...contract,
    draft: { html: "", basedOnVersion: 1, updatedAt: "", updatedBy: "" },
  };
  const problems = checkPublish(stale, contract.published.html, " ");
  assert.equal(problems.length, 3);
});

test("fill escapes end-user values and keeps unknown fields", () => {
  assert.equal(
    fillPlaceholders("<p>{{clientName}} {{other}}</p>", {
      clientName: '<img src=x onerror="x">',
    }),
    "<p>&lt;img src=x onerror=&quot;x&quot;&gt; {{other}}</p>",
  );
});
