import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../core/api.ts";
import { provider } from "../core/model.ts";
import { examples, LIMIT } from "../core/meeting.ts";
import { localReport } from "../core/local.ts";

const url = "https://notes.example/api/summary";
const env = { OPENAI_API_KEY: "unit-test-placeholder" };
const source = examples[0].text;
const req = (text: unknown = source) =>
  new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
const allow = async () => true;
const result = localReport(source);
const fake = (value: unknown) =>
  Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(value) } }] });

test("Configuration exposes provider only", async () => {
  const res = await handle(new Request(url), env);
  assert.deepEqual(await res.json(), { provider: "openai" });
  assert.equal(provider({ DEEPSEEK_API_KEY: "fixture" }), "deepseek");
  assert.equal(provider({ ...env, DEMO_ONLY: "1" }), "local");
  assert.equal((await handle(req(), {})).status, 503);
});
test("Invalid input does not reserve a provider call", async () => {
  let spent = 0;
  const count = async () => {
    spent++;
    return false;
  };
  for (const sample of [null, 42, "", [], {}, " \t\n"]) {
    assert.equal((await handle(req(sample), env, count)).status, 400);
  }
  assert.equal((await handle(req("x".repeat(LIMIT + 1)), env, count)).status, 413);
  assert.equal(spent, 0);
});
test("Invalid JSON, content type, request method, and oversized byte stream", async () => {
  const post = (body: string, type = "application/json") =>
    handle(new Request(url, { method: "POST", headers: { "Content-Type": type }, body }), env);
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("hello", "text/plain")).status, 415);
  assert.equal((await post("x".repeat(200000))).status, 413);
  assert.equal((await handle(new Request(url, { method: "DELETE" }), env)).status, 405);
});
test("Block cross-origin submissions", async () => {
  const r = req();
  r.headers.set("Origin", "https://other.example");
  assert.equal((await handle(r, env)).status, 403);
});
test("OpenAI contract, exact source and no persistent response cache", async () => {
  let calls = 0;
  const res = await handle(req(), env, allow, async (endpoint, options) => {
    calls++;
    assert.equal(endpoint, "https://api.openai.com/v1/chat/completions");
    const sent = JSON.parse(String(options?.body));
    assert.equal(sent.store, false);
    assert.equal(sent.messages[1].content, source);
    assert.equal(sent.response_format.json_schema.strict, true);
    return fake(result);
  });
  assert.equal(calls, 1);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control")!, /no-store/);
  assert.deepEqual(await res.json(), { provider: "openai", result });
});
test("DeepSeek contract uses a separate endpoint, preserves nullable fields", async () => {
  const res = await handle(req(), { DEEPSEEK_API_KEY: "fixture" }, allow, async (endpoint, options) => {
    assert.equal(endpoint, "https://api.deepseek.com/chat/completions");
    assert.equal(JSON.parse(String(options?.body)).response_format.type, "json_object");
    return fake(result);
  });
  assert.deepEqual(await res.json(), { provider: "deepseek", result });
});
test("Do not silently replace a failed generation with the rules preview", async () => {
  for (const value of [
    null,
    { tasks: "bad" },
    { ...result, tasks: [{ ...result.tasks[0], quote: "not in source" }] },
  ]) {
    const res = await handle(req(), env, allow, async () => fake(value));
    assert.equal(res.status, 502);
    assert.ok("error" in ((await res.json()) as object));
  }
});
test("An exhausted or unavailable quota fails closed", async () => {
  let called = false;
  for (const limit of [
    async () => false,
    async () => {
      throw new Error();
    },
  ]) {
    const res = await handle(req(), env, limit, async () => {
      called = true;
      return fake(result);
    });
    assert.ok([429, 503].includes(res.status));
  }
  assert.equal(called, false);
});
test("Provider details and input never leak in error responses", async () => {
  for (const status of [401, 402, 403, 429, 500]) {
    const res = await handle(
      req(),
      env,
      allow,
      async () => new Response("private upstream error " + source, { status }),
    );
    const body = await res.text();
    assert.ok(res.status >= 400);
    assert.ok(
      !body.includes(source) && !body.includes("private upstream") && !body.includes(env.OPENAI_API_KEY),
    );
  }
});
test("Client abort propagates to the language model", async () => {
  const abort = new AbortController();
  const r = new Request(req(), { signal: abort.signal });
  const res = await handle(r, env, allow, async (_, options) => {
    abort.abort();
    options!.signal!.throwIfAborted();
    return fake(result);
  });
  assert.equal(res.status, 504);
});
test("Depleted credit and temporary throttling require different guidance", async () => {
  for (const [code, status, message] of [
    ["credit_balance_exhausted", 503, "балансе"],
    ["insufficient_quota", 503, "балансе"],
    ["rate_limit_exceeded", 429, "минуту"],
  ] as const) {
    const res = await handle(req(), env, allow, async () =>
      Response.json({ error: { code, message: "do not echo this" } }, { status: 429 }),
    );
    assert.equal(res.status, status);
    const body = await res.text();
    assert.ok(body.includes(message) && !body.includes("do not echo"));
  }
});
test("Public host works behind a proxy and after Next.js loopback normalization", async () => {
  for (const [host, protocol, origin, status] of [
    ["127.0.0.1:3281", "http", "http://127.0.0.1:3281", 200],
    ["notes.example", "https", "https://notes.example", 200],
    ["notes.example", "https", "http://notes.example", 403],
    ["notes.example", "https", "https://notes.example.other", 403],
    ["notes.example", "https", "null", 403],
  ] as const) {
    const r = new Request("http://localhost:3281/api/summary", {
      method: "POST",
      headers: { host, origin, "x-forwarded-proto": protocol, "content-type": "application/json" },
      body: JSON.stringify({ text: source }),
    });
    const res = await handle(r, env, allow, async () => fake(result));
    assert.equal(res.status, status);
  }
});
