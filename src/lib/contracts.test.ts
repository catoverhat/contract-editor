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
  assert.deepEqual(
    checkPublish(contract, { html, changeNote: "Wording", basedOnVersion: 2 }),
    [],
  );
});

test("blocks missing, unknown and empty", () => {
  const problems = checkPublish(contract, {
    html: "<p>{{clientname}}</p>",
    changeNote: "x",
    basedOnVersion: 2,
  });
  assert.equal(problems.length, 4); // 2 missing, 1 unknown, empty text
  assert.match(problems.join(), /Missing field \{\{clientName\}\}/);
  assert.match(problems.join(), /Unknown field \{\{clientname\}\}/);
});

test("blocks no change and no note", () => {
  const problems = checkPublish(contract, {
    html: contract.published.html,
    changeNote: " ",
    basedOnVersion: 2,
  });
  assert.equal(problems.length, 2);
});

test("blocks an editor that started before the live version", () => {
  const html = "<p>Dear {{clientName}}, valid from {{startDate}}.</p>";
  const problems = checkPublish(contract, {
    html,
    changeNote: "x",
    basedOnVersion: 1,
  });
  assert.equal(problems.length, 1);
  assert.match(
    problems[0],
    /Version 2 went live after this draft was started on version 1/,
  );
});

test("fill escapes end-user values and keeps unknown fields", () => {
  assert.equal(
    fillPlaceholders("<p>{{clientName}} {{other}}</p>", {
      clientName: '<img src=x onerror="x">',
    }),
    "<p>&lt;img src=x onerror=&quot;x&quot;&gt; {{other}}</p>",
  );
});
