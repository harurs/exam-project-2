import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, firebaseReady } from "./firebase-config.js";

const message = document.querySelector("#auth-message");
const password = document.querySelector("#password");
const toggle = document.querySelector("#toggle-password");

const CONFIG_ERROR =
  "Firebase не настроен";

const ERRORS = {
  "auth/email-already-in-use": "Email уже занят",
  "auth/invalid-credential": "Неверный email или пароль",
  "auth/wrong-password": "Неверный email или пароль",
  "auth/user-not-found": "Неверный email или пароль",
  "auth/weak-password": "Пароль короче 6 символов",
  "auth/invalid-email": "Неверный email",
};

function show(text = "") {
  message.textContent = text;
  message.classList.toggle("hidden", !text);
}

toggle.addEventListener("click", () => {
  const revealed = password.type === "password";
  password.type = revealed ? "text" : "password";
  toggle.textContent = revealed ? "Скрыть" : "Показать";
});

if (!firebaseReady) show(CONFIG_ERROR);
if (new URLSearchParams(location.search).has("denied")) show("Нет доступа");

function onSubmit(form, action) {
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    show();
    if (!firebaseReady) return show(CONFIG_ERROR);

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await action(form.email.value.trim(), form.password.value);
    } catch (error) {
      show(ERRORS[error.code] ?? "Ошибка, попробуйте ещё раз");
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit(document.querySelector("#register-form"), async (email, pwd) => {
  const { user } = await createUserWithEmailAndPassword(auth, email, pwd);
  await setDoc(doc(db, "users", user.uid), { email: user.email, role: "user" });
  location.href = "./index.html";
});

onSubmit(document.querySelector("#login-form"), async (email, pwd) => {
  const { user } = await signInWithEmailAndPassword(auth, email, pwd);
  const snap = await getDoc(doc(db, "users", user.uid));
  if (snap.exists() && snap.data().role === "admin") {
    location.href = "./admin.html";
    return;
  }
  await signOut(auth);
  show("Нет доступа");
});
