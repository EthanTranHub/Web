/* Shared code for all ETHub pages */
firebase.initializeApp(CONFIG.firebase);
const auth = firebase.auth();
const db = firebase.firestore();
const ADMIN_EMAIL = CONFIG.adminEmail.toLowerCase();
const $ = id => document.getElementById(id);

let _logoN = 0;
function logoSVG(size) {
  const id = "lg" + (++_logoN);
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-label="ETHub logo">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient>
  <filter id="${id}s" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity=".35"/></filter></defs>
  <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill="url(#${id})" filter="url(#${id}s)"/>
  <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.5"/>
  <path d="M21 19h19v5.5H27v5h11v5.5H27v5.5h14v5.5H21z" fill="#fff"/>
  <circle cx="46" cy="21" r="3" fill="#fff"/><circle cx="46" cy="43" r="3" fill="#fff" fill-opacity=".85"/>
  <path d="M43 21h-3M43 43h-2" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
}
function brandHTML(size, href) {
  return `<a class="brand" ${href ? `href="${href}"` : ""}>${logoSVG(size)}<span class="word">ET<i>Hub</i></span></a>`;
}
function fmtTime(d) {
  if (!d) return "";
  const t = d.toDate ? d.toDate() : d;
  return t.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function isAdminUser(u) { return u && u.emailVerified && (u.email || "").toLowerCase() === ADMIN_EMAIL; }

/* Make sure a profile document exists; promote the admin once their email is verified. */
async function ensureProfile(user) {
  const ref = db.collection("users").doc(user.uid);
  let snap = await ref.get();
  if (!snap.exists) {
    await ref.set({ name: user.displayName || user.email, email: user.email, status: "pending", role: "user",
      createdAt: firebase.firestore.FieldValue.serverTimestamp(), lastSeen: firebase.firestore.FieldValue.serverTimestamp() });
    snap = await ref.get();
  }
  let p = snap.data();
  if (isAdminUser(user) && (p.status !== "approved" || p.role !== "admin")) {
    await ref.update({ status: "approved", role: "admin" });
    p = (await ref.get()).data();
  }
  return p;
}

async function notifyAdmin(name, email) {
  const c = CONFIG.emailjs;
  if (!c.publicKey || typeof emailjs === "undefined") return;
  const link = location.href.replace(/[^/]*$/, "") + "admin.html";
  await emailjs.send(c.serviceId, c.templateId, { to_email: CONFIG.adminEmail, user_name: name, user_email: email, admin_link: link }, { publicKey: c.publicKey });
}

/* Guard for member pages. Resolves with {user, profile} or redirects to the login page. */
function requireAccess(opts = {}) {
  return new Promise(resolve => {
    const off = auth.onAuthStateChanged(async user => {
      off();
      try {
        if (!user) throw 0;
        await user.reload();
        if (!user.emailVerified) throw 0;
        await user.getIdToken(true);
        const profile = await ensureProfile(user);
        if (profile.status !== "approved") throw 0;
        if (opts.admin && profile.role !== "admin") throw 0;
        db.collection("users").doc(user.uid).update({ lastSeen: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
        renderNav(profile, opts.page);
        resolve({ user, profile });
      } catch (e) { location.href = "index.html"; }
    });
  });
}

function renderNav(profile, page) {
  const link = (h, label, key) => `<a href="${h}" class="${page === key ? "on" : ""}">${label}</a>`;
  $("nav").className = "nav";
  $("nav").innerHTML = brandHTML(38, "index.html") + `<div class="links">${link("chat.html", "Group Chat", "chat")}${link("media.html", "Photos &amp; Videos", "media")}${profile.role === "admin" ? link("admin.html", "Admin", "admin") : ""}</div>
    <span class="who"></span><button class="ghost sm" id="logout">Log out</button>`;
  $("nav").querySelector(".who").textContent = profile.name;
  $("logout").onclick = () => auth.signOut().then(() => (location.href = "index.html"));
}
