import { sha256Hex } from "@tenmon/core";
import { describe, expect, it } from "vitest";
import { buildEvidence, githubStore, nullStore, evidencePath, type Evidence } from "../lib/evidence-core";

const TOKEN = "github_pat_TEST_SECRET_VALUE";
const ev = (): Evidence =>
  buildEvidence({
    kind: "verdict",
    canonical: '{"a":"1"}',
    summary: { verdict: "PASS" },
    memo: "tenmon:v1 verdict=PASS",
    signature: "5ig",
    sources: { slot: 1 },
    codeCommit: "abc123",
    now: () => new Date("2026-12-11T10:00:00.000Z"),
  });

type Call = { url: string; init: RequestInit };
function fakeFetch(statuses: number[], body: unknown = {}): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  let i = 0;
  const f = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const status = statuses[Math.min(i++, statuses.length - 1)]!;
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fetch: f, calls };
}

describe("evidence", () => {
  it("buildEvidence: schema listgate-evidence/1, hash = sha256(canonical), devnet, UTC time", () => {
    const e = ev();
    expect(e).toMatchObject({ schema: "listgate-evidence/1", kind: "verdict", network: "devnet", createdAt: "2026-12-11T10:00:00.000Z", codeCommit: "abc123" });
    expect(e.hash).toBe(sha256Hex('{"a":"1"}'));
    expect(e.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(evidencePath(e)).toBe(`evidence/verdict/${e.hash}.json`);
  });

  it("githubStore PUTs the file to the evidence repo and branch with a bearer token", async () => {
    const { fetch, calls } = fakeFetch([201]);
    const r = await githubStore({ token: TOKEN, repo: "Axlnd3r/listgate-evidence", branch: "main", fetch }).put(ev());
    expect(r).toMatchObject({ persisted: true, path: `evidence/verdict/${ev().hash}.json` });
    expect(r.url).toBe(`https://github.com/Axlnd3r/listgate-evidence/blob/main/evidence/verdict/${ev().hash}.json`);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`https://api.github.com/repos/Axlnd3r/listgate-evidence/contents/evidence/verdict/${ev().hash}.json`);
    expect(calls[0]!.init.method).toBe("PUT");
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe(`Bearer ${TOKEN}`);
    const body = JSON.parse(String(calls[0]!.init.body)) as { content: string; branch: string; message: string };
    expect(body.branch).toBe("main");
    expect(JSON.parse(Buffer.from(body.content, "base64").toString("utf8"))).toEqual(ev());
  });

  it("an existing file (422) counts as stored; a conflict (409) is retried once", async () => {
    expect(await githubStore({ token: TOKEN, repo: "o/r", branch: "main", fetch: fakeFetch([422], { message: 'Invalid request.\n\n"sha" wasn\'t supplied.' }).fetch }).put(ev())).toMatchObject({ persisted: true, reason: "already stored" });
    const twice = fakeFetch([409, 201]);
    expect(await githubStore({ token: TOKEN, repo: "o/r", branch: "main", fetch: twice.fetch, retryMs: 1 }).put(ev())).toMatchObject({ persisted: true });
    expect(twice.calls).toHaveLength(2);
  });

  it("failures are reported, never thrown, and never contain the token", async () => {
    const r = await githubStore({ token: TOKEN, repo: "o/r", branch: "main", fetch: fakeFetch([500]).fetch }).put(ev());
    expect(r.persisted).toBe(false);
    expect(r.reason).toMatch(/HTTP 500/);
    const boom = (async () => {
      throw new Error(`network down for ${TOKEN}`);
    }) as unknown as typeof fetch;
    const r2 = await githubStore({ token: TOKEN, repo: "o/r", branch: "main", fetch: boom }).put(ev());
    expect(r2.persisted).toBe(false);
    expect(JSON.stringify(r2)).not.toContain(TOKEN);
  });

  it("nullStore: not configured, says why", async () => {
    expect(await nullStore("EVIDENCE_GITHUB_TOKEN is empty").put(ev())).toEqual({ persisted: false, reason: "evidence storage is not configured (EVIDENCE_GITHUB_TOKEN is empty)" });
  });
});
