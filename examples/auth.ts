/**
 * Run: npx tsx examples/auth.ts
 */
import { createClient, createAuthHeaders } from "../src/index.js";

async function main(): Promise<void> {
  const api = createClient({
    baseURL: "https://httpbin.org",
    headers: createAuthHeaders({
      bearer: process.env["TOKEN"] ?? "demo-token",
    }),
  });

  const res = await api.get("/bearer", { parseAs: "json" });
  console.log(res);
}

void main();
