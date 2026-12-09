const transitions = {
  created: new Set(["booked", "cancelled"]),
  booked: new Set(["picked_up", "cancelled"]),
  picked_up: new Set(["in_transit", "cancelled"]),
  in_transit: new Set(["delivered"]),
  delivered: new Set(),
  cancelled: new Set()
};

const serviceLevels = new Set(["standard", "express", "cold_chain"]);

function requiredText(value, field, maximum = 160) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maximum) {
    throw new TypeError(`${field} must be a non-empty string of at most ${maximum} characters`);
  }
  return value.trim();
}

function parseTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("at must be a valid date-time");
  return date.toISOString();
}

export function createShipment(input, at = new Date().toISOString()) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("shipment must be an object");
  }
  const id = requiredText(input.id, "id", 100);
  const origin = requiredText(input.origin, "origin");
  const destination = requiredText(input.destination, "destination");
  if (origin.toLowerCase() === destination.toLowerCase()) {
    throw new TypeError("origin and destination must differ");
  }
  const serviceLevel = input.serviceLevel ?? "standard";
  if (!serviceLevels.has(serviceLevel)) {
    throw new TypeError(`serviceLevel must be one of: ${[...serviceLevels].join(", ")}`);
  }

  const createdAt = parseTime(at);
  return {
    id,
    origin,
    destination,
    serviceLevel,
    status: "created",
    version: 0,
    events: [{ status: "created", at: createdAt, location: origin, note: "Shipment registered" }]
  };
}

export function transitionShipment(shipment, input, at = new Date().toISOString()) {
  if (!shipment || !input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("shipment and transition must be objects");
  }
  const target = requiredText(input.to, "to", 32);
  if (!transitions[shipment.status]?.has(target)) {
    throw new RangeError(`transition from ${shipment.status} to ${target} is not allowed`);
  }
  if (input.expectedVersion !== undefined && input.expectedVersion !== shipment.version) {
    const error = new Error(`expected version ${input.expectedVersion}, current version is ${shipment.version}`);
    error.statusCode = 409;
    throw error;
  }
  if (shipment.version >= Number.MAX_SAFE_INTEGER) throw new RangeError("shipment version limit reached");

  const location = input.location === undefined ? undefined : requiredText(input.location, "location");
  if (["picked_up", "in_transit", "delivered"].includes(target) && !location) {
    throw new TypeError(`location is required when moving a shipment to ${target}`);
  }
  const note = input.note === undefined ? "" : requiredText(input.note, "note", 500);
  const timestamp = parseTime(input.at ?? at);
  const previousEvent = shipment.events[shipment.events.length - 1];
  if (previousEvent && timestamp < previousEvent.at) {
    throw new RangeError("transition time cannot precede the previous shipment event");
  }

  const event = { status: target, at: timestamp };
  if (location) event.location = location;
  if (note) event.note = note;
  return {
    ...shipment,
    status: target,
    version: shipment.version + 1,
    events: [...shipment.events, event]
  };
}
