// Stand-in for MongoDB: the same two collections, kept in localStorage.
// Seeded from mongo/*.json, the files mongo/setup.js loads into a real MongoDB.
import type { Contract, ContractVersion } from "@/lib/contracts";
import versionsSeed from "../../mongo/contract_versions.json";
import contractsSeed from "../../mongo/contracts.json";

export type Db = {
  contracts: Contract[];
  contract_versions: ContractVersion[];
};

const KEY = "contract-editor-db-v2";

// MongoDB Extended JSON to plain values: {"$oid": "…"} and {"$date": "…"} become strings.
function fromExtendedJson<T>(value: unknown): T {
  return JSON.parse(JSON.stringify(value), (_key, v) => {
    if (v && typeof v === "object" && "$oid" in v) return v.$oid;
    if (v && typeof v === "object" && "$date" in v) return v.$date;
    return v;
  });
}

const seed = (): Db => ({
  contracts: fromExtendedJson(contractsSeed),
  contract_versions: fromExtendedJson(versionsSeed),
});

// Read on every call, not cached: two tabs then share one "database", like two users on one server.
export function readDb(): Db {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? JSON.parse(saved) : seed();
  } catch {
    return seed(); // unreadable demo data: start again from the seed
  }
}

export function writeDb(db: Db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function resetDb() {
  localStorage.removeItem(KEY);
}

// Same shape as a MongoDB ObjectId: 4-byte timestamp + 8 random bytes, as hex.
export function objectId() {
  const time = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, "0");
  const random = [...crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return time + random;
}
