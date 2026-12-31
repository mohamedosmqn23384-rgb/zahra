(() => {
  const textInput = document.querySelector("#reminder-text");
  const timeInput = document.querySelector("#reminder-time");
  const addButton = document.querySelector("#add-reminder");
  const status = document.querySelector("#reminder-status");
  const list = document.querySelector("#reminder-list");
  if (!textInput || !timeInput || !addButton || !status || !list) return;

  const key = "zahra-reminders-v1";
  let reminders = [];
  const timers = new Map();
  const maxTimer = 2147480000;

  function save() {
    try { localStorage.setItem(key, JSON.stringify(reminders)); }
    catch { status.textContent = "Browser storage is unavailable. Your reminders could not be saved."; }
  }
  function displayDate(value) {
    return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }
  function render() {
    list.replaceChildren();
    if (!reminders.length) {
      const empty = document.createElement("li");
      empty.textContent = "No reminders yet.";
      list.append(empty);
      return;
    }
    for (const reminder of reminders) {
      const item = document.createElement("li");
      item.style.margin = "9px 0";
      const label = document.createElement("span");
      label.textContent = reminder.title + " — " + displayDate(reminder.when) + (reminder.fired ? " (alerted)" : "");
      const calendar = document.createElement("button");
      calendar.type = "button";
      calendar.textContent = "Add to calendar";
      calendar.style.marginLeft = "8px";
      calendar.addEventListener("click", () => {
        const stamp = value => value.toISOString().replaceAll("-", "").replaceAll(":", "").replace(".000", "");
        const title = reminder.title.replaceAll("\\", "\\\\").replaceAll("\n", " ").replaceAll(",", "\\,").replaceAll(";", "\\;");
        const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zahra AI//Reminders//EN",
          "BEGIN:VEVENT", "UID:" + reminder.id + "@zahra-ai-home.onrender.com",
          "DTSTAMP:" + stamp(new Date()), "DTSTART:" + stamp(new Date(reminder.when)),
          "SUMMARY:" + title, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
        const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url; link.download = "zahra-reminder.ics";
        document.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.style.marginLeft = "8px";
      remove.addEventListener("click", () => {
        clearTimeout(timers.get(reminder.id));
        timers.delete(reminder.id);
        reminders = reminders.filter(item => item.id !== reminder.id);
        save();
        render();
      });
      item.append(label, calendar, remove);
      list.append(item);
    }
  }
  async function notify(reminder) {
    if (reminder.fired) return;
    reminder.fired = true;
    save();
    render();
    status.textContent = "Reminder: " + reminder.title;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const options = { body: "It's time: " + reminder.title, icon: "./icon.svg", tag: "zahra-" + reminder.id };
    try {
      const registration = await navigator.serviceWorker?.ready;
      if (registration?.showNotification) await registration.showNotification("Zahra reminder", options);
      else new Notification("Zahra reminder", options);
    } catch {
      status.textContent = "Reminder is due. Notifications are unavailable in this browser.";
    }
  }
  function schedule(reminder) {
    if (reminder.fired) return;
    const remaining = new Date(reminder.when).getTime() - Date.now();
    if (remaining <= 0) {
      void notify(reminder);
      return;
    }
    timers.set(reminder.id, setTimeout(() => schedule(reminder), Math.min(remaining, maxTimer)));
  }

  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(parsed)) reminders = parsed.filter(item =>
      item && typeof item.id === "string" && typeof item.title === "string"
      && Number.isFinite(Date.parse(item.when)) && typeof item.fired === "boolean"
    ).slice(-100);
  } catch { reminders = []; }
  render();
  reminders.forEach(schedule);

  addButton.addEventListener("click", async () => {
    const title = textInput.value.trim();
    const when = new Date(timeInput.value).getTime();
    if (!title) { status.textContent = "Please enter what you want to be reminded about."; textInput.focus(); return; }
    if (!timeInput.value || !Number.isFinite(when) || when <= Date.now()) {
      status.textContent = "Please choose a time in the future.";
      timeInput.focus();
      return;
    }
    if (reminders.length >= 100) { status.textContent = "Please remove an old reminder before adding another."; return; }
    if ("Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch {}
    }
    const reminder = { id: (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)), title, when: new Date(when).toISOString(), fired: false };
    reminders.push(reminder);
    save();
    render();
    schedule(reminder);
    textInput.value = "";
    status.textContent = Notification.permission === "granted"
      ? "Reminder saved. Notifications are allowed on this device."
      : "Reminder saved. Allow browser notifications to receive an alert while Zahra is open.";
  });
})();