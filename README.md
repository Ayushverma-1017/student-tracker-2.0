# 🎓 StudyTracker Pro

A full-stack study tracking application built with React and Express. Track your study sessions, visualize progress with charts, earn achievement badges, and stay motivated with daily goals and streak tracking.

![Version](https://img.shields.io/badge/version-2.0.0-blue)
![React](https://img.shields.io/badge/React-18.2.0-61DAFB)
![Express](https://img.shields.io/badge/Express-4.18.2-000000)

## ✨ Features

### 🔐 Authentication
- User registration and login with JWT tokens
- Secure password hashing with bcryptjs
- Persistent sessions across browser refreshes

### 📚 Study Log Management
- Add study entries with date, subject, hours, grade, and notes
- View all study logs in a chronological list
- Delete unwanted entries
- Auto-complete suggestions for subjects

### 📈 Data Visualization
- **Progress Chart**: Bar chart showing study hours over time (last 14 days)
- **Subject Distribution**: Pie chart showing hours per subject
- **Summary Statistics**: Total hours, average hours/day, most/least studied subjects

### 🍅 Productivity Tools
- **Pomodoro Timer**: 25-minute focus sessions with 5/15 minute break options
- **Daily Goals**: Set and track daily study hour targets
- **Streak Tracking**: Monitor consecutive study days

### 🏆 Achievement System
- First Step: Complete your first study session
- 3-Day Streak: Study for 3 consecutive days
- Week Warrior: Study for 7 consecutive days
- Study Starter: Complete 10 total hours
- Knowledge Seeker: Complete 50 total hours
- Study Master: Complete 100 total hours

### 🎨 Customization
- Dark/Light theme toggle
- Personalized display names

## 🛠️ Tech Stack

### Frontend
- **React 18.2.0** - UI library
- **Vite 5.0.0** - Build tool and dev server
- **Chart.js 4.4.1** - Data visualization
- **react-chartjs-2 5.2.0** - React wrapper for Chart.js

### Backend
- **Express.js 4.18.2** - Web framework
- **JSON Web Token (JWT)** - Authentication
- **bcryptjs 2.4.3** - Password hashing
- **uuid 9.0.0** - Unique ID generation

### Data Storage
- JSON file-based database (no external database required)

## 📁 Project Structure

```
student-tracker/
├── data/
│   └── database.json       # JSON database (users & study logs)
├── public/                 # Static assets
│   ├── index.html
│   ├── manifest.json
│   ├── script.js
│   ├── service-worker.js
│   └── style.css
├── src/                   # React source code
│   ├── App.jsx            # Main application component
│   ├── App.css            # App-specific styles
│   ├── index.css          # Global styles
│   └── main.jsx           # React entry point
├── index.html             # Vite entry HTML
├── server.js              # Express server with API routes
├── vite.config.js         # Vite configuration
├── package.json           # Dependencies and scripts
└── README.md              # This file
```

## 🚀 Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Steps

1. **Clone or navigate to the project directory**
   ```bash
   cd student-tracker
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Open your browser**
   Navigate to `http://localhost:5173` (Vite dev server)

### Production Build

To build for production:
```bash
npm run build
```

To preview the production build:
```bash
npm run preview
```

### Running the Backend Server

To run the Express backend separately:
```bash
npm run server
```

Or start everything at once:
```bash
npm start
```

The server runs on `http://localhost:3000`

## 📡 API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login and get JWT token |

**Register Request:**
```json
{
  "username": "string",
  "email": "string",
  "password": "string (min 4 chars)",
  "displayName": "string (optional)"
}
```

**Login Request:**
```json
{
  "email": "string",
  "password": "string"
}
```

### Study Logs (Protected Routes)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/logs` | Get all study logs for authenticated user |
| POST | `/api/logs` | Add a new study log |
| DELETE | `/api/logs/:id` | Delete a study log |

**Add Log Request:**
```json
{
  "date": "YYYY-MM-DD",
  "subject": "string",
  "hours": number,
  "grade": number (optional),
  "notes": "string (optional)"
}
```

### User Profile

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/user/profile` | Get user profile |
| PUT | `/api/user/profile` | Update profile (displayName, theme) |

**Update Profile Request:**
```json
{
  "displayName": "string",
  "theme": "dark" | "light"
}
```

## 🎮 Usage Guide

### Getting Started
1. Click the **Login** button in the top right
2. Click **Register** to create a new account
3. Enter your username, email, password, and optional display name
4. Click **Register** to create your account

### Adding Study Entries
1. Fill in the **Add Study Entry** form:
   - Select a date (defaults to today)
   - Enter the subject/topic
   - Enter hours studied
   - Optionally add a grade (0-100)
   - Optionally add notes
2. Click **Add Entry**

### Viewing Progress
- The **Progress Chart** shows your study hours over the last 14 days
- The **Hours by Subject** pie chart shows time distribution across subjects
- The **Summary** card shows total hours, average, and subject breakdown

### Using the Timer
1. Click **Start** to begin a 25-minute focus session
2. Use preset buttons (25m, 5m, 15m) to switch between focus and break modes
3. Click **Reset** to restart the timer

### Setting Daily Goals
1. In the **Daily Goal** card, enter your target hours
2. Click **Set** to save your goal
3. Track your progress with the visual progress bar

### Earning Badges
Badges are automatically awarded when you reach milestones:
- Complete your first study session
- Study 3 consecutive days
- Study 7 consecutive days
- Complete 10, 50, or 100 total hours

### Switching Themes
Click the theme toggle button (☀️/🌙) in the navbar to switch between dark and light modes.

## 🔒 Security Features

- JWT-based authentication
- bcrypt password hashing (10 rounds)
- CORS headers configured
- Security headers (X-Content-Type-Options, X-Frame-Options, X-XSS-Protection)
- Token expiration after 7 days

## 📝 License

This project is for educational purposes.

## 👤 Author

Created as a student tracking application during an internship project.

---

Made with ❤️ using React + Express

