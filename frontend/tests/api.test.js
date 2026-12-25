import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { apiRequest } from "../src/Api.js";
import { customFetch, ApiError } from "../api/api-client-react/src/custom-fetch.js";

async function endpoint(t) {
  const server = createServer(async (req, res) => {
    if (req.url === "/empty") return res.writeHead(204).end();
    if (req.url === "/photo") return res.writeHead(200, { "Content-Type": "image/png" }).end(Buffer.from([0, 255]));
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const failure = req.url === "/error";
    res.writeHead(failure ? 422 : 200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(failure ? { error: "Invalid input" } : {
      body: Buffer.concat(chunks).toString(),
      method: req.method,
      token: req.headers.authorization,
      type: req.headers["content-type"],
    }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}

test("Axios preserves JSON, HTTP errors, empty bodies and photos", async (t) => {
  const url = await endpoint(t);
  const body = JSON.stringify({ name: "مرطّب" });
  const result = await customFetch(url, { method: "PUT", body });
  assert.equal(result.body, body);
  assert.equal(result.method, "PUT");
  assert.equal(result.type, "application/json");
  assert.equal(await customFetch(url + "/empty"), null);
  const photo = await customFetch(url + "/photo", { responseType: "blob" });
  assert.deepEqual([...new Uint8Array(await photo.arrayBuffer())], [0, 255]);
  await assert.rejects(customFetch(url + "/error"), (e) =>
    e instanceof ApiError && e.status === 422 && e.data.error === "Invalid input");
});

test("multipart uploads preserve the boundary and never persist bearer tokens", async (t) => {
  const url = await endpoint(t);
  const body = new FormData();
  body.append("name", "test-item");
  const res = await apiRequest(url, { method: "POST", body, headers: { Authorization: "Bearer local-test" } });
  const data = await res.json();
  assert.match(data.type, /^multipart\/form-data; boundary=/);
  assert.match(data.body, /test-item/);
  assert.equal(data.token, "Bearer local-test");
  assert.equal((await (await apiRequest(url)).json()).token, undefined);
  await assert.rejects(apiRequest(url, { signal: AbortSignal.abort() }), { name: "AbortError" });
});
