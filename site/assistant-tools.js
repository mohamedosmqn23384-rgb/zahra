(() => {
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  document.querySelector("#download-chat")?.addEventListener("click", () => {
    let items = [];
    try { items = JSON.parse(localStorage.getItem("zahra-chat-history-v1") || "[]"); } catch {}
    const lines = Array.isArray(items) ? items.filter(x => x && typeof x.content === "string").map(x =>
      (x.role === "user" ? "You" : "Zahra") + ": " + x.content) : [];
    if (!lines.length) { document.querySelector("#chat-status").textContent = "There is no saved chat to download."; return; }
    download("zahra-chat-" + new Date().toISOString().slice(0, 10) + ".txt",
      "Zahra AI conversation\n\n" + lines.join("\n\n") + "\n", "text/plain;charset=utf-8");
  });
  document.querySelector("#download-notes")?.addEventListener("click", () => {
    const notes = document.querySelector("#saved-memory")?.value.trim() || "";
    if (!notes) { document.querySelector("#memory-status").textContent = "There are no notes to download."; return; }
    download("zahra-notes.txt", notes + "\n", "text/plain;charset=utf-8");
  });
})();