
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

const isNative = () => !!window.AndroidAlarm;

// Load only one alarm for Trial Version
function loadAlarms() {
  try {
    const saved = JSON.parse(localStorage.getItem("alarmProAlarms") || "[]");
    alarms = Array.isArray(saved) ? saved.slice(0, 1) : [];
  } catch {
    alarms = [];
  }
}

function saveAlarms() {
  localStorage.setItem("alarmProAlarms", JSON.stringify(alarms));
}

// Convert selected time to Android timestamp
function getAlarmTimestamp(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();

  date.setHours(hours, minutes, 0, 0);

  if (date.getTime() <= Date.now()) {
    date.setDate(date.getDate() + 1);
  }

  return date.getTime();
}

// Schedule one native Android alarm
function scheduleNativeAlarm(time) {
  if (!isNative()) return null;

  try {
    return window.AndroidAlarm.scheduleAlarm(
      getAlarmTimestamp(time)
    );
  } catch (error) {
    return false;
  }
}

// Cancel native Android alarm
function cancelNativeAlarm() {
  if (!isNative()) return;

  try {
    window.AndroidAlarm.cancelAlarm();
  } catch (error) {
    showToast("Could not cancel Android alarm");
  }
}

function formatTime(time) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";

  return `${String((h % 12) || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

function dayText(days) {
  return "ONE TIME";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function render() {
  if (!alarms.length) {
    alarmList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">◷</div>
        <h3>No alarms yet</h3>
        <p>Tap the + button to create your alarm.</p>
      </div>`;
  } else {
    const a = alarms[0];

    alarmList.innerHTML = `
      <article class="alarm-card ${a.enabled ? "" : "off"}">
        <div class="alarm-info">
          <div class="alarm-time">${formatTime(a.time)}</div>
          <div class="alarm-label">${escapeHtml(a.label || "Alarm")}</div>
          <div class="alarm-days">ONE TIME</div>
        </div>

        <div class="card-actions">
          <button class="icon-btn" data-edit="${a.id}">✎</button>
          <button class="icon-btn" data-delete="${a.id}">×</button>
        </div>

        <button class="switch ${a.enabled ? "on" : ""}"
          data-toggle="${a.id}"></button>
      </article>`;
  }

  updateNextAlarm();
}

function updateNextAlarm() {
  const a = alarms.find(item => item.enabled);

  $("nextAlarmText").textContent = a
    ? `${formatTime(a.time)} · ${a.label || "Alarm"}`
    : "No upcoming alarm";
}

function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");

  setTimeout(() => {
    $("toast").classList.remove("show");
  }, 2200);
}

function openForm(alarm = null) {
  editingId = alarm ? alarm.id : null;
  selectedDays = [];

  $("dialogTitle").textContent = alarm ? "Edit Alarm" : "New Alarm";
  $("alarmTime").value = alarm ? alarm.time : "07:00";
  $("alarmLabel").value = alarm ? alarm.label : "";

  document.querySelectorAll("#days button").forEach(button => {
    button.classList.remove("selected");
    button.disabled = true;
  });

  alarmDialog.showModal();
}

// Open and close form
$("addAlarmBtn").addEventListener("click", () => {
  openForm(alarms[0] || null);
});

$("closeDialog").addEventListener("click", () => {
  alarmDialog.close();
});

$("cancelBtn").addEventListener("click", () => {
  alarmDialog.close();
});

// Save one alarm
$("alarmForm").addEventListener("submit", e => {
  e.preventDefault();

  const time = $("alarmTime").value;
  if (!time) return;

  const item = {
    id: editingId || String(Date.now()),
    time,
    label: $("alarmLabel").value.trim(),
    days: [],
    enabled: true,
    lastFired: ""
  };

  alarms = [item];
  saveAlarms();
  render();
  alarmDialog.close();

  if (isNative()) {
    const result = scheduleNativeAlarm(item.time);

    if (result === true) {
      showToast("Alarm saved and scheduled");
    } else {
      showToast("Saved. Allow Exact Alarm permission");
    }
  } else {
    showToast("Alarm saved");
  }
});

// Edit, delete and toggle
alarmList.addEventListener("click", e => {
  const edit = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-delete]");
  const toggle = e.target.closest("[data-toggle]");

  if (edit) {
    const alarm = alarms.find(a => a.id === edit.dataset.edit);
    if (alarm) openForm(alarm);
  }

  if (del) {
    alarms = [];
    cancelNativeAlarm();
    saveAlarms();
    render();
    showToast("Alarm deleted");
  }

  if (toggle) {
    const alarm = alarms.find(a => a.id === toggle.dataset.toggle);

    if (alarm) {
      alarm.enabled = !alarm.enabled;

      if (alarm.enabled) {
        const result = scheduleNativeAlarm(alarm.time);

        if (result === false) {
          showToast("Check Android alarm permission");
        }
      } else {
        cancelNativeAlarm();
      }

      saveAlarms();
      render();
    }
  }
});

// Clock
function updateClock() {
  const now = new Date();

  $("clock").textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  $("today").textContent = now.toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;

  if (key !== lastMinuteKey) {
    lastMinuteKey = key;

    // Browser fallback only.
    // Android handles native background alarms.
    if (!isNative()) {
      checkAlarms(now);
    }
  }
}

// Browser fallback alarm
function checkAlarms(now) {
  const alarm = alarms.find(a => a.enabled);
  if (!alarm) return;

  const current =
    `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const fireKey = now.toDateString() + "-" + current;

  if (alarm.time === current && alarm.lastFired !== fireKey) {
    alarm.lastFired = fireKey;
    saveAlarms();
    ringAlarm(alarm);
  }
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

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.22);

      count++;

      if (ringDialog.open) {
        window._beepTimer = setTimeout(
          beep,
          count % 2 ? 320 : 520
        );
      }
    };

    beep();
  } catch (error) {
    showToast("Sound could not start");
  }
}

function stopBeep() {
  clearTimeout(window._beepTimer);

  if (audioContext) {
    audioContext.close().catch(() => {});
    audioContext = null;
  }
}

// Browser Stop
$("dismissBtn").addEventListener("click", () => {
  stopBeep();
  ringDialog.close();
  ringingId = null;
});

// Snooze for five minutes
$("snoozeBtn").addEventListener("click", () => {
  stopBeep();
  ringDialog.close();

  const alarm = alarms.find(a => a.id === ringingId);

  if (alarm) {
    const snoozeTime = new Date(Date.now() + 5 * 60000);

    const time =
      `${String(snoozeTime.getHours()).padStart(2, "0")}:${String(snoozeTime.getMinutes()).padStart(2, "0")}`;

    alarm.time = time;
    alarm.lastFired = "";
    alarm.enabled = true;

    saveAlarms();

    if (isNative()) {
      const result = scheduleNativeAlarm(time);

      showToast(result === true
        ? "Snoozed for 5 minutes"
        : "Snooze permission required");
    } else {
      showToast("Snoozed for 5 minutes");
    }

    render();
  }

  ringingId = null;
});

// Start app
loadAlarms();
render();
updateClock();
setInterval(updateClock, 1000);

// Restore native alarm when app opens
if (isNative() && alarms.length && alarms[0].enabled) {
  const result = scheduleNativeAlarm(alarms[0].time);

  if (result === false) {
    showToast("Allow Exact Alarm permission");
  }
}
