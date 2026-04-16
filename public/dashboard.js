const ticketList = document.querySelector("#ticket-list");
const stats = document.querySelector("#stats");
const statusFilter = document.querySelector("#status-filter");
const nsfwFilter = document.querySelector("#nsfw-filter");
const searchInput = document.querySelector("#search-input");

let tickets = [];

async function loadTickets() {
  const response = await fetch("/api/tickets");
  tickets = await response.json();
  render();
}

function render() {
  const query = searchInput.value.trim().toLowerCase();
  const filterValue = statusFilter.value;
  const nsfwValue = nsfwFilter.value;
  const visibleTickets = tickets.filter((ticket) => {
    const matchesStatus = filterValue === "all" || ticket.status === filterValue;
    const matchesNsfw =
      nsfwValue === "all" ||
      (nsfwValue === "nsfw" && Boolean(ticket.isNsfw)) ||
      (nsfwValue === "sfw" && !Boolean(ticket.isNsfw));
    const haystack = [
      ticket.requesterName,
      ticket.requestTitle,
      ticket.requestDetails,
    ].join(" ").toLowerCase();
    const matchesSearch = query === "" || haystack.includes(query);
    return matchesStatus && matchesNsfw && matchesSearch;
  });

  renderStats();

  if (visibleTickets.length === 0) {
    ticketList.innerHTML = `
      <div class="empty-state">
        <strong>No tickets match this filter.</strong>
        <p class="helper">Try a different status or search term.</p>
      </div>
    `;
    return;
  }

  ticketList.innerHTML = visibleTickets.map((ticket) => {
    const statusClass = ticket.status.toLowerCase().replace(/\s+/g, "-");
    const notes = ticket.notes || [];

    return `
      <article class="ticket-card">
        <div class="detail-row">
          <span>${new Date(ticket.createdAt).toLocaleString()}</span>
          <span>•</span>
          <span>ID: ${ticket.id}</span>
        </div>
        <h3>${escapeHtml(ticket.requestTitle)}</h3>
        <p class="helper">${escapeHtml(ticket.requestDetails)}</p>
        <div class="ticket-meta">
          <span class="badge ${statusClass}">${ticket.status}</span>
          <span class="badge ${ticket.urgency.toLowerCase()}">${ticket.urgency} priority</span>
          ${ticket.isNsfw ? '<span class="badge nsfw">NSFW</span>' : ""}
        </div>
        <div class="detail-row">
          <span><strong>From:</strong> ${escapeHtml(ticket.requesterName)}</span>
        </div>
        <div class="card-actions">
          <button class="secondary-btn" data-action="status" data-id="${ticket.id}" data-status="New">Mark New</button>
          <button class="secondary-btn" data-action="status" data-id="${ticket.id}" data-status="In Progress">In Progress</button>
          <button class="primary-btn" data-action="status" data-id="${ticket.id}" data-status="Done">Done</button>
          <button class="secondary-btn" data-action="note" data-id="${ticket.id}">Add Note</button>
        </div>
        <div class="note-box">
          <strong>Private notes</strong>
          ${
            notes.length > 0
              ? `<ul>${notes
                  .map((note) => `<li>${escapeHtml(note.body)} <span class="tiny">(${new Date(note.createdAt).toLocaleString()})</span></li>`)
                  .join("")}</ul>`
              : `<p class="helper">No notes yet.</p>`
          }
        </div>
      </article>
    `;
  }).join("");
}

function renderStats() {
  const total = tickets.length;
  const newCount = tickets.filter((ticket) => ticket.status === "New").length;
  const inProgress = tickets.filter((ticket) => ticket.status === "In Progress").length;

  stats.innerHTML = `
    <article>
      <span class="tiny">Total tickets</span>
      <strong>${total}</strong>
    </article>
    <article>
      <span class="tiny">Fresh arrivals</span>
      <strong>${newCount}</strong>
    </article>
    <article>
      <span class="tiny">In progress</span>
      <strong>${inProgress}</strong>
    </article>
  `;
}

async function updateTicket(id, payload) {
  await fetch(`/api/tickets/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  await loadTickets();
}

ticketList?.addEventListener("click", async (event) => {
  const button = event.target.closest("button");

  if (!button) {
    return;
  }

  const { action, id, status } = button.dataset;

  if (action === "status") {
    await updateTicket(id, { status });
  }

  if (action === "note") {
    const note = window.prompt("Add a private note for this ticket:");

    if (note && note.trim()) {
      await updateTicket(id, { note });
    }
  }
});

statusFilter?.addEventListener("change", render);
nsfwFilter?.addEventListener("change", render);
searchInput?.addEventListener("input", render);

loadTickets();

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
