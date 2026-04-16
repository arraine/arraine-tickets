const {
  applyTicketUpdate,
  parseJson,
  readTickets,
  writeTickets,
} = require("../../lib/tickets");

module.exports = async function handler(req, res) {
  try {
    if (req.method !== "PATCH") {
      res.status(405).json({ error: "Method not allowed." });
      return;
    }

    const payload = await readRequestJson(req);
    const ticketId = req.query.id;
    const tickets = await readTickets();
    const ticket = tickets.find((entry) => entry.id === ticketId);

    if (!ticket) {
      res.status(404).json({ error: "Ticket not found." });
      return;
    }

    applyTicketUpdate(ticket, payload);
    await writeTickets(tickets);
    res.status(200).json(ticket);
  } catch (error) {
    console.error("Ticket update route failed", {
      message: error?.message,
      stack: error?.stack,
      method: req.method,
      ticketId: req.query?.id,
      hasBlobToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    });
    res.status(500).json({ error: "Ticket update failed." });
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
