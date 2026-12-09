import express from "express";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "database.json");
const DIST_DIR = path.join(__dirname, "dist");
const JWT_SECRET = process.env.JWT_SECRET || (
  process.env.NODE_ENV === "production" ? "" : "local-development-secret-change-before-deploying"
);

if (!JWT_SECRET) {
  throw new Error("Set JWT_SECRET to a long, random value before running in production.");
}

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ users: [], studyLogs: [] }, null, 2), { mode: 0o600 });
}

function readDatabase() {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  if (!data || !Array.isArray(data.users) || !Array.isArray(data.studyLogs)) {
    throw new Error("Database file has an invalid structure.");
  }
  return data;
}

function writeDatabase(data) {
  const temporaryFile = DATA_FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(temporaryFile, DATA_FILE);
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    theme: user.theme,
    dailyGoal: user.dailyGoal || 0,
    createdAt: user.createdAt
  };
}

function createToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    JWT_SECRET,
    { expiresIn: "7d", issuer: "study-tracker" }
  );
}

const SESSION_COOKIE = "study_session";
const SESSION_MAX_AGE = 7 * 24 * 60 * 60;

function getCookie(req, name) {
  const cookies = (req.headers.cookie || "").split(";");
  for (const cookie of cookies) {
    const separator = cookie.indexOf("=");
    if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(cookie.slice(separator + 1).trim());
    } catch {
      return "";
    }
  }
  return "";
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", SESSION_COOKIE + "=" + encodeURIComponent(token) +
    "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + SESSION_MAX_AGE + secure);
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", SESSION_COOKIE +
    "=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" + secure);
}

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  if (req.path.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  next();
});

// A small per-process limit to slow repeated login and registration attempts.
const authAttempts = new Map();
app.use("/api/auth", (req, res, next) => {
  const now = Date.now();
  const key = req.ip;
  if (authAttempts.size > 5000) {
    for (const [address, attempt] of authAttempts) {
      if (now - attempt.startedAt >= 15 * 60 * 1000) authAttempts.delete(address);
    }
  }
  const attempt = authAttempts.get(key);
  if (!attempt || now - attempt.startedAt >= 15 * 60 * 1000) {
    authAttempts.set(key, { startedAt: now, count: 1 });
    return next();
  }
  if (attempt.count >= 30) {
    return res.status(429).json({ error: "Too many sign-in attempts. Try again in 15 minutes." });
  }
  attempt.count += 1;
  next();
});

function authenticateToken(req, res, next) {
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const cookieToken = getCookie(req, SESSION_COOKIE);
  const token = cookieToken || match?.[1];
  if (!token) return res.status(401).json({ error: "Sign in to continue." });

  jwt.verify(token, JWT_SECRET, { issuer: "study-tracker" }, (error, user) => {
    if (error || !user?.id) return res.status(401).json({ error: "Your session is invalid or expired. Sign in again." });
    req.user = user;
    // Upgrade a valid token from the earlier localStorage-based release.
    if (!cookieToken && match) setSessionCookie(res, createToken(user));
    next();
  });
}

app.post("/api/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ message: "Signed out." });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    if (!isObject(req.body)) return res.status(400).json({ error: "Send registration details as JSON." });
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body.password;
    const displayName = typeof req.body.displayName === "string" ? req.body.displayName.trim() : "";

    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      return res.status(400).json({ error: "Username must be 3–32 characters and use letters, numbers, dots, underscores, or hyphens." });
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Password must be between 8 and 72 characters." });
    }
    if (displayName.length > 60) return res.status(400).json({ error: "Display name must be 60 characters or fewer." });

    let db = readDatabase();
    if (db.users.some(user => user.email.toLowerCase() === email)) {
      return res.status(409).json({ error: "Email already registered." });
    }
    if (db.users.some(user => user.username.toLowerCase() === username.toLowerCase())) {
      return res.status(409).json({ error: "Username already taken." });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    // Recheck after hashing so two concurrent registrations cannot claim the same account name.
    db = readDatabase();
    if (db.users.some(user => user.email.toLowerCase() === email)) {
      return res.status(409).json({ error: "Email already registered." });
    }
    if (db.users.some(user => user.username.toLowerCase() === username.toLowerCase())) {
      return res.status(409).json({ error: "Username already taken." });
    }

    const user = {
      id: uuidv4(),
      username,
      email,
      displayName: displayName || username,
      password: hashedPassword,
      theme: "dark",
      dailyGoal: 0,
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
    writeDatabase(db);
    setSessionCookie(res, createToken(user));
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    console.error("Registration error:", error.message);
    res.status(500).json({ error: "Could not create the account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    if (!isObject(req.body)) return res.status(400).json({ error: "Send login details as JSON." });
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body.password;
    if (!email || typeof password !== "string" || password.length > 72) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const db = readDatabase();
    const user = db.users.find(entry => entry.email.toLowerCase() === email);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    setSessionCookie(res, createToken(user));
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ error: "Could not sign in." });
  }
});

app.get("/api/logs", authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const userLogs = db.studyLogs
      .filter(log => log.userId === req.user.id)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.timestamp).localeCompare(String(b.timestamp)));
    res.json(userLogs);
  } catch (error) {
    console.error("Log read error:", error.message);
    res.status(500).json({ error: "Could not load study logs." });
  }
});

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

app.post("/api/logs", authenticateToken, (req, res) => {
  try {
    if (!isObject(req.body)) return res.status(400).json({ error: "Send the study entry as JSON." });
    const { date, hours, grade, notes } = req.body;
    const subject = typeof req.body.subject === "string" ? req.body.subject.trim() : "";
    const studyHours = Number(hours);
    if (!validDate(date)) return res.status(400).json({ error: "Choose a valid study date." });
    if (!subject || subject.length > 100) return res.status(400).json({ error: "Subject must be 1–100 characters." });
    if (!Number.isFinite(studyHours) || studyHours <= 0 || studyHours > 24) {
      return res.status(400).json({ error: "Study hours must be greater than 0 and no more than 24." });
    }
    const numericGrade = grade === undefined || grade === null || grade === "" ? null : Number(grade);
    if (numericGrade !== null && (!Number.isFinite(numericGrade) || numericGrade < 0 || numericGrade > 100)) {
      return res.status(400).json({ error: "Grade must be between 0 and 100." });
    }
    if (notes !== undefined && typeof notes !== "string") return res.status(400).json({ error: "Notes must be text." });
    const cleanNotes = (notes || "").trim();
    if (cleanNotes.length > 2000) return res.status(400).json({ error: "Notes must be 2,000 characters or fewer." });

    const db = readDatabase();
    const newLog = {
      id: uuidv4(),
      userId: req.user.id,
      date,
      subject: subject.toLowerCase(),
      displaySubject: subject.charAt(0).toUpperCase() + subject.slice(1),
      hours: studyHours,
      grade: numericGrade,
      notes: cleanNotes,
      timestamp: new Date().toISOString()
    };
    db.studyLogs.push(newLog);
    writeDatabase(db);
    res.status(201).json(newLog);
  } catch (error) {
    console.error("Log create error:", error.message);
    res.status(500).json({ error: "Could not save the study entry." });
  }
});

app.delete("/api/logs/:id", authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const index = db.studyLogs.findIndex(log => log.id === req.params.id && log.userId === req.user.id);
    if (index < 0) return res.status(404).json({ error: "Study entry not found." });
    db.studyLogs.splice(index, 1);
    writeDatabase(db);
    res.json({ message: "Study entry deleted." });
  } catch (error) {
    console.error("Log delete error:", error.message);
    res.status(500).json({ error: "Could not delete the study entry." });
  }
});

app.get("/api/user/profile", authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const user = db.users.find(entry => entry.id === req.user.id);
    if (!user) return res.status(404).json({ error: "Account not found." });
    res.json(publicUser(user));
  } catch (error) {
    console.error("Profile read error:", error.message);
    res.status(500).json({ error: "Could not load your profile." });
  }
});

app.put("/api/user/profile", authenticateToken, (req, res) => {
  try {
    if (!isObject(req.body)) return res.status(400).json({ error: "Send profile changes as JSON." });
    const db = readDatabase();
    const index = db.users.findIndex(entry => entry.id === req.user.id);
    if (index < 0) return res.status(404).json({ error: "Account not found." });

    const updates = req.body;
    if (Object.hasOwn(updates, "displayName")) {
      if (typeof updates.displayName !== "string" || updates.displayName.trim().length < 1 || updates.displayName.trim().length > 60) {
        return res.status(400).json({ error: "Display name must be 1–60 characters." });
      }
      db.users[index].displayName = updates.displayName.trim();
    }
    if (Object.hasOwn(updates, "theme")) {
      if (!["dark", "light"].includes(updates.theme)) return res.status(400).json({ error: "Theme must be dark or light." });
      db.users[index].theme = updates.theme;
    }
    if (Object.hasOwn(updates, "dailyGoal")) {
      const goal = Number(updates.dailyGoal);
      if (!Number.isFinite(goal) || goal < 0 || goal > 24) return res.status(400).json({ error: "Daily goal must be between 0 and 24 hours." });
      db.users[index].dailyGoal = goal;
    }
    if (!["displayName", "theme", "dailyGoal"].some(key => Object.hasOwn(updates, key))) {
      return res.status(400).json({ error: "No profile changes were provided." });
    }

    writeDatabase(db);
    res.json({ message: "Profile updated.", user: publicUser(db.users[index]) });
  } catch (error) {
    console.error("Profile update error:", error.message);
    res.status(500).json({ error: "Could not update your profile." });
  }
});

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api", (req, res) => res.status(404).json({ error: "API route not found." }));

if (fs.existsSync(path.join(DIST_DIR, "index.html"))) {
  app.use(express.static(DIST_DIR, { index: false }));
  app.get("*", (req, res) => res.sendFile(path.join(DIST_DIR, "index.html")));
} else {
  app.get("/", (_req, res) => res.status(503).send("The app is not built yet. Run npm run build, or start the Vite dev server with npm run dev."));
}

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log("StudyTracker server listening on port " + PORT));
