fetch("http://127.0.0.1:8000/api/health")
  .then((r) => r.json())
  .then((d) => {
    const el = document.getElementById("status");
    if (el) {
      el.style.color = "#34d399";
      el.textContent = `● Connected (${d.counts.players} players, ${d.counts.signals} signals)`;
    }
  })
  .catch(() => {
    const el = document.getElementById("status");
    if (el) {
      el.style.color = "#fb7185";
      el.textContent = "● Backend offline (run start_server)";
    }
  });
