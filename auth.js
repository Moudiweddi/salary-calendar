
// Salary Calendar - Supabase Authentication
// Requires supabase-config.js to load before this file.

const PAGE = document.body.dataset.page;
const $ = id => document.getElementById(id);
const val = id => $(id)?.value?.trim() || "";

let BOX = "msg";
let BTN = "go";
let recoveryMode = false;

function showMessage(message, success = false) {
  const el = $(BOX);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("okk", success);
  if (!success) {
    const card = $("acard");
    if (card) {
      card.classList.remove("shake");
      void card.offsetWidth;
      card.classList.add("shake");
    }
  }
}

function busy(on) {
  const button = $(BTN);
  if (!button) return;
  button.disabled = on;
  button.dataset.original = button.dataset.original || button.textContent;
  button.textContent = on ? "Please wait…" : button.dataset.original;
}

function passwordError() {
  if (val("p").length < 6) return "Password needs at least 6 characters.";
  if (val("p") !== val("p2")) return "Passwords do not match.";
  return "";
}

function strength(password) {
  let n = 0;
  if (password.length >= 6) n++;
  if (password.length >= 10) n++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) n++;
  if (/\d/.test(password)) n++;
  if (/[^A-Za-z0-9]/.test(password)) n++;

  const bar = $("sb");
  if (bar) {
    bar.style.width = (password ? Math.max(15, n * 20) : 0) + "%";
    bar.style.background =
      n <= 2 ? "var(--bad)" : n <= 3 ? "var(--warn)" : "var(--ok)";
  }
}

function eye(id, button) {
  const field = $(id);
  const visible = field.type === "password";
  field.type = visible ? "text" : "password";
  button.textContent = visible ? "Hide" : "Show";
}

function enter(user) {
  try {
    sessionStorage.setItem(
      "salaryWho",
      user.user_metadata?.username || user.email || ""
    );
  } catch (e) {}
  location.replace("index.html?v=3.6");
}

function wire(form, box, button, action) {
  if (!form) return;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    BOX = box;
    BTN = button;
    busy(true);
    try {
      await action();
    } catch (error) {
      showMessage(error.message || "Something went wrong. Please try again.");
    } finally {
      busy(false);
    }
  });
}

// SIGN UP
async function doSignup() {
  const username = val("u");
  const email = val("e").toLowerCase();
  const phone = val("t");

  if (!/^[A-Za-z0-9_.-]{3,}$/.test(username)) {
    return showMessage("Username must contain at least 3 valid characters.");
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return showMessage("Enter a valid email address.");
  }
  if (phone.replace(/\D/g, "").length < 8) {
    return showMessage("Enter a valid phone number.");
  }

  const problem = passwordError();
  if (problem) return showMessage(problem);

  const { data, error } = await sb.auth.signUp({
    email,
    password: val("p"),
    options: {
      data: { username, phone },
      emailRedirectTo: location.origin + location.pathname.replace(
        "signup.html", "login.html"
      )
    }
  });

  if (error) throw error;

  if (data.session) {
    enter(data.user);
  } else {
    showMessage(
      "Your account was created. Please check your email and confirm your address before logging in.",
      true
    );
  }
}

// LOG IN
async function doLogin() {
  const email = val("u").toLowerCase();
  const password = val("p");

  if (!email || !password) {
    return showMessage("Enter your email address and password.");
  }

  const { data, error } = await sb.auth.signInWithPassword({
    email,
    password
  });

  if (error) throw error;
  enter(data.user);
}

// PASSWORD RECOVERY
function showNewPassword() {
  recoveryMode = true;
  if ($("step1")) $("step1").style.display = "none";
  if ($("step2")) $("step2").style.display = "block";
  if ($("at")) $("at").textContent = "Choose a new password";
  if ($("as")) $("as").textContent = "Enter and confirm your new password.";
  if ($("go")) $("go").textContent = "Update password";
}

async function doRecover() {
  if (recoveryMode) {
    const problem = passwordError();
    if (problem) return showMessage(problem);

    const { error } = await sb.auth.updateUser({
      password: val("p")
    });
    if (error) throw error;

    showMessage("Password updated successfully. Please log in.", true);
    setTimeout(() => location.replace("login.html?manual"), 1500);
    return;
  }

  const email = val("e").toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return showMessage("Enter your registered email address.");
  }

  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + location.pathname
  });

  if (error) throw error;
  showMessage("Password reset link sent. Please check your email.", true);
}

// CHANGE PASSWORD
async function doChange() {
  const problem = passwordError();
  if (problem) return showMessage(problem);

  const { error } = await sb.auth.updateUser({
    password: val("p")
  });
  if (error) throw error;

  ["cur", "p", "p2"].forEach(id => {
    if ($(id)) $(id).value = "";
  });

  strength("");
  showMessage("Password changed successfully.", true);
}

// LOG OUT
function logout() {
  sb.auth.signOut().finally(() => {
    sessionStorage.removeItem("salaryWho");
    location.replace("login.html");
  });
}

// INITIALIZE PAGE
async function initAuth() {
  const { data, error } = await sb.auth.getSession();
  if (error) throw error;

  const session = data.session;

  if (PAGE === "signup") {
    if (session) return location.replace("index.html");
    if ($("replace")) $("replace").style.display = "none";
    wire($("aform"), "msg", "go", doSignup);
  }

  if (PAGE === "login") {
    if (session) return location.replace("index.html");
    if ($("pform")) $("pform").style.display = "none";
    if ($("usepin")) $("usepin").style.display = "none";
    wire($("aform"), "msg", "go", doLogin);
  }

  if (PAGE === "recover") {
    ["u", "t"].forEach(id => {
      const field = $(id);
      if (field) {
        const container = field.closest(".f");
        if (container) container.style.display = "none";
      }
    });

    if ($("as")) {
      $("as").textContent =
        "Enter your account email address and we'll send you a reset link.";
    }

    sb.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") showNewPassword();
    });

    if (location.hash.includes("type=recovery")) showNewPassword();

    wire($("aform"), "msg", "go", doRecover);
  }

  if (PAGE === "security") {
    if (!session) return location.replace("login.html");

    if ($("pform")) $("pform").style.display = "none";
    if ($("rmpin")) $("rmpin").style.display = "none";

    wire($("aform"), "msg", "go", doChange);
  }
}

if (["signup", "login", "recover", "security"].includes(PAGE)) {
  initAuth().catch(error => {
    showMessage(error.message || "Unable to connect to the account service.");
  });
}

if (typeof applyLang === "function") applyLang();
