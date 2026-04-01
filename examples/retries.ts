/**
 * Run: npx tsx examples/retries.ts
 */
import { createClient } from "../src/index.js";

async function main(): Promise<void> {
  const api = createClient({
    baseURL: "https://httpbin.org",
    retries: 3,
    retryDelay: (attempt) => 200 * attempt,
    retryOn: (err, res) => {
      if (res && res.status >= 500) return true;
      return err != null;
    },
  });

  const data = await api.get("/get", { query: { retry: "demo" } });
  console.log(data);
}

void main();
