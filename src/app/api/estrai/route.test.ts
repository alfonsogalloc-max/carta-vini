import { afterEach, describe, expect, it } from "vitest";
import { POST } from "./route";

const req = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/estrai", { method: "POST", headers, body: new FormData() });

describe("/api/estrai", () => {
  afterEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });

  it("senza chiave API risponde 503 con un messaggio chiaro", async () => {
    const res = await POST(req());
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/ANTHROPIC_API_KEY/);
  });

  it("senza login risponde 401", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    const res = await POST(req());
    expect(res.status).toBe(401);
  });
});
