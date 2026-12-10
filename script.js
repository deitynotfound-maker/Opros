const ENDPOINT_URL = ""; // Вставьте URL формы Formspree, если хотите получать ответы

const screen = document.getElementById("screen");
const backBtn = document.getElementById("backBtn");

const historyStack = [];
let currentStep = "mood";

const answers = {
  mood: "",
  offended: "",
  fix: "",
  meet: "",
  why: "",
  time: ""
};

function pad(n) {
  return String(n).padStart(2, "0");
}

function goTo(step, push = true) {
  if (push && currentStep !== step) {
    historyStack.push(currentStep);
  }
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

  [
    { label: "Да", next: yesStep },
    { label: "Нет", next: noStep }
  ].forEach((item) => {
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
  let hour = 18;
  let minute = 0;
  let mode = "hour"; // "hour" (00–23) или "minute" (00–55)
  let picked = Boolean(answers.time);

  if (answers.time) {
    const [h, m] = answers.time.split(":").map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      hour = h;
      minute = m;
    }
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

  function applyValue(val, autoSwitch) {
    picked = true;
    if (mode === "hour") {
      hour = val;
      if (autoSwitch) mode = "minute";
    } else {
      minute = val;
    }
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

      const isActive = mode === "hour" ? hour === value : minute === value;
      if (isActive) btn.classList.add("active");

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        applyValue(value, true);
      });

      dial.appendChild(btn);
    });
  }

  function pickFromPointer(clientX, clientY, autoSwitch) {
    const rect = dial.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < 16) return;

    const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
    if (mode === "hour") {
      const sector = Math.round(deg / 30) % 12;
      const inner = dist < 80;
      const val = inner
        ? (sector === 0 ? 0 : sector + 12)
        : (sector === 0 ? 12 : sector);
      applyValue(val, autoSwitch);
    } else {
      const val = Math.round(deg / 6) % 60;
      applyValue(val, false);
    }
  }

  let dragging = false;
  dial.addEventListener("pointerdown", (e) => {
    if (e.target.classList.contains("clock-mark")) return;
    dragging = true;
    pickFromPointer(e.clientX, e.clientY, false);
  });
  dial.addEventListener("pointermove", (e) => {
    if (dragging) pickFromPointer(e.clientX, e.clientY, false);
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
  });

  hourMode.addEventListener("click", () => {
    mode = "hour";
    sync();
  });
  minuteMode.addEventListener("click", () => {
    mode = "minute";
    sync();
  });
  nextBtn.addEventListener("click", () => goTo("done-processing"));

  sync();
}

function buildSummary() {
  const rows = [
    ["Привет, как дела?", answers.mood],
    ["Ты сильно на меня обижаешься?", answers.offended],
    ["Как бы я мог исправить это?", answers.fix],
    ["Может быть, встретимся?", answers.meet],
    ["Почему?", answers.why],
    ["Выбранное время", answers.time]
  ];
  return rows
    .filter(([, val]) => Boolean(val))
    .map(([q, a]) => `${q}\n→ ${a}`)
    .join("\n\n");
}

async function renderDone(title) {
  const summaryText = buildSummary();
  screen.innerHTML = `
    <h1>${title}</h1>
    <div class="summary" id="summaryBox"></div>
    <button type="button" class="btn ghost" id="copyBtn">Скопировать ответы</button>
    <p class="status" id="statusText"></p>
  `;

  document.getElementById("summaryBox").textContent = summaryText;
  const statusText = document.getElementById("statusText");

  document.getElementById("copyBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      statusText.textContent = "Скопировано.";
    } catch {
      statusText.textContent = "Не вышло скопировать — выдели текст выше.";
    }
  });

  if (!ENDPOINT_URL) return;

  try {
    const res = await fetch(ENDPOINT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(answers)
    });
    if (!res.ok) statusText.textContent = "Не отправилось — можно скопировать ответы.";
  } catch {
    statusText.textContent = "Нет связи — можно скопировать ответы.";
  }
}

function render() {
  if (currentStep === "mood") {
    return renderTextStep({
      title: "Привет, как дела?",
      key: "mood",
      nextStep: "offended",
      placeholder: "Напиши пару слов"
    });
  }
  if (currentStep === "offended") {
    return renderChoiceStep({
      title: "Ты сильно на меня обижаешься?",
      key: "offended",
      yesStep: "fix",
      noStep: "meet"
    });
  }
  if (currentStep === "fix") {
    return renderTextStep({
      title: "Как бы я мог исправить это?",
      key: "fix",
      nextStep: "done-fix",
      placeholder: "Напиши честно"
    });
  }
  if (currentStep === "meet") {
    return renderChoiceStep({
      title: "Рад слышать! Если не обижаешься, то, может быть, встретимся?",
      key: "meet",
      yesStep: "time",
      noStep: "why"
    });
  }
  if (currentStep === "why") {
    return renderTextStep({
      title: "Почему?",
      key: "why",
      nextStep: "done-processing",
      placeholder: "Напиши как есть"
    });
  }
  if (currentStep === "time") {
    return renderTimeStep();
  }
  if (currentStep === "done-fix") {
    return renderDone("Ваш запрос в обработке, скоро вам придёт ответ");
  }
  return renderDone("Ваш запрос обрабатывается");
}

backBtn.addEventListener("click", () => {
  const prev = historyStack.pop();
  if (prev) goTo(prev, false);
});

render();
