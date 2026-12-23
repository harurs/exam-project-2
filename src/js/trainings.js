import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db, firebaseReady } from "./firebase-config.js";

const DAYS = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
  "Воскресенье",
];

const CONFIG_ERROR =
  "Firebase не настроен";
const BAD_INPUT = "Проверьте поля";

const field = (id) => document.querySelector(`#${id}`);
const form = field("training-form");
const tbody = field("trainings-tbody");
const message = field("trainings-message");
const logoutBtn = field("logout-btn");

const trainings = firebaseReady ? collection(db, "trainings") : null;

let rows = [];
let editingId = null;

function show(text = "") {
  message.textContent = text;
  message.classList.toggle("hidden", !text);
}

function parse(name, trainer, day, duration) {
  const minutes = Number(duration);
  const ok = name && trainer && DAYS.includes(day) && Number.isInteger(minutes);
  if (!ok || minutes < 1 || minutes > 600) return null;
  return { name, trainer, day, duration: minutes };
}

const INPUT =
  "w-full h-9 px-2.5 bg-surface border border-gray-300 rounded-md text-sm " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";

function cellInput(value, type) {
  const input = document.createElement("input");
  input.type = type;
  input.value = value;
  input.className = INPUT;
  input.required = true;
  return input;
}

function cellSelect(value) {
  const select = document.createElement("select");
  select.className = INPUT;
  for (const day of DAYS) {
    const option = document.createElement("option");
    option.value = day;
    option.textContent = day;
    option.selected = day === value;
    select.appendChild(option);
  }
  return select;
}

function button(label, className, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.className = className;
  btn.addEventListener("click", onClick);
  return btn;
}

function render() {
  tbody.replaceChildren();

  if (rows.length === 0) {
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "py-6 px-4 text-center text-sm";
    td.textContent = "Тренировок пока нет";
    const tr = document.createElement("tr");
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  rows.sort(
    (a, b) =>
      DAYS.indexOf(a.day) - DAYS.indexOf(b.day) ||
      a.name.localeCompare(b.name, "ru"),
  );

  for (const row of rows) {
    const tr = document.createElement("tr");

    if (editingId === row.id) {
      const name = cellInput(row.name, "text");
      const trainer = cellInput(row.trainer, "text");
      const day = cellSelect(row.day);
      const duration = cellInput(String(row.duration), "number");

      for (const control of [name, trainer, day, duration]) {
        const td = document.createElement("td");
        td.className = "py-2.5 px-3";
        td.appendChild(control);
        tr.appendChild(td);
      }

      const actions = document.createElement("td");
      actions.className = "py-2.5 px-4 text-right whitespace-nowrap space-x-2";
      actions.append(
        button(
          "✓",
          "inline-flex items-center justify-center w-8 h-8 font-bold text-surface bg-primary rounded-md cursor-pointer hover:brightness-90 disabled:opacity-60",
          () => save(row.id, name, trainer, day, duration),
        ),
        button(
          "✕",
          "inline-flex items-center justify-center w-8 h-8 font-bold text-text border border-gray-300 rounded-md cursor-pointer hover:bg-bg",
          () => {
            editingId = null;
            render();
          },
        ),
      );
      tr.appendChild(actions);
    } else {
      for (const value of [row.name, row.trainer, row.day, `${row.duration} мин`]) {
        const td = document.createElement("td");
        td.className = "py-3 px-4";
        td.textContent = value;
        tr.appendChild(td);
      }

      const actions = document.createElement("td");
      actions.className = "py-3 px-4 text-right whitespace-nowrap space-x-2";
      actions.append(
        button(
          "Изменить",
          "h-8 px-3 text-xs font-semibold text-primary border border-gray-300 rounded-md cursor-pointer hover:bg-bg",
          () => {
            editingId = row.id;
            render();
          },
        ),
        button(
          "Удалить",
          "h-8 px-3 text-xs font-semibold text-danger border border-gray-300 rounded-md cursor-pointer hover:bg-danger/10",
          (event) => remove(row.id, event.currentTarget),
        ),
      );
      tr.appendChild(actions);
    }

    tbody.appendChild(tr);
  }
}

async function load() {
  show();
  try {
    const snapshot = await getDocs(trainings);
    rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    render();
  } catch {
    show("Не удалось загрузить");
  }
}

async function save(id, name, trainer, day, duration) {
  show();
  const data = parse(
    name.value.trim(),
    trainer.value.trim(),
    day.value,
    duration.value,
  );
  if (!data) return show(BAD_INPUT);

  try {
    await updateDoc(doc(db, "trainings", id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
    rows = rows.map((item) => (item.id === id ? { ...item, ...data } : item));
    editingId = null;
    render();
  } catch {
    show("Не удалось сохранить");
  }
}

async function remove(id, btn) {
  show();
  btn.disabled = true;
  try {
    await deleteDoc(doc(db, "trainings", id));
    rows = rows.filter((item) => item.id !== id);
    if (editingId === id) editingId = null;
    render();
  } catch {
    show("Не удалось удалить");
    btn.disabled = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  show();
  if (!firebaseReady) return show(CONFIG_ERROR);

  const data = parse(
    field("name").value.trim(),
    field("trainer").value.trim(),
    field("day").value,
    field("duration").value,
  );
  if (!data) return show(BAD_INPUT);

  const submitBtn = form.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  try {
    const ref = await addDoc(trainings, { ...data, createdAt: serverTimestamp() });
    rows.push({ id: ref.id, ...data });
    form.reset();
    render();
  } catch {
    show("Не удалось добавить");
  } finally {
    submitBtn.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  location.href = "./index.html";
});

if (!firebaseReady) {
  show(CONFIG_ERROR);
} else {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      location.href = "./index.html";
      return;
    }
    try {
      const snap = await getDoc(doc(db, "users", user.uid));
      if (!snap.exists() || snap.data().role !== "admin") {
        await signOut(auth);
        location.href = "./index.html?denied=1";
        return;
      }
      await load();
    } catch {
      show("Ошибка доступа");
    }
  });
}
