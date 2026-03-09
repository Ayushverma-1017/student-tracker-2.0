import express from "express";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const JWT_SECRET = "study-tracker-secret-key-2024";
const DATA_FILE = path.join(__dirname, "data", "database.json");

// Initialize data directory and file
const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize database if not exists
if (!fs.existsSync(DATA_FILE)) {
  const initialData = {
    users: [],
    studyLogs: []
  };
  fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
}

// Helper functions for database
function readDatabase() {
  try {
    const data = fs.readFileSync(DATA_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    return { users: [], studyLogs: [] };
  }
}

function writeDatabase(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS headers for API
app.use("/api", (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// Serve static files from public directory
app.use(express.static(path.join(__dirname, "public")));

// Auth Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Invalid or expired token" });
    }
    req.user = user;
    next();
  });
}

// ==================== AUTH ROUTES ====================

// Register new user
app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: "Username, email, and password are required" });
    }

    if (password.length < 4) {
      return res.status(400).json({ error: "Password must be at least 4 characters" });
    }

    const db = readDatabase();

    // Check if user already exists
    if (db.users.find(u => u.email === email)) {
      return res.status(400).json({ error: "Email already registered" });
    }
    if (db.users.find(u => u.username === username)) {
      return res.status(400).json({ error: "Username already taken" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user
    const newUser = {
      id: uuidv4(),
      username,
      email,
      displayName: displayName || username,
      password: hashedPassword,
      theme: "dark",
      createdAt: new Date().toISOString()
    };

    db.users.push(newUser);
    writeDatabase(db);

    // Generate token
    const token = jwt.sign(
      { id: newUser.id, username: newUser.username, email: newUser.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        displayName: newUser.displayName,
        theme: newUser.theme
      }
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Registration failed" });
  }
});

// Login user
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const db = readDatabase();
    const user = db.users.find(u => u.email === email);

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Generate token
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.displayName,
        theme: user.theme
      }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed" });
  }
});

// ==================== STUDY LOG ROUTES ====================

// Get all study logs (for authenticated users)
app.get("/api/logs", authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const userLogs = db.studyLogs.filter(log => log.userId === req.user.id);
    res.json(userLogs);
  } catch (error) {
    console.error("Error fetching logs:", error);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

// Add new study log (for authenticated users)
app.post("/api/logs", authenticateToken, (req, res) => {
  try {
    const { date, subject, hours, grade, notes } = req.body;

    if (!date || !subject || !hours) {
      return res.status(400).json({ error: "Date, subject, and hours are required" });
    }

    const db = readDatabase();
    
    const newLog = {
      id: uuidv4(),
      userId: req.user.id,
      date,
      subject: subject.toLowerCase(),
      displaySubject: subject.charAt(0).toUpperCase() + subject.slice(1),
      hours: parseFloat(hours),
      grade: grade ? parseFloat(grade) : null,
      notes: notes || "",
      timestamp: new Date().toISOString()
    };

    db.studyLogs.push(newLog);
    writeDatabase(db);

    res.status(201).json(newLog);
  } catch (error) {
    console.error("Error adding log:", error);
    res.status(500).json({ error: "Failed to add log" });
  }
});

// Delete a study log (for authenticated users)
app.delete("/api/logs/:id", authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const logIndex = db.studyLogs.findIndex(
      log => log.id === req.params.id && log.userId === req.user.id
    );

    if (logIndex === -1) {
      return res.status(404).json({ error: "Log not found" });
    }

    db.studyLogs.splice(logIndex, 1);
    writeDatabase(db);

    res.json({ message: "Log deleted successfully" });
  } catch (error) {
    console.error("Error deleting log:", error);
    res.status(500).json({ error: "Failed to delete log" });
  }
});

// Get user profile (for authenticated users)
app.get("/api/user/profile", authenticateToken, (req, res) => {
  try {
    const db = readDatabase();
    const user = db.users.find(u => u.id === req.user.id);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      theme: user.theme,
      createdAt: user.createdAt
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

// Update user profile (for authenticated users)
app.put("/api/user/profile", authenticateToken, async (req, res) => {
  try {
    const { displayName, theme } = req.body;
    const db = readDatabase();
    const userIndex = db.users.findIndex(u => u.id === req.user.id);

    if (userIndex === -1) {
      return res.status(404).json({ error: "User not found" });
    }

    if (displayName) {
      db.users[userIndex].displayName = displayName;
    }
    if (theme) {
      db.users[userIndex].theme = theme;
    }

    writeDatabase(db);

    res.json({
      message: "Profile updated successfully",
      user: {
        id: db.users[userIndex].id,
        username: db.users[userIndex].username,
        email: db.users[userIndex].email,
        displayName: db.users[userIndex].displayName,
        theme: db.users[userIndex].theme
      }
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

