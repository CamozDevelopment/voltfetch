/**
 * Run: npx tsx examples/caching.ts
 */
import { createClient } from "../src/index.js";

async function main(): Promise<void> {
  const api = createClient({
    baseURL: "https://httpbin.org",
    cache: "memory",
    cacheTTL: 60_000,
    dedupe: true,
  });

  const a = await api.get("/uuid");
  const b = await api.get("/uuid");
  console.log("Same cached payload:", JSON.stringify(a) === JSON.stringify(b));

  api.cacheStore?.clear();
  const c = await api.get("/uuid");
  console.log("After clear differs:", JSON.stringify(a) !== JSON.stringify(c));
}

void main();
