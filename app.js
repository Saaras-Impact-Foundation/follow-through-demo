const sheet = window.SAARAS_SHEET;
const cases = sheet.rows;
const logList = document.getElementById("log-list");
const idleView = document.getElementById("idle-view");
const callView = document.getElementById("call-view");
const callState = document.getElementById("call-state");
const speechEl = document.getElementById("speech");
const callerId = document.getElementById("caller-id");
const playDemoBtn = document.getElementById("play-demo");
const resetBtn = document.getElementById("reset-demo");
const missedCallBtn = document.getElementById("missed-call");
const lookupStatus = document.getElementById("lookup-status");
const answerCard = document.getElementById("answer-card");
const sheetTable = document.getElementById("sheet-table");

let selectedCase = cases[0];
let speaking = false;
let demoTimers = [];

function renderSheet() {
  document.getElementById("sheet-title").textContent = sheet.title;
  document.getElementById("sheet-note").textContent = sheet.note;
  const thead = sheetTable.querySelector("thead");
  const tbody = sheetTable.querySelector("tbody");
  thead.innerHTML = `<tr>${sheet.columns.map((col) => `<th>${col}</th>`).join("")}</tr>`;
  tbody.innerHTML = cases
    .map(
      (row) => `
      <tr data-id="${row.id}">
        <td>${row.sno}</td>
        <td>${row.name}</td>
        <td>${row.phone}</td>
        <td>${row.area}</td>
        <td>${row.policy}</td>
        <td><span class="status ${row.status === "Benefit secured" ? "ok" : "wait"}">${row.status}</span></td>
        <td>${row.category}</td>
        <td>${row.avni}</td>
        <td>${row.remarks || "—"}</td>
      </tr>`
    )
    .join("");

  tbody.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", () => {
      selectedCase = cases.find((row) => row.id === tr.dataset.id);
      markSelectedRow();
    });
  });
  markSelectedRow();
}

function markSelectedRow() {
  sheetTable.querySelectorAll("tbody tr").forEach((tr) => {
    tr.classList.toggle("selected", tr.dataset.id === selectedCase.id);
  });
}

function setLookup(text) {
  lookupStatus.textContent = text;
}

function clearAnswer() {
  answerCard.classList.remove("ready");
  document.getElementById("ans-policy").textContent = "—";
  document.getElementById("ans-status").textContent = "—";
  document.getElementById("ans-remarks").textContent = "—";
  document.getElementById("ans-next").textContent = "—";
}

function showAnswer(item) {
  document.getElementById("ans-policy").textContent = item.policy;
  document.getElementById("ans-status").textContent = item.status;
  document.getElementById("ans-remarks").textContent = item.remarks || "None";
  document.getElementById("ans-next").textContent = item.nextStep;
  answerCard.classList.add("ready");
}

function setScreen(mode) {
  idleView.classList.toggle("hidden", mode !== "idle");
  callView.classList.toggle("hidden", mode !== "call");
}

function speak(text) {
  return new Promise((resolve) => {
    speechEl.textContent = text;
    if (!window.speechSynthesis) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "hi-IN";
    utterance.rate = 0.95;
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice = voices.find((voice) => voice.lang.startsWith("hi"));
    if (hindiVoice) utterance.voice = hindiVoice;
    utterance.onend = resolve;
    utterance.onerror = resolve;
    window.speechSynthesis.speak(utterance);
  });
}

function wait(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    demoTimers.push(timer);
  });
}

function addLog(entry) {
  if (logList.querySelector(".empty")) logList.innerHTML = "";
  const item = document.createElement("li");
  item.innerHTML = `<strong>${entry.title}</strong><div>${entry.detail}</div>`;
  logList.prepend(item);
}

function clearSheetAnimation() {
  sheetTable.querySelectorAll("tbody tr").forEach((tr) => {
    tr.classList.remove("scanning", "match", "dim");
  });
}

async function animateLookup(item) {
  clearSheetAnimation();
  clearAnswer();
  setLookup(`Missed call from ${item.phone}. Searching Mobile No…`);
  const rows = [...sheetTable.querySelectorAll("tbody tr")];
  for (const tr of rows) {
    rows.forEach((row) => row.classList.remove("scanning"));
    tr.classList.add("scanning");
    tr.scrollIntoView({ block: "nearest", behavior: "smooth" });
    await wait(180);
  }
  rows.forEach((tr) => {
    tr.classList.remove("scanning");
    tr.classList.toggle("match", tr.dataset.id === item.id);
    tr.classList.toggle("dim", tr.dataset.id !== item.id);
  });
  const match = sheetTable.querySelector(`tr[data-id="${item.id}"]`);
  if (match) match.scrollIntoView({ block: "nearest", behavior: "smooth" });
  setLookup(`Matched row ${item.sno}: ${item.name} · ${item.policy} · ${item.status}`);
  await wait(450);
  showAnswer(item);
}

async function runCallback(item, { handoff = false } = {}) {
  if (speaking) return;
  speaking = true;
  selectedCase = item;
  markSelectedRow();
  callerId.textContent = item.phone;
  setScreen("call");
  callState.textContent = "Missed call received";
  speechEl.textContent = "Looking up the field sheet…";
  await animateLookup(item);
  callState.textContent = "Callback connected";

  for (const line of item.lines) {
    await speak(line);
    await wait(250);
  }

  addLog({
    title: `${item.name} · ${item.policy}`,
    detail: `${item.status}. ${item.remarks || "No remark"}. Next: ${item.nextStep}. Logged for helpline follow-up.`,
  });

  if (handoff) {
    callState.textContent = "Connecting to helpline";
    await speak("Theek hai. Main aapko Saaras associate se jod rahi hoon.");
    addLog({
      title: "Human handoff",
      detail: `${item.name} asked for a helpline associate. Case remains open.`,
    });
  } else {
    callState.textContent = "Case logged";
  }

  speaking = false;
}

function clearTimers() {
  demoTimers.forEach((timer) => clearTimeout(timer));
  demoTimers = [];
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  speaking = false;
}

function resetDemo() {
  clearTimers();
  setScreen("idle");
  speechEl.textContent = "Connecting…";
  callState.textContent = "Calling you back…";
  logList.innerHTML = '<li class="empty">No callback yet.</li>';
  clearSheetAnimation();
  clearAnswer();
  setLookup("Waiting for a missed call.");
  markSelectedRow();
}

async function playDemo() {
  resetDemo();
  selectedCase = cases[0];
  markSelectedRow();
  await wait(400);
  await runCallback(selectedCase, { handoff: true });
}

playDemoBtn.addEventListener("click", playDemo);
resetBtn.addEventListener("click", resetDemo);
missedCallBtn.addEventListener("click", () => runCallback(selectedCase));

document.querySelectorAll("[data-key]").forEach((button) => {
  button.addEventListener("click", async () => {
    if (button.dataset.key === "2") {
      speaking = false;
      await runCallback(selectedCase);
      return;
    }
    callState.textContent = "Connecting to helpline";
    await speak("Theek hai. Main aapko Saaras associate se jod rahi hoon.");
    addLog({
      title: "Human handoff",
      detail: `${selectedCase.name} pressed 1 for a helpline associate.`,
    });
  });
});

if (window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {};
}

renderSheet();
