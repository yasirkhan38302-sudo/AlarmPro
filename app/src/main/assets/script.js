const $ = (id) => document.getElementById(id);
const alarmList = $("alarmList");
const alarmDialog = $("alarmDialog");
const ringDialog = $("ringDialog");
let alarms = [];
let editingId = null;
let selectedDays = [];
let ringingId = null;
let audioContext = null;
let lastMinuteKey = "";
function scheduleNativeAlarm(time) {
  if (!window.AndroidAlarm) {
    showToast("Native alarm connection not available");
    return false;
  }

  const [hours, minutes] = time.split(":").map(Number);
  const alarmDate = new Date();

  alarmDate.setHours(hours, minutes, 0, 0);

  if (alarmDate.getTime() <= Date.now()) {
    alarmDate.setDate(alarmDate.getDate() + 1);
  }

  return window.AndroidAlarm.scheduleAlarm(
    alarmDate.getTime()
  );
}
function loadAlarms() {
  try { alarms = JSON.parse(localStorage.getItem("alarmProAlarms") || "[]"); }
  catch { alarms = []; }
}
function saveAlarms() {
  localStorage.setItem("alarmProAlarms", JSON.stringify(alarms));
}
function formatTime(time) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${String((h % 12) || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}
function dayText(days) {
  if (!days.length) return "ONE TIME";
  if (days.length === 7) return "EVERY DAY";
  return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].filter((_, i) => days.includes(i)).join(" · ").toUpperCase();
}
function render() {
  if (!alarms.length) {
    alarmList.innerHTML = `<div class="empty-state"><div class="empty-icon">◷</div><h3>No alarms yet</h3><p>Tap the + button to create your first alarm.</p></div>`;
  } else {
    alarmList.innerHTML = alarms.slice().sort((a,b) => a.time.localeCompare(b.time)).map(a => `
      <article class="alarm-card ${a.enabled ? "" : "off"}">
        <div class="alarm-info">
          <div class="alarm-time">${formatTime(a.time)}</div>
          <div class="alarm-label">${escapeHtml(a.label || "Alarm")}</div>
          <div class="alarm-days">${dayText(a.days)}</div>
        </div>
        <div class="card-actions">
          <button class="icon-btn" data-edit="${a.id}" aria-label="Edit alarm">✎</button>
          <button class="icon-btn" data-delete="${a.id}" aria-label="Delete alarm">×</button>
        </div>
        <button class="switch ${a.enabled ? "on" : ""}" data-toggle="${a.id}" aria-label="Toggle alarm"></button>
      </article>`).join("");
  }
  updateNextAlarm();
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function updateNextAlarm() {
  const active = alarms.filter(a => a.enabled).sort((a,b) => a.time.localeCompare(b.time));
  $("nextAlarmText").textContent = active.length ? `${formatTime(active[0].time)} · ${active[0].label || "Alarm"}` : "No upcoming alarm";
}
function openForm(alarm = null) {
  editingId = alarm ? alarm.id : null;
  selectedDays = alarm ? [...alarm.days] : [];
  $("dialogTitle").textContent = alarm ? "Edit Alarm" : "New Alarm";
  $("alarmTime").value = alarm ? alarm.time : "07:00";
  $("alarmLabel").value = alarm ? alarm.label : "";
  document.querySelectorAll("#days button").forEach(b => b.classList.toggle("selected", selectedDays.includes(Number(b.dataset.day))));
  alarmDialog.showModal();
}
function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2200);
}
$("addAlarmBtn").addEventListener("click", () => openForm());
$("closeDialog").addEventListener("click", () => alarmDialog.close());
$("cancelBtn").addEventListener("click", () => alarmDialog.close());
$("days").addEventListener("click", e => {
  const btn = e.target.closest("button[data-day]");
  if (!btn) return;
  const day = Number(btn.dataset.day);
  selectedDays = selectedDays.includes(day) ? selectedDays.filter(d => d !== day) : [...selectedDays, day];
  btn.classList.toggle("selected", selectedDays.includes(day));
});
$("alarmForm").addEventListener("submit", e => {
  e.preventDefault();

  const item = {
    id: editingId || String(Date.now()),
    time: $("alarmTime").value,
    label: $("alarmLabel").value.trim(),
    days: selectedDays,
    enabled: true,
    lastFired: ""
  };

  if (!item.time) return;

  if (editingId) {
    alarms = alarms.map(a => a.id === editingId ? item : a);
  } else {
    alarms.push(item);
  }

  saveAlarms();
  render();
  alarmDialog.close();

  const scheduled = scheduleNativeAlarm(item.time);

  if (scheduled) {
    showToast("Alarm saved and scheduled");
  } else {
    showToast("Saved, but check Android alarm permission");
  }
});
alarmList.addEventListener("click", e => {
  const edit = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-delete]");
  const toggle = e.target.closest("[data-toggle]");
  if (edit) {
    const alarm = alarms.find(a => a.id === edit.dataset.edit);
    if (alarm) openForm(alarm);
  }


if (del) {
  alarms = alarms.filter(a => a.id !== del.dataset.delete);

  if (window.AndroidAlarm) {
    window.AndroidAlarm.cancelAlarm();
  }

  saveAlarms();
  render();
  showToast("Alarm deleted");
}
  
  if (toggle) {
    const alarm = alarms.find(a => a.id === toggle.dataset.toggle);
    if (alarm) { alarm.enabled = !alarm.enabled; saveAlarms(); render(); }
  }
});
function updateClock() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"});
  $("today").textContent = now.toLocaleDateString([], {weekday:"long", day:"numeric", month:"long", year:"numeric"});
  const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
  if (key !== lastMinuteKey) {
    lastMinuteKey = key;
    checkAlarms(now);
  }
}
function checkAlarms(now) {
  const weekday = now.getDay();
  const current = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
  alarms.forEach(a => {
    const dayMatches = a.days.length === 0 ? true : a.days.includes(weekday);
    const fireKey = `${now.toDateString()}-${current}`;
    if (a.enabled && a.time === current && dayMatches && a.lastFired !== fireKey) {
      a.lastFired = fireKey;
      saveAlarms();
      ringAlarm(a);
    }
  });
}
function ringAlarm(alarm) {
  ringingId = alarm.id;
  $("ringTime").textContent = formatTime(alarm.time);
  $("ringLabel").textContent = alarm.label || "Alarm";
  ringDialog.showModal();
  startBeep();
}
function startBeep() {
  stopBeep();
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    let count = 0;
    const beep = () => {
      if (!audioContext || !ringDialog.open) return;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.frequency.value = 880;
      gain.gain.value = 0.12;
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime + 0.22);
      count++;
      if (ringDialog.open) window._beepTimer = setTimeout(beep, count % 2 ? 320 : 520);
    };
    beep();
  } catch (err) { showToast("Sound could not start. Tap the page and try again."); }
}
function stopBeep() {
  clearTimeout(window._beepTimer);
  if (audioContext) { audioContext.close().catch(()=>{}); audioContext = null; }
}
$("dismissBtn").addEventListener("click", () => { stopBeep(); ringDialog.close(); ringingId = null; });
$("snoozeBtn").addEventListener("click", () => {
  stopBeep(); ringDialog.close();
  const alarm = alarms.find(a => a.id === ringingId);
  if (alarm) {
    const d = new Date(Date.now() + 5 * 60000);
    const snooze = { id: "snooze-" + Date.now(), time: `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`, label: (alarm.label || "Alarm") + " (Snooze)", days: [], enabled: true, lastFired: "" };
    alarms.push(snooze); saveAlarms(); render(); showToast("Snoozed for 5 minutes");
  }
  ringingId = null;
});
loadAlarms();
render();
updateClock();
setInterval(updateClock, 1000);
