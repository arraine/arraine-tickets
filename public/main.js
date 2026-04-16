const form = document.querySelector("#ticket-form");
const statusMessage = document.querySelector("#form-status");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusMessage.textContent = "Sending your ticket...";
  statusMessage.className = "status";

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const response = await fetch("/api/tickets", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to submit ticket.");
    }

    form.reset();
    statusMessage.textContent = `Ticket sent. Your request ID is ${data.id}.`;
    statusMessage.className = "status success";
  } catch (error) {
    statusMessage.textContent = error.message;
    statusMessage.className = "status error";
  }
});
