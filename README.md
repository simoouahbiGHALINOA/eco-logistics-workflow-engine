# ECO Logistics Workflow Engine

A small, dependency-free shipment lifecycle service. It validates each state change, records ordered movement events, and uses optimistic versions so concurrent operators cannot silently overwrite one another.

## Shipment lifecycle

```text
created -> booked -> picked_up -> in_transit -> delivered
   |          |          |
   +----------+----------+-> cancelled
```

`delivered` and `cancelled` are terminal. Pickup, transit, and delivery transitions require a location. Event times cannot move backwards.

## Run locally

Requires Node.js 20 or newer. No runtime or development dependencies are required.

```sh
npm ci
npm run lint
npm test
npm run build
npm start
```

The service listens on `http://127.0.0.1:4173`. Set `PORT` to change the port and `ECO_DATA_DIR` to change the JSON data directory (default: `.data/`).

## HTTP API

- `GET /health` — service health
- `GET /shipments` — list persisted shipments
- `POST /shipments` — create a shipment
- `GET /shipments/:id` — retrieve one shipment
- `POST /shipments/:id/transitions` — perform an allowed state transition

Create a shipment:

```sh
curl -X POST http://127.0.0.1:4173/shipments \
  -H "content-type: application/json" \
  -d '{"id":"S-1042","origin":"Rotterdam","destination":"Berlin","serviceLevel":"express"}'
```

Advance it with the version returned by the API:

```sh
curl -X POST http://127.0.0.1:4173/shipments/S-1042/transitions \
  -H "content-type: application/json" \
  -d '{"to":"booked","expectedVersion":0}'
```

Transition requests accept `to`, `expectedVersion`, optional `location`, `note`, and an optional ISO-8601 `at` timestamp. Conflicting versions return `409`; invalid lifecycle changes return `422`.

## Design and scope

The domain state machine is pure and independently testable. The HTTP adapter persists its shipment collection as JSON using serialized, atomic file replacement. See [the architecture notes](docs/architecture.md) and [the interactive project guide](https://simoouahbighalinoa.github.io/eco-logistics-workflow-engine/).

This is a local service starter, not a hosted fleet-management platform. Authentication, external carrier integrations, and multi-host storage are outside its scope.
