const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, "public");
const dataDir = path.join(__dirname, "data");
const ticketsPath = path.join(dataDir, "tickets.json");

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

ensureStorage();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }

    await serveStatic(req, res, url);
  } catch (error) {
    respondJson(res, 500, { error: "Something went wrong on the server." });
  }
});

server.listen(port, host, () => {
  console.log(`Ticketing system running at http://localhost:${port}`);
});

function ensureStorage() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(ticketsPath)) {
    fs.writeFileSync(ticketsPath, "[]\n", "utf8");
  }
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/tickets") {
    respondJson(res, 200, readTickets());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/tickets") {
    const body = await readBody(req);
    const payload = parseJson(body);
    const requiredFields = ["requesterName", "requestTitle", "requestDetails"];
    const missing = requiredFields.filter((field) => !String(payload[field] || "").trim());

    if (missing.length > 0) {
      respondJson(res, 400, { error: "Please fill out the required ticket fields." });
      return;
    }

    const tickets = readTickets();
    const ticket = {
      id: createTicketId(),
      requesterName: clean(payload.requesterName),
      requesterContact: clean(payload.requesterContact),
      requestTitle: clean(payload.requestTitle),
      requestCategory: clean(payload.requestCategory) || "General Help",
      urgency: clean(payload.urgency) || "Medium",
      dueDate: clean(payload.dueDate),
      requestDetails: clean(payload.requestDetails),
      status: "New",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: [],
    };

    tickets.unshift(ticket);
    writeTickets(tickets);
    respondJson(res, 201, ticket);
    return;
  }

  if (req.method === "PATCH" && url.pathname.startsWith("/api/tickets/")) {
    const ticketId = url.pathname.split("/").pop();
    const body = await readBody(req);
    const payload = parseJson(body);
    const tickets = readTickets();
    const ticket = tickets.find((entry) => entry.id === ticketId);

    if (!ticket) {
      respondJson(res, 404, { error: "Ticket not found." });
      return;
    }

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
    writeTickets(tickets);
    respondJson(res, 200, ticket);
    return;
  }

  respondJson(res, 404, { error: "Route not found." });
}

async function serveStatic(req, res, url) {
  const routePath =
    url.pathname === "/" ? "/index.html" :
    url.pathname === "/dashboard" ? "/dashboard.html" :
    url.pathname;
  const filePath = path.join(publicDir, routePath);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const stat = await fs.promises.stat(filePath);

    if (stat.isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const extension = path.extname(filePath);
    const content = await fs.promises.readFile(filePath);
    res.writeHead(200, { "Content-Type": mimeTypes[extension] || "text/plain; charset=utf-8" });
    res.end(content);
  } catch (error) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

function readTickets() {
  return JSON.parse(fs.readFileSync(ticketsPath, "utf8"));
}

function writeTickets(tickets) {
  fs.writeFileSync(ticketsPath, JSON.stringify(tickets, null, 2) + "\n", "utf8");
}

function respondJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch (error) {
    return {};
  }
}

function clean(value) {
  return String(value || "").trim();
}

function createTicketId() {
  return `tkt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
