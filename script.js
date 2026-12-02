const STORAGE_KEY = "timeboxing_app_v1";

const overviewEl = document.getElementById("overview-view");
const formEl = document.getElementById("taak-form");
const taakInputEl = document.getElementById("taak");
const tijdInputEl = document.getElementById("tijd");
const takenTbodyEl = document.getElementById("taken-tbody");
const voltooidTbodyEl = document.getElementById("voltooid-tbody");
const voltooidTellerEl = document.getElementById("voltooid-teller");

const focusViewEl = document.getElementById("focus-view");
const focusTaakNaamEl = document.getElementById("focus-taak-naam");
const focusTimerEl = document.getElementById("focus-timer");
const opnieuwBoxEl = document.getElementById("opnieuw-inplannen-box");
const extraMinutenInputEl = document.getElementById("extra-minuten");
const btnOpnieuwInplannen = document.getElementById("btn-opnieuw-inplannen");
const btnKlaar = document.getElementById("btn-klaar");
const btnStop = document.getElementById("btn-stop");
const btnZwevendVenster = document.getElementById("btn-zwevend-venster");
const zwevendVensterMeldingEl = document.getElementById("zwevend-venster-melding");

let state = loadState();
let activeSession = null;
let draggedTaskId = null;
let floatingWindow = null;

function createDefaultState() {
    return {
        tasks: [],
        completed: []
    };
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return createDefaultState();
        const parsed = JSON.parse(raw);
        return {
            tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
            completed: Array.isArray(parsed.completed) ? parsed.completed : []
        };
    } catch {
        return createDefaultState();
    }
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatSeconds(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function createGripIcon() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.classList.add("icon-svg");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", "M3.75 9h16.5m-16.5 6.75h16.5");
    svg.appendChild(path);
    return svg;
}

// Heroicons outline trash icon
function createTrashIcon() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.classList.add("icon-svg");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", "m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0");
    svg.appendChild(path);
    return svg;
}

function moveTask(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    const fromIndex = state.tasks.findIndex((t) => t.id === fromId);
    const toIndex = state.tasks.findIndex((t) => t.id === toId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [moved] = state.tasks.splice(fromIndex, 1);
    state.tasks.splice(toIndex, 0, moved);
    saveState();
    renderTasks();
}

function renderTasks() {
    takenTbodyEl.innerHTML = "";

    state.tasks.forEach((task) => {
        const tr = document.createElement("tr");
        tr.classList.add("taak-rij");
        tr.draggable = true;
        tr.dataset.id = task.id;

        tr.addEventListener("dragstart", () => {
            draggedTaskId = task.id;
            tr.classList.add("dragging");
        });

        tr.addEventListener("dragend", () => {
            draggedTaskId = null;
            tr.classList.remove("dragging");
            document.querySelectorAll(".taak-rij.drag-over").forEach((el) => {
                el.classList.remove("drag-over");
            });
        });

        tr.addEventListener("dragover", (e) => {
            e.preventDefault();
            if (draggedTaskId && draggedTaskId !== task.id) {
                tr.classList.add("drag-over");
            }
        });

        tr.addEventListener("dragleave", () => {
            tr.classList.remove("drag-over");
        });

        tr.addEventListener("drop", (e) => {
            e.preventDefault();
            tr.classList.remove("drag-over");
            moveTask(draggedTaskId, task.id);
        });

        const tdGrip = document.createElement("td");
        tdGrip.classList.add("col-grip");
        const gripBtn = document.createElement("button");
        gripBtn.type = "button";
        gripBtn.classList.add("grip-btn");
        gripBtn.title = "Sleep om volgorde te wijzigen";
        gripBtn.setAttribute("aria-label", "Sleep om volgorde te wijzigen");
        gripBtn.appendChild(createGripIcon());

        // Touch-ondersteuning voor slepen op mobiel
        gripBtn.addEventListener("touchstart", () => {
            draggedTaskId = task.id;
            tr.classList.add("dragging");
        }, { passive: true });

        gripBtn.addEventListener("touchmove", (e) => {
            if (!draggedTaskId) return;
            const touch = e.touches[0];
            const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
            const targetRow = targetEl ? targetEl.closest(".taak-rij") : null;
            document.querySelectorAll(".taak-rij.drag-over").forEach((el) => el.classList.remove("drag-over"));
            if (targetRow && targetRow.dataset.id !== draggedTaskId) {
                targetRow.classList.add("drag-over");
            }
        }, { passive: true });

        gripBtn.addEventListener("touchend", (e) => {
            if (!draggedTaskId) return;
            const touch = e.changedTouches[0];
            const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
            const targetRow = targetEl ? targetEl.closest(".taak-rij") : null;
            const targetId = targetRow ? targetRow.dataset.id : null;
            const currentId = draggedTaskId;

            draggedTaskId = null;
            tr.classList.remove("dragging");
            document.querySelectorAll(".taak-rij.drag-over").forEach((el) => el.classList.remove("drag-over"));

            if (targetId && targetId !== currentId) {
                moveTask(currentId, targetId);
            }
        });

        tdGrip.appendChild(gripBtn);

        const tdNaam = document.createElement("td");
        tdNaam.classList.add("taak");
        tdNaam.textContent = task.title;

        const tdTijd = document.createElement("td");
        tdTijd.textContent = formatSeconds(task.remainingSeconds);

        const tdStart = document.createElement("td");
        const startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.textContent = "Start de tijd";
        startBtn.addEventListener("click", () => startFocusSession(task.id));
        tdStart.appendChild(startBtn);

        const tdDelete = document.createElement("td");
        tdDelete.classList.add("col-actie");
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.classList.add("delete-btn");
        delBtn.title = "Taak verwijderen";
        delBtn.setAttribute("aria-label", `Verwijder ${task.title}`);
        delBtn.appendChild(createTrashIcon());
        delBtn.addEventListener("click", () => {
            state.tasks = state.tasks.filter((t) => t.id !== task.id);
            saveState();
            renderTasks();
        });
        tdDelete.appendChild(delBtn);

        tr.append(tdGrip, tdNaam, tdTijd, tdStart, tdDelete);
        takenTbodyEl.appendChild(tr);
    });
}

function renderCompleted() {
    voltooidTbodyEl.innerHTML = "";
    voltooidTellerEl.textContent = String(state.completed.length);

    state.completed.forEach((item) => {
        const tr = document.createElement("tr");
        tr.classList.add("voltooid-rij");

        const tdNaam = document.createElement("td");
        tdNaam.classList.add("taak");
        tdNaam.textContent = item.title;

        const tdTijd = document.createElement("td");
        tdTijd.textContent = `${item.minutes} min`;

        const tdDelete = document.createElement("td");
        tdDelete.classList.add("col-actie");
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.classList.add("delete-btn");
        delBtn.title = "Voltooide taak verwijderen";
        delBtn.setAttribute("aria-label", `Verwijder voltooide taak ${item.title}`);
        delBtn.appendChild(createTrashIcon());
        delBtn.addEventListener("click", () => {
            state.completed = state.completed.filter((c) => c.id !== item.id);
            saveState();
            renderCompleted();
        });
        tdDelete.appendChild(delBtn);

        tr.append(tdNaam, tdTijd, tdDelete);
        voltooidTbodyEl.appendChild(tr);
    });
}

function updateFocusUI() {
    if (!activeSession) return;

    focusTimerEl.textContent = formatSeconds(activeSession.remainingSeconds);
    focusTimerEl.classList.toggle("is-paused", activeSession.isPaused && activeSession.remainingSeconds > 0);

    const isFinished = activeSession.remainingSeconds <= 0;
    focusTimerEl.classList.toggle("is-finished", isFinished);
    opnieuwBoxEl.hidden = !isFinished;
    updateFloatingWindow();
}

function updateFloatingWindow() {
    if (!floatingWindow || !activeSession) return;

    const timerEl = floatingWindow.document.querySelector(".pip-timer");
    const toggleButton = floatingWindow.document.querySelector(".pip-toggle");
    if (!timerEl || !toggleButton) return;

    timerEl.textContent = formatSeconds(activeSession.remainingSeconds);
    timerEl.classList.toggle("is-paused", activeSession.isPaused && activeSession.remainingSeconds > 0);
    timerEl.classList.toggle("is-finished", activeSession.remainingSeconds <= 0);
    toggleButton.textContent = "❚❚";
    toggleButton.setAttribute("aria-label", activeSession.isPaused ? "Hervatten" : "Pauzeren");
    toggleButton.disabled = activeSession.remainingSeconds <= 0;
}

async function openFloatingWindow() {
    if (!activeSession) return;

    if (!("documentPictureInPicture" in window)) {
        zwevendVensterMeldingEl.textContent = "Zwevende vensters worden niet ondersteund in deze browser.";
        return;
    }

    try {
        floatingWindow = await window.documentPictureInPicture.requestWindow({
            width: 360,
            height: 190
        });

        const pipDocument = floatingWindow.document;
        pipDocument.title = "Timeboxing";
        const themeColor = pipDocument.createElement("meta");
        themeColor.name = "theme-color";
        themeColor.content = "#371611";
        pipDocument.head.appendChild(themeColor);

        const stylesheet = pipDocument.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = document.querySelector('link[rel="stylesheet"]').href;
        pipDocument.head.appendChild(stylesheet);
        pipDocument.body.classList.add("focus-pip-window");

        const card = pipDocument.createElement("main");
        card.className = "pip-card";

        const taskName = pipDocument.createElement("p");
        taskName.className = "pip-task";
        taskName.textContent = focusTaakNaamEl.textContent;

        const timer = pipDocument.createElement("p");
        timer.className = "pip-timer";

        const controls = pipDocument.createElement("div");
        controls.className = "pip-controls";

        const toggleButton = pipDocument.createElement("button");
        toggleButton.className = "pip-toggle";
        toggleButton.type = "button";
        toggleButton.title = "Pauzeren of hervatten";
        toggleButton.addEventListener("click", toggleFocusPause);

        const closeButton = pipDocument.createElement("button");
        closeButton.className = "pip-close";
        closeButton.type = "button";
        closeButton.textContent = "✖";
        closeButton.setAttribute("aria-label", "Sluiten");
        closeButton.addEventListener("click", () => floatingWindow?.close());

        controls.append(toggleButton, closeButton);
        card.append(taskName, timer, controls);
        pipDocument.body.appendChild(card);

        const currentWindow = floatingWindow;
        currentWindow.addEventListener("pagehide", () => {
            if (floatingWindow === currentWindow) floatingWindow = null;
        });

        zwevendVensterMeldingEl.textContent = "";
        updateFloatingWindow();
    } catch (error) {
        floatingWindow = null;
        zwevendVensterMeldingEl.textContent = `Zwevend venster openen is niet gelukt: ${error.message}`;
    }
}

function toggleFocusPause() {
    if (!activeSession || activeSession.remainingSeconds <= 0) return;
    activeSession.isPaused = !activeSession.isPaused;
    updateFocusUI();
}

function clearSessionInterval() {
    if (activeSession && activeSession.intervalId) {
        clearInterval(activeSession.intervalId);
        activeSession.intervalId = null;
    }
}

function startFocusSession(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    clearSessionInterval();

    activeSession = {
        taskId: task.id,
        remainingSeconds: Math.max(0, Number(task.remainingSeconds) || 0),
        isPaused: false,
        intervalId: null
    };

    focusTaakNaamEl.textContent = task.title;
    extraMinutenInputEl.value = "";
    overviewEl.style.display = "none";
    focusViewEl.classList.add("is-active");
    updateFocusUI();

    if (activeSession.remainingSeconds > 0) {
        activeSession.intervalId = setInterval(() => {
            if (!activeSession || activeSession.isPaused) return;

            if (activeSession.remainingSeconds > 1) {
                activeSession.remainingSeconds -= 1;
                updateFocusUI();
            } else {
                activeSession.remainingSeconds = 0;
                activeSession.isPaused = true;
                clearSessionInterval();
                updateFocusUI();
            }
        }, 1000);
    }
}

function exitFocusView() {
    clearSessionInterval();
    floatingWindow?.close();
    floatingWindow = null;
    activeSession = null;
    focusTimerEl.classList.remove("is-paused", "is-finished");
    opnieuwBoxEl.hidden = true;
    focusViewEl.classList.remove("is-active");
    overviewEl.style.display = "";
}

focusTimerEl.addEventListener("click", toggleFocusPause);
btnZwevendVenster.addEventListener("click", openFloatingWindow);

btnStop.addEventListener("click", () => {
    if (!activeSession) return;
    const task = state.tasks.find((t) => t.id === activeSession.taskId);
    if (task) {
        task.remainingSeconds = activeSession.remainingSeconds;
        saveState();
        renderTasks();
    }
    exitFocusView();
});

btnKlaar.addEventListener("click", () => {
    if (!activeSession) return;
    const taskIndex = state.tasks.findIndex((t) => t.id === activeSession.taskId);
    if (taskIndex !== -1) {
        const [finishedTask] = state.tasks.splice(taskIndex, 1);
        const minutesLogged = finishedTask.originalMinutes || Math.max(1, Math.round(finishedTask.remainingSeconds / 60));
        state.completed.unshift({
            id: finishedTask.id,
            title: finishedTask.title,
            minutes: minutesLogged
        });
        saveState();
        renderTasks();
        renderCompleted();
    }
    exitFocusView();
});

btnOpnieuwInplannen.addEventListener("click", () => {
    if (!activeSession || activeSession.remainingSeconds > 0) return;
    const extraMins = parseInt(extraMinutenInputEl.value, 10);
    if (!extraMins || extraMins < 1) {
        extraMinutenInputEl.focus();
        return;
    }

    const task = state.tasks.find((t) => t.id === activeSession.taskId);
    if (task) {
        task.remainingSeconds = extraMins * 60;
        task.originalMinutes = extraMins;
        saveState();
        renderTasks();
    }
    exitFocusView();
});

formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = taakInputEl.value.trim();
    const minutes = parseInt(tijdInputEl.value, 10);

    if (!title || !minutes || minutes < 1) return;

    state.tasks.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        remainingSeconds: minutes * 60,
        originalMinutes: minutes
    });

    saveState();
    renderTasks();

    taakInputEl.value = "";
    tijdInputEl.value = "";
    taakInputEl.focus();
});

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => { });
    });
}

renderTasks();
renderCompleted();