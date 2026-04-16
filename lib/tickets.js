const fs = require("fs");
const path = require("path");
const { get, put } = require("@vercel/blob");

const dataDir = path.join(__dirname, "..", "data");
const ticketsPath = path.join(dataDir, "tickets.json");
const blobPathname = "rainbow-starry-desk/tickets.json";

async function ensureStorage() {
  if (usesBlobStorage()) {
    return;
  }

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(ticketsPath)) {
    fs.writeFileSync(ticketsPath, "[]\n", "utf8");
  }
}

async function readTickets() {
  if (usesBlobStorage()) {
    const blob = await get(blobPathname, { access: "private" });

    if (!blob || !blob.stream) {
      return [];
    }

    const body = await new Response(blob.stream).text();
    return normalizeTickets(parseTickets(body));
  }

  await ensureStorage();
  return normalizeTickets(parseTickets(fs.readFileSync(ticketsPath, "utf8")));
}

async function writeTickets(tickets) {
  const normalized = normalizeTickets(tickets);

  if (usesBlobStorage()) {
    await put(blobPathname, JSON.stringify(normalized, null, 2) + "\n", {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }

  await ensureStorage();
  fs.writeFileSync(ticketsPath, JSON.stringify(normalized, null, 2) + "\n", "utf8");
}

function createTicket(payload) {
  return {
    id: createTicketId(),
    requesterName: clean(payload.requesterName),
    requestTitle: clean(payload.requestTitle),
    urgency: clean(payload.urgency) || "Medium",
    isNsfw: asBoolean(payload.isNsfw),
    requestDetails: clean(payload.requestDetails),
    status: "New",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    notes: [],
  };
}

function applyTicketUpdate(ticket, payload) {
  const nextStatus = clean(payload.status);
  const note = clean(payload.note);

  if (nextStatus) {
    ticket.status = nextStatus;
  }

  if (note) {
    ticket.notes.unshift({
      id: `note_${Math.random().toString(36).slice(2, 10)}`,
      body: note,
      createdAt: new Date().toISOString(),
    });
  }

  ticket.updatedAt = new Date().toISOString();
  return ticket;
}

function validateTicketPayload(payload) {
  const requiredFields = ["requesterName", "requestTitle", "requestDetails"];
  return requiredFields.filter((field) => !clean(payload[field]));
}

function parseJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch (error) {
    return {};
  }
}

function parseTickets(value) {
  const parsed = parseJson(value);
  return Array.isArray(parsed) ? parsed : [];
}

function normalizeTickets(tickets) {
  return tickets.map((ticket) => ({
    ...ticket,
    urgency: clean(ticket.urgency) || "Medium",
    isNsfw: asBoolean(ticket.isNsfw),
    notes: Array.isArray(ticket.notes) ? ticket.notes : [],
  }));
}

function usesBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function clean(value) {
  return String(value || "").trim();
}

function asBoolean(value) {
  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value || "").trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "on";
}

function createTicketId() {
  return `tkt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

module.exports = {
  applyTicketUpdate,
  createTicket,
  ensureStorage,
  parseJson,
  readTickets,
  validateTicketPayload,
  writeTickets,
};
