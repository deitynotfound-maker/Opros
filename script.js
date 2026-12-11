const ACCESS_KEY = "86a03069-c131-4a6c-8c14-35064b8c7b85";
const PHONE_RAW = "+79037335932"; // Номер для набора при клике (без пробелов)
const PHONE_DISPLAY = "+7 (999) 000-00-00"; // Номер, который будет написан на кнопке

const screen = document.getElementById("screen");
const backBtn = document.getElementById("backBtn");
const historyStack = [];
let currentStep = "mood";
const answers = { mood: "", offended: "", fix: "", meet: "", why: "", time: "" };

const pad = (n) => String(n).padStart(2, "0");

function goTo(step, push = true) {
  if (push && currentStep !== step) historyStack.push(currentStep);
  currentStep = step;
  backBtn.hidden = historyStack.length === 0 || step.startsWith("done");
  render();
}

function renderTextStep({ title, key, nextStep, placeholder }) {
  screen.innerHTML = "";
  const h1 = document.createElement("h1");
  h1.textContent = title;
  const area = document.createElement("textarea");
  area.placeholder = placeholder;
  area.value = answers[key] || "";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn primary";
  btn.textContent = "Продолжить";
  btn.hidden = area.value.trim().length === 0;

  area.addEventListener("input", () => {
    answers[key] = area.value.trim();
    btn.hidden = answers[key].length === 0;
  });
  btn.addEventListener("click", () => {
    answers[key] = area.value.trim();
    goTo(nextStep);
  });
  screen.append(h1, area, btn);
}

function renderChoiceStep({ title, key, yesStep, noStep }) {
  screen.innerHTML = "";
  const h1 = document.createElement("h1");
  h1.textContent = title;
  const list = document.createElement("div");
  list.className = "options";

  [{ label: "Да", next: yesStep }, { label: "Нет", next: noStep }].forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn choice";
    btn.textContent = item.label;
    btn.addEventListener("click", () => {
      answers[key] = item.label;
      goTo(item.next);
    });
    list.appendChild(btn);
  });
  screen.append(h1, list);
}

function renderTimeStep() {
  let hour = 18, minute = 0, mode = "hour", picked = Boolean(answers.time);
  if (answers.time) {
    const [h, m] = answers.time.split(":").map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(m)) { hour = h; minute = m; }
  }

  screen.innerHTML = `
    <p class="time-readout" id="timeReadout"></p>
    <div class="clock-mode">
      <button type="button" class="mode-pill active" id="hourMode">Часы</button>
      <button type="button" class="mode-pill" id="minuteMode">Минуты</button>
    </div>
    <div class="clock-dial" id="clockDial"></div>
    <p class="clock-caption">Прекрасно! Выбери время</p>
    <button type="button" class="btn primary" id="timeNextBtn" hidden>Продолжить</button>
  `;

  const readout = document.getElementById("timeReadout");
  const hourMode = document.getElementById("hourMode");
  const minuteMode = document.getElementById("minuteMode");
  const dial = document.getElementById("clockDial");
  const nextBtn = document.getElementById("timeNextBtn");

  function sync() {
    const formatted = `${pad(hour)}:${pad(minute)}`;
    readout.textContent = formatted;
    hourMode.classList.toggle("active", mode === "hour");
    minuteMode.classList.toggle("active", mode === "minute");
    nextBtn.hidden = !picked;
    if (picked) answers.time = formatted;
    drawDial();
  }

  function applyValue(val) {
    picked = true;
    if (mode === "hour") hour = val; else minute = val;
    sync();
  }

  function drawDial() {
    dial.innerHTML = "";
    const hand = document.createElement("div");
    hand.className = "clock-hand";
    const angle = mode === "hour" ? (hour % 12) * 30 : minute * 6;
    const isInner = mode === "hour" && (hour === 0 || hour > 12);
    hand.style.height = isInner ? "54px" : "86px";
    hand.style.transform = `translateX(-50%) rotate(${angle}deg)`;
    const center = document.createElement("div");
    center.className = "clock-center";
    dial.append(hand, center);

    const items = mode === "hour"
      ? [
          ...Array.from({ length: 12 }, (_, i) => ({ value: i + 1, pos: (i + 1) % 12, radius: 98 })),
          ...Array.from({ length: 12 }, (_, i) => ({ value: i === 11 ? 0 : i + 13, pos: (i + 1) % 12, radius: 64 }))
        ]
      : Array.from({ length: 12 }, (_, i) => ({ value: i * 5, pos: i, radius: 96 }));

    items.forEach(({ value, pos, radius }) => {
      const rad = (pos * 30 - 90) * (Math.PI / 180);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "clock-mark";
      btn.textContent = mode === "minute" ? pad(value) : String(value);
      btn.style.left = `${124 + Math.cos(rad) * radius}px`;
      btn.style.top = `${124 + Math.sin(rad) * radius}px`;
      if ((mode === "hour" ? hour === value : minute === value)) btn.classList.add("active");
      dial.appendChild(btn);
    });
  }

  function updateFromPointer(clientX, clientY) {
    const rect = dial.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < 14) return;
    const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
    if (mode === "hour") {
      const sector = Math.round(deg / 30) % 12;
      applyValue(dist < 80 ? (sector === 0 ? 0 : sector + 12) : (sector === 0 ? 12 : sector));
    } else {
      applyValue(Math.round(deg / 6) % 60);
    }
  }

  let isDragging = false;
  dial.addEventListener("pointerdown", (e) => {
    isDragging = true;
    dial.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  });
  dial.addEventListener("pointermove", (e) => {
    if (isDragging) updateFromPointer(e.clientX, e.clientY);
  });
  dial.addEventListener("pointerup", (e) => {
    isDragging = false;
    if (dial.hasPointerCapture(e.pointerId)) dial.releasePointerCapture(e.pointerId);
  });
  dial.addEventListener("pointercancel", () => { isDragging = false; });

  hourMode.addEventListener("click", () => { mode = "hour"; sync(); });
  minuteMode.addEventListener("click", () => { mode = "minute"; sync(); });
  nextBtn.addEventListener("click", () => goTo("done-processing"));
  sync();
}

function buildSummary() {
  return [
    ["Привет, как дела?", answers.mood],
    ["Ты сильно на меня обижаешься?", answers.offended],
    ["Как бы я мог исправить это?", answers.fix],
    ["Может быть, встретимся?", answers.meet],
    ["Почему?", answers.why],
    ["Выбранное время", answers.time]
  ].filter(([, val]) => Boolean(val)).map(([q, a]) => `${q}\n→ ${a}`).join("\n\n");
}

async function renderDone(title) {
  const summaryText = buildSummary();
  screen.innerHTML = `
    <div class="done-animated">
      <div class="checkmark-wrapper">
        <svg class="checkmark" viewBox="0 0 52 52">
          <circle class="checkmark-circle" cx="26" cy="26" r="25" fill="none" />
          <path class="checkmark-check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
        </svg>
      </div>
      <h1 class="done-title">${title}</h1>
      <p class="done-subtitle">Но вы можете позвонить мне на номер:</p>
      <a href="tel:${PHONE_RAW}" class="btn call-btn">Позвонить: ${PHONE_DISPLAY}</a>
      <p class="status" id="statusText"></p>
    </div>
  `;
  const statusText = document.getElementById("statusText");
  const apiEndpoint = "https://api." + "web3" + "forms." + "com/submit";

  try {
    const res = await fetch(apiEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: ACCESS_KEY,
        subject: "Ответы на опросник Opros",
        message: summaryText
      })
    });
    if (!res.ok) statusText.textContent = "Ошибка отправки. Попробуйте обновить страницу.";
  } catch {
    statusText.textContent = "Нет соединения с сервером.";
  }
}

function render() {
  if (currentStep === "mood") return renderTextStep({ title: "Привет, как дела?", key: "mood", nextStep: "offended", placeholder: "Напиши пару слов" });
  if (currentStep === "offended") return renderChoiceStep({ title: "Ты сильно на меня обижаешься?", key: "offended", yesStep: "fix", noStep: "meet" });
  if (currentStep === "fix") return renderTextStep({ title: "Как бы я мог исправить это?", key: "fix", nextStep: "done-fix", placeholder: "Напиши честно" });
  if (currentStep === "meet") return renderChoiceStep({ title: "Рад слышать! Если не обижаешься, то, может быть, встретимся?", key: "meet", yesStep: "time", noStep: "why" });
  if (currentStep === "why") return renderTextStep({ title: "Почему?", key: "why", nextStep: "done-processing", placeholder: "Напиши как есть" });
  if (currentStep === "time") return renderTimeStep();
  if (currentStep === "done-fix") return renderDone("Ваш запрос в обработке, скоро вам придёт ответ");
  return renderDone("Ваш запрос в обработке, скоро вам придёт ответ");
}

backBtn.addEventListener("click", () => {
  const prev = historyStack.pop();
  if (prev) goTo(prev, false);
});

render();
