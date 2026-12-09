# Logistics workflow architecture

## Responsibilities

```text
HTTP request
    |
    v
src/server.mjs ---- parses routes and JSON, maps domain errors to HTTP
    |
    +---- src/domain.mjs ---- shipment invariants and transition state machine
    |
    +---- src/store.mjs ----- serialized JSON reads and atomic replacement
```

The domain module has no file, network, or clock dependency: callers may inject an event time to make transitions deterministic in tests. The server owns persistence and the default clock.

## Aggregate and invariants

A shipment has an identifier, origin, destination, service level, current status, monotonically increasing version, and append-only event list. Creation always starts in `created`; clients cannot create a shipment in a later state.

Allowed edges are `created -> booked|cancelled`, `booked -> picked_up|cancelled`, `picked_up -> in_transit|cancelled`, and `in_transit -> delivered`. The final two lifecycle outcomes are terminal. Movement states require a location. A transition rejects an earlier timestamp or a stale `expectedVersion`.

## Persistence and HTTP behavior

The JSON store serializes read-modify-write transactions within one process and writes a uniquely named sibling file before renaming it over the collection file. This prevents partial JSON files on interruption and lost updates from concurrent requests in the same process. It is intentionally not a distributed lock or multi-host database.

`POST /shipments/:id/transitions` performs the lookup, version check, state validation, and replacement in one serialized transaction. Domain validation errors are returned as `422`; malformed requests as `400`; duplicate IDs and stale versions as `409`; unknown routes or shipment IDs as `404`.

## Quality checks

`npm run lint` syntax-checks application and test modules. `npm test` covers state edges, event ordering, optimistic concurrency, and the HTTP/persistence boundary. `npm run build` verifies the runtime modules load without starting a listener.
