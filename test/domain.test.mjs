import test from "node:test";
import assert from "node:assert/strict";
import { createShipment, transitionShipment } from "../src/domain.mjs";

test("shipment follows only the declared state transitions and increments its version", () => {
  const created = createShipment(
    { id: "S-1042", origin: "Rotterdam", destination: "Berlin", serviceLevel: "express" },
    "2026-01-01T08:00:00Z"
  );
  const booked = transitionShipment(created, { to: "booked" }, "2026-01-01T08:10:00Z");
  const pickedUp = transitionShipment(
    booked,
    { to: "picked_up", location: "Rotterdam depot", expectedVersion: 1 },
    "2026-01-01T09:00:00Z"
  );

  assert.equal(created.status, "created");
  assert.equal(created.version, 0);
  assert.equal(pickedUp.status, "picked_up");
  assert.equal(pickedUp.version, 2);
  assert.equal(pickedUp.events.length, 3);
});

test("shipment creation rejects incomplete or impossible routes", () => {
  assert.throws(() => createShipment({ id: "S-1", origin: "Paris" }), /destination/);
  assert.throws(
    () => createShipment({ id: "S-1", origin: "Paris", destination: "paris" }),
    /must differ/
  );
});

test("transition validation protects terminal states, event order, and concurrent updates", () => {
  const created = createShipment(
    { id: "S-2", origin: "Oslo", destination: "Stockholm" },
    "2026-02-01T08:00:00Z"
  );
  const booked = transitionShipment(created, { to: "booked" }, "2026-02-01T08:05:00Z");

  assert.throws(() => transitionShipment(created, { to: "delivered", location: "Stockholm" }), /not allowed/);
  assert.throws(
    () => transitionShipment(booked, { to: "picked_up", expectedVersion: 0, location: "Oslo" }),
    (error) => error.statusCode === 409
  );
  assert.throws(
    () => transitionShipment(booked, { to: "picked_up", location: "Oslo" }, "2026-02-01T08:04:00Z"),
    /cannot precede/
  );
  assert.throws(() => transitionShipment(booked, { to: "picked_up" }), /location is required/);
});
