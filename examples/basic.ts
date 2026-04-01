/**
 * Run from package root: npx tsx examples/basic.ts
 */
import { createClient, VoltFetchError } from "../src/index.js";

async function main(): Promise<void> {
  const api = createClient({
    baseURL: "https://httpbin.org",
    timeout: 10_000,
    headers: { Accept: "application/json" },
  });

  try {
    const data = await api.get<{ url: string }>("/get", {
      query: { foo: "bar" },
    });
    console.log("GET /get:", data.url);
  } catch (e) {
    if (e instanceof VoltFetchError) {
      console.error(e.code, e.message);
    } else {
      console.error(e);
    }
  }
}

void main();
