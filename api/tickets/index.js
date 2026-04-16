const {
  createTicket,
  parseJson,
  readTickets,
  validateTicketPayload,
  writeTickets,
} = require("../../lib/tickets");

module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      res.status(200).json(await readTickets());
      return;
    }

    if (req.method === "POST") {
      const payload = await readRequestJson(req);
      const missing = validateTicketPayload(payload);

      if (missing.length > 0) {
        res.status(400).json({ error: "Please fill out the required ticket fields." });
        return;
      }

      const tickets = await readTickets();
      const ticket = createTicket(payload);
      tickets.unshift(ticket);
      await writeTickets(tickets);
      res.status(201).json(ticket);
      return;
    }

    res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("Ticket route failed", {
      message: error?.message,
      stack: error?.stack,
      method: req.method,
      hasBlobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    });
    res.status(500).json({ error: "Ticket submission failed." });
    return;
  }
};

async function readRequestJson(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }

  return parseJson(await readBody(req));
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
