const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const {
  applyTicketUpdate,
  createTicket,
  ensureStorage,
  parseJson,
  readTickets,
  validateTicketPayload,
  writeTickets,
} = require("./lib/tickets");

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, "public");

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

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/tickets") {
    respondJson(res, 200, await readTickets());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/tickets") {
    const body = await readBody(req);
    const payload = parseJson(body);
    const missing = validateTicketPayload(payload);

    if (missing.length > 0) {
      respondJson(res, 400, { error: "Please fill out the required ticket fields." });
      return;
    }

    const tickets = await readTickets();
    const ticket = createTicket(payload);
    tickets.unshift(ticket);
    await writeTickets(tickets);
    respondJson(res, 201, ticket);
    return;
  }

  if (req.method === "PATCH" && url.pathname.startsWith("/api/tickets/")) {
    const ticketId = url.pathname.split("/").pop();
    const body = await readBody(req);
    const payload = parseJson(body);
    const tickets = await readTickets();
    const ticket = tickets.find((entry) => entry.id === ticketId);

    if (!ticket) {
      respondJson(res, 404, { error: "Ticket not found." });
      return;
    }

    applyTicketUpdate(ticket, payload);
    await writeTickets(tickets);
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
