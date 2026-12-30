const cases = window.SAARAS_CASES;
const caseList = document.getElementById("case-list");
const logList = document.getElementById("log-list");
const idleView = document.getElementById("idle-view");
const callView = document.getElementById("call-view");
const callState = document.getElementById("call-state");
const speechEl = document.getElementById("speech");
const callerId = document.getElementById("caller-id");
const playDemoBtn = document.getElementById("play-demo");
const resetBtn = document.getElementById("reset-demo");
const missedCallBtn = document.getElementById("missed-call");

let selectedCase = cases[0];
let speaking = false;
let demoTimers = [];

function renderCases() {
  caseList.innerHTML = "";
  cases.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "case-card" + (item.id === selectedCase.id ? " active" : "");
    button.innerHTML = `
      <strong>${item.name} · ${item.scheme}</strong>
      <div class="case-meta"><span>${item.location}</span><span>${item.stall}</span></div>
      <p>${item.nextStep}</p>
    `;
    button.addEventListener("click", () => {
      selectedCase = item;
      renderCases();
    });
    caseList.appendChild(button);
  });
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

async function runCallback(item, { handoff = false } = {}) {
  if (speaking) return;
  speaking = true;
  selectedCase = item;
  renderCases();
  callerId.textContent = item.phone;
  setScreen("call");
  callState.textContent = "Missed call received";
  speechEl.textContent = "Saaras is calling back…";
  await wait(900);
  callState.textContent = "Callback connected";

  for (const line of item.lines) {
    await speak(line);
    await wait(250);
  }

  addLog({
    title: `${item.name} · ${item.scheme}`,
    detail: `${item.stall}. Next: ${item.nextStep}. Logged for helpline follow-up.`,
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
}

async function playDemo() {
  resetDemo();
  selectedCase = cases[0];
  renderCases();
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

renderCases();
