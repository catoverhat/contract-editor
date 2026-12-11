// Creates the contracts collections with their validation rules and indexes.
// With SAMPLE_DATA=1 it also loads the sample contracts into an empty database (development only).
//
// Run from the repo root:
//   mongosh "mongodb://localhost:27017/contract_editor" mongo/setup.js
//   SAMPLE_DATA=1 mongosh "mongodb://localhost:27017/contract_editor" mongo/setup.js
//
// Safe to rerun: it never drops or changes documents. On an existing database it only
// updates the validation rules and adds missing indexes.

const fs = require("fs");

const date = { bsonType: "date" };
const text = { bsonType: "string", minLength: 1 };
const version = { bsonType: ["int", "long"], minimum: 1 };

// What every document in `contracts` must look like. The flows depend on this shape.
const contracts = {
  bsonType: "object",
  required: [
    "key",
    "locale",
    "title",
    "projects",
    "placeholders",
    "published",
    "draft",
  ],
  additionalProperties: false,
  properties: {
    _id: { bsonType: "objectId" },
    key: { bsonType: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" },
    locale: { bsonType: "string", pattern: "^[a-z]{2}(-[A-Z]{2})?$" },
    title: text,
    projects: {
      bsonType: "array",
      minItems: 1,
      uniqueItems: true,
      items: { bsonType: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" },
    },
    placeholders: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["name", "label", "example"],
        additionalProperties: false,
        properties: {
          name: { bsonType: "string", pattern: "^[A-Za-z]\\w*$" },
          label: text,
          example: { bsonType: "string" },
        },
      },
    },
    published: {
      bsonType: "object",
      required: ["version", "html", "publishedAt", "publishedBy"],
      additionalProperties: false,
      properties: { version, html: text, publishedAt: date, publishedBy: text },
    },
    draft: {
      bsonType: ["object", "null"],
      required: ["html", "basedOnVersion", "updatedAt", "updatedBy"],
      additionalProperties: false,
      properties: {
        html: text,
        basedOnVersion: version,
        updatedAt: date,
        updatedBy: text,
      },
    },
  },
};

// One document per published version. The API only ever inserts here.
const contractVersions = {
  bsonType: "object",
  required: [
    "contractId",
    "version",
    "html",
    "changeNote",
    "publishedAt",
    "publishedBy",
  ],
  additionalProperties: false,
  properties: {
    _id: { bsonType: "objectId" },
    contractId: { bsonType: "objectId" },
    version,
    html: text,
    changeNote: text,
    publishedAt: date,
    publishedBy: text,
  },
};

function ensureCollection(name, schema) {
  const validator = { $jsonSchema: schema };
  if (db.getCollectionNames().includes(name)) {
    db.runCommand({ collMod: name, validator, validationLevel: "strict" });
  } else {
    db.createCollection(name, { validator, validationLevel: "strict" });
  }
}

ensureCollection("contracts", contracts);
ensureCollection("contract_versions", contractVersions);

// Flows find a contract by key + locale; each pair exists once.
db.contracts.createIndex({ key: 1, locale: 1 }, { unique: true });
// "Which contracts does this project use?" and the project check on every flow read.
db.contracts.createIndex({ projects: 1 });
// History of one contract, newest first; a version number exists once per contract.
db.contract_versions.createIndex(
  { contractId: 1, version: -1 },
  { unique: true },
);

if (process.env.SAMPLE_DATA !== "1") {
  print("Sample data not requested (set SAMPLE_DATA=1 to load it).");
} else if (db.contracts.countDocuments() === 0) {
  const load = (file) => EJSON.parse(fs.readFileSync(`mongo/${file}`, "utf8"));
  db.contracts.insertMany(load("contracts.json"));
  db.contract_versions.insertMany(load("contract_versions.json"));
  print("Loaded the sample contracts.");
} else {
  print("contracts already has documents: sample data not loaded.");
}

print(
  `contracts: ${db.contracts.countDocuments()}, contract_versions: ${db.contract_versions.countDocuments()}`,
);
