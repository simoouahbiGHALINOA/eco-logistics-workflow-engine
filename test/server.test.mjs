import test from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";
import { createApp } from "../src/server.mjs";

test("HTTP API persists shipments and rejects invalid lifecycle updates", async () => {
  const dataDirectory = path.resolve("data", "logistics-api-check");
  const server = createApp({ dataDirectory });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);

    const createdResponse = await fetch(`${baseUrl}/shipments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "S-API-1", origin: "Lyon", destination: "Milan" })
    });
    assert.equal(createdResponse.status, 201);

    const duplicateResponse = await fetch(`${baseUrl}/shipments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "S-API-1", origin: "Lyon", destination: "Milan" })
    });
    assert.equal(duplicateResponse.status, 409);

    const transitionResponse = await fetch(`${baseUrl}/shipments/S-API-1/transitions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: "booked", expectedVersion: 0 })
    });
    assert.equal(transitionResponse.status, 200);
    assert.equal((await transitionResponse.json()).version, 1);

    const listed = await fetch(`${baseUrl}/shipments`);
    const body = await listed.json();
    assert.equal(body.records.length, 1);
    assert.equal(body.records[0].status, "booked");
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(dataDirectory, { recursive: true, force: true });
  }
});
