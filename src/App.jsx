import React, { useState, useEffect, useCallback } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import './App.css';

// Register ChartJS components
ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

// ==================== AUTH SERVICE ====================
const AuthService = {
  getToken: () => localStorage.getItem('authToken'),
  getUser: () => JSON.parse(localStorage.getItem('currentUser') || 'null'),
  
  login: async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    localStorage.setItem('authToken', data.token);
    localStorage.setItem('currentUser', JSON.stringify(data.user));
    return data.user;
  },
  
  register: async (username, email, password, displayName) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, displayName })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    localStorage.setItem('authToken', data.token);
    localStorage.setItem('currentUser', JSON.stringify(data.user));
    return data.user;
  },
  
  logout: () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
  }
};

// ==================== COMPONENTS ====================

// Navbar Component
const Navbar = ({ user, onLoginClick, onLogout, theme, onThemeToggle, stats }) => (
  <nav className="navbar">
    <div className="navbar-brand">
      <span className="brand-icon">🎓</span>
      <div className="brand-text">
        <h1>StudyTracker Pro</h1>
        <span>Master Your Learning Journey</span>
      </div>
    </div>
    
    <div className="navbar-stats">
      <div className="stat-mini">
        <span>🔥</span>
        <span>{stats.streak}</span>
        <small>Streak</small>
      </div>
      <div className="stat-mini">
        <span>⏰</span>
        <span>{stats.todayHours}h</span>
        <small>Today</small>
      </div>
      <div className="stat-mini">
        <span>🏆</span>
        <span>{stats.badges}</span>
        <small>Badges</small>
      </div>
    </div>
    
    <div className="navbar-actions">
      {user ? (
        <>
          <div className="user-info">
            <span>👤</span>
            <span>{user.displayName || user.username}</span>
          </div>
          <button className="btn btn-logout" onClick={onLogout}>
            🚪 Logout
          </button>
        </>
      ) : (
        <button className="btn btn-login" onClick={onLoginClick}>
          🔐 Login
        </button>
      )}
      <button className="btn btn-theme" onClick={onThemeToggle}>
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
    </div>
  </nav>
);

// Auth Modal Component
const AuthModal = ({ isOpen, onClose, onLogin, onRegister }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({ username: '', email: '', password: '', displayName: '' });
  const [error, setError] = useState('');
  
  if (!isOpen) return null;
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegister) {
        await onRegister(formData.username, formData.email, formData.password, formData.displayName);
      } else {
        await onLogin(formData.email, formData.password);
      }
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };
  
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        <h2>{isRegister ? 'Create Account' : 'Welcome Back!'}</h2>
        
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <input type="text" placeholder="Username" value={formData.username} 
                onChange={e => setFormData({...formData, username: e.target.value})} required />
              <input type="text" placeholder="Display Name (Optional)" value={formData.displayName}
                onChange={e => setFormData({...formData, displayName: e.target.value})} />
            </>
          )}
          <input type="email" placeholder="Email" value={formData.email}
            onChange={e => setFormData({...formData, email: e.target.value})} required />
          <input type="password" placeholder="Password" value={formData.password}
            onChange={e => setFormData({...formData, password: e.target.value})} required minLength={4} />
          
          <button type="submit" className="btn btn-primary btn-full">
            {isRegister ? '📝 Register' : '🔓 Login'}
          </button>
        </form>
        
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <span onClick={() => setIsRegister(!isRegister)}>
            {isRegister ? 'Login' : 'Register'}
          </span>
        </p>
      </div>
    </div>
  );
};

// Timer Component
const Timer = () => {
  const [time, setTime] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState('focus');
  
  useEffect(() => {
    let interval;
    if (isRunning && time > 0) {
      interval = setInterval(() => setTime(t => t - 1), 1000);
    } else if (time === 0) {
      setIsRunning(false);
    }
    return () => clearInterval(interval);
  }, [isRunning, time]);
  
  const formatTime = (s) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;
  
  const reset = (mins) => {
    setTime(mins * 60);
    setIsRunning(false);
    setMode(mins === 25 ? 'focus' : mins === 5 ? 'break' : 'longBreak');
  };
  
  return (
    <div className={`timer-card timer-${mode}`}>
      <h3>🍅 Focus Timer</h3>
      <div className="timer-display">{formatTime(time)}</div>
      <div className="timer-label">
        {mode === 'focus' ? 'Focus Time' : mode === 'break' ? 'Short Break' : 'Long Break'}
      </div>
      <div className="timer-controls">
        <button className="btn btn-success" onClick={() => setIsRunning(!isRunning)}>
          {isRunning ? '⏸️ Pause' : '▶️ Start'}
        </button>
        <button className="btn btn-warning" onClick={() => reset(25)}>🔄 Reset</button>
      </div>
      <div className="timer-presets">
        <button onClick={() => reset(25)}>25m</button>
        <button onClick={() => reset(5)}>5m</button>
        <button onClick={() => reset(15)}>15m</button>
      </div>
    </div>
  );
};

// Badges Component
const Badges = ({ achievements }) => {
  const badges = [
    { id: 'firstEntry', icon: '🎯', name: 'First Step', desc: 'Complete your first study session' },
    { id: 'streak3', icon: '🔥', name: '3-Day Streak', desc: 'Study for 3 consecutive days' },
    { id: 'streak7', icon: '⚡', name: 'Week Warrior', desc: 'Study for 7 consecutive days' },
    { id: 'hours10', icon: '📚', name: 'Study Starter', desc: 'Complete 10 total hours' },
    { id: 'hours50', icon: '🎓', name: 'Knowledge Seeker', desc: 'Complete 50 total hours' },
    { id: 'hours100', icon: '🏆', name: 'Study Master', desc: 'Complete 100 total hours' },
  ];
  
  const earned = Object.values(achievements).filter(Boolean).length;
  
  return (
    <div className="badges-card">
      <h3>🏆 Achievement Badges</h3>
      <div className="badges-progress">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${(earned / badges.length) * 100}%` }}></div>
        </div>
        <span>{earned}/{badges.length} badges earned</span>
      </div>
      <div className="badges-grid">
        {badges.map(badge => (
          <div key={badge.id} className={`badge ${achievements[badge.id] ? 'earned' : 'locked'}`}>
            <span className="badge-icon">{badge.icon}</span>
            <span className="badge-name">{badge.name}</span>
            <span className="badge-desc">{badge.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Study Form Component
const StudyForm = ({ onAddEntry, subjects }) => {
  const [formData, setFormData] = useState({ date: new Date().toISOString().split('T')[0], subject: '', hours: '', grade: '', notes: '' });
  
  const handleSubmit = (e) => {
    e.preventDefault();
    onAddEntry(formData);
    setFormData({ ...formData, subject: '', hours: '', grade: '', notes: '' });
  };
  
  return (
    <form className="study-form" onSubmit={handleSubmit}>
      <h3>📚 Add Study Entry</h3>
      <div className="form-grid">
        <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} required />
        <input type="text" placeholder="Subject/Topic" value={formData.subject}
          onChange={e => setFormData({...formData, subject: e.target.value})} required list="subjects" />
        <datalist id="subjects">
          {subjects.map(s => <option key={s} value={s} />)}
        </datalist>
        <input type="number" placeholder="Hours" step="0.25" min="0" max="24" value={formData.hours}
          onChange={e => setFormData({...formData, hours: e.target.value})} required />
        <input type="number" placeholder="Grade (Optional)" step="0.1" min="0" max="100" value={formData.grade}
          onChange={e => setFormData({...formData, grade: e.target.value})} />
      </div>
      <textarea placeholder="Notes/Thoughts..." value={formData.notes}
        onChange={e => setFormData({...formData, notes: e.target.value})} />
      <button type="submit" className="btn btn-primary">➕ Add Entry</button>
    </form>
  );
};

// Log List Component
const LogList = ({ logs, onDelete }) => {
  if (logs.length === 0) {
    return <div className="logs-empty">No logs yet. Start studying! 📚</div>;
  }
  
  return (
    <div className="logs-card">
      <h3>📘 My Logs</h3>
      <div className="logs-list">
        {[...logs].reverse().map(log => (
          <div key={log.id} className="log-entry">
            <div className="log-header">
              <span className="log-date">📅 {log.date}</span>
              <span className="log-subject">📖 {log.displaySubject}</span>
            </div>
            <div className="log-details">
              <span>⏰ {log.hours}h</span>
              {log.grade && <span>🎯 {log.grade}%</span>}
              {log.notes && <span>📝 {log.notes}</span>}
            </div>
            <button className="btn-delete" onClick={() => onDelete(log.id)}>❌</button>
          </div>
        ))}
      </div>
    </div>
  );
};

// Charts Component
const Charts = ({ logs }) => {
  const dateData = {};
  logs.forEach(log => {
    dateData[log.date] = (dateData[log.date] || 0) + log.hours;
  });
  
  const subjectData = {};
  logs.forEach(log => {
    subjectData[log.displaySubject] = (subjectData[log.displaySubject] || 0) + log.hours;
  });
  
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#888' } } },
    scales: {
      y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' } },
      x: { grid: { color: 'rgba(255,255,255,0.1)' } }
    }
  };
  
  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981', '#06b6d4', '#3b82f6'];
  
  return (
    <div className="charts-container">
      <div className="chart-card">
        <h3>📈 Progress Chart</h3>
        <div className="chart-wrapper">
          <Bar data={{
            labels: Object.keys(dateData).slice(-14),
            datasets: [{ label: 'Hours Studied', data: Object.values(dateData).slice(-14), backgroundColor: '#6366f1' }]
          }} options={chartOptions} />
        </div>
      </div>
      <div className="chart-card">
        <h3>📚 Hours by Subject</h3>
        <div className="chart-wrapper">
          <Pie data={{
            labels: Object.keys(subjectData),
            datasets: [{ data: Object.values(subjectData), backgroundColor: colors.slice(0, Object.keys(subjectData).length) }]
          }} options={{ ...chartOptions, plugins: { legend: { position: 'bottom', labels: { color: '#888' } } } }} />
        </div>
      </div>
    </div>
  );
};

// Summary Component
const Summary = ({ logs }) => {
  const total = logs.reduce((sum, log) => sum + log.hours, 0);
  const avg = logs.length ? (total / logs.length).toFixed(2) : 0;
  
  const subjectStats = {};
  logs.forEach(log => {
    subjectStats[log.displaySubject] = (subjectStats[log.displaySubject] || 0) + log.hours;
  });
  
  const subjects = Object.entries(subjectStats);
  const most = subjects.length ? subjects.reduce((a, b) => a[1] > b[1] ? a : b)[0] : '-';
  const least = subjects.length ? subjects.reduce((a, b) => a[1] < b[1] ? a : b)[0] : '-';
  
  return (
    <div className="summary-card">
      <h3>📊 Summary</h3>
      <div className="summary-stats">
        <div className="stat-box">
          <span className="stat-value">{total.toFixed(1)}</span>
          <span className="stat-label">Total Hours</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{avg}</span>
          <span className="stat-label">Avg Hours/Day</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{most}</span>
          <span className="stat-label">Most Studied</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{least}</span>
          <span className="stat-label">Least Studied</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{logs.length}</span>
          <span className="stat-label">Total Entries</span>
        </div>
      </div>
    </div>
  );
};

// Streak Component
const Streak = ({ logs }) => {
  const [streak, setStreak] = useState(0);
  
  useEffect(() => {
    if (logs.length === 0) { setStreak(0); return; }
    const dates = [...new Set(logs.map(l => l.date))].sort().reverse();
    const today = new Date().toISOString().split('T')[0];
    let count = dates[0] === today ? 1 : 0;
    for (let i = 1; i < dates.length; i++) {
      const diff = (new Date(dates[i-1]) - new Date(dates[i])) / (1000*60*60*24);
      if (diff === 1) count++;
      else break;
    }
    setStreak(count);
  }, [logs]);
  
  const messages = [
    'Start studying to build your streak! 🚀',
    'Great start! Keep it up! 💪',
    'Amazing! Days strong! 🔥',
    'Incredible streak! On fire! 🎆'
  ];
  
  return (
    <div className="streak-card">
      <h3>🔥 Study Streak</h3>
      <div className="streak-display">
        <span className="streak-number">{streak}</span>
        <span className="streak-label">days</span>
      </div>
      <p>{streak < messages.length ? messages[streak] : messages[3]}</p>
    </div>
  );
};

// Goal Component
const Goal = ({ dailyGoal, setGoal, todayHours }) => {
  const [goalInput, setGoalInput] = useState(dailyGoal || '');
  const progress = dailyGoal ? Math.min((todayHours / dailyGoal) * 100, 100) : 0;
  
  return (
    <div className="goal-card">
      <h3>🎯 Daily Goal</h3>
      <div className="goal-input-group">
        <input type="number" placeholder="Goal (hours)" value={goalInput}
          onChange={e => setGoalInput(e.target.value)} min="0.5" step="0.5" />
        <button className="btn btn-success" onClick={() => setGoal(parseFloat(goalInput))}>Set</button>
      </div>
      {dailyGoal > 0 && (
        <div className="goal-progress">
          <div className="goal-bar">
            <div className="goal-fill" style={{ width: `${progress}%` }}></div>
          </div>
          <span>{todayHours.toFixed(1)}h / {dailyGoal}h ({progress.toFixed(0)}%)</span>
        </div>
      )}
    </div>
  );
};

// ==================== MAIN APP ====================
function App() {
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [theme, setTheme] = useState('dark');
  const [showAuth, setShowAuth] = useState(false);
  const [dailyGoal, setDailyGoal] = useState(0);
  const [achievements, setAchievements] = useState({
    firstEntry: false, streak3: false, streak7: false, hours10: false, hours50: false, hours100: false
  });
  
  // Initialize
  useEffect(() => {
    const savedUser = AuthService.getUser();
    if (savedUser) setUser(savedUser);
    
    const savedLogs = JSON.parse(localStorage.getItem('studyLogs') || '[]');
    setLogs(savedLogs);
    
    const savedGoal = parseFloat(localStorage.getItem('studyGoal') || '0');
    setDailyGoal(savedGoal);
    
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
    document.body.className = savedTheme === 'dark' ? 'dark' : 'light';
    
    const savedAchievements = JSON.parse(localStorage.getItem('achievements') || '{}');
    setAchievements(a => ({ ...a, ...savedAchievements }));
  }, []);
  
  // Stats
  const today = new Date().toISOString().split('T')[0];
  const todayHours = logs.filter(l => l.date === today).reduce((s, l) => s + l.hours, 0);
  const subjects = [...new Set(logs.map(l => l.displaySubject))];
  const totalHours = logs.reduce((s, l) => s + l.hours, 0);
  
  // Check achievements
  useEffect(() => {
    const newAchievements = { ...achievements };
    if (!newAchievements.firstEntry && logs.length >= 1) newAchievements.firstEntry = true;
    if (!newAchievements.hours10 && totalHours >= 10) newAchievements.hours10 = true;
    if (!newAchievements.hours50 && totalHours >= 50) newAchievements.hours50 = true;
    if (!newAchievements.hours100 && totalHours >= 100) newAchievements.hours100 = true;
    
    if (Object.keys(newAchievements).some(k => newAchievements[k] !== achievements[k])) {
      setAchievements(newAchievements);
      localStorage.setItem('achievements', JSON.stringify(newAchievements));
    }
  }, [logs, totalHours]);
  
  const handleLogin = async (email, password) => {
    const user = await AuthService.login(email, password);
    setUser(user);
  };
  
  const handleRegister = async (username, email, password, displayName) => {
    const user = await AuthService.register(username, email, password, displayName);
    setUser(user);
  };
  
  const handleLogout = () => {
    AuthService.logout();
    setUser(null);
  };
  
  const handleAddEntry = (data) => {
    const newLog = {
      id: Date.now(),
      ...data,
      displaySubject: data.subject.charAt(0).toUpperCase() + data.subject.slice(1),
      hours: parseFloat(data.hours),
      grade: data.grade ? parseFloat(data.grade) : null,
      timestamp: new Date().toISOString()
    };
    const updated = [...logs, newLog];
    setLogs(updated);
    localStorage.setItem('studyLogs', JSON.stringify(updated));
  };
  
  const handleDeleteLog = (id) => {
    if (confirm('Delete this entry?')) {
      const updated = logs.filter(l => l.id !== id);
      setLogs(updated);
      localStorage.setItem('studyLogs', JSON.stringify(updated));
    }
  };
  
  const handleSetGoal = (goal) => {
    setDailyGoal(goal);
    localStorage.setItem('studyGoal', goal.toString());
  };
  
  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    document.body.className = newTheme;
    localStorage.setItem('theme', newTheme);
  };
  
  return (
    <div className={`app ${theme}`}>
      <Navbar 
        user={user} 
        onLoginClick={() => setShowAuth(true)} 
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={toggleTheme}
        stats={{ streak: Object.values(achievements).filter(Boolean).length > 0 ? 1 : 0, todayHours: todayHours.toFixed(1), badges: Object.values(achievements).filter(Boolean).length }}
      />
      
      <main className="main-content">
        <div className="content-grid">
          <div className="left-column">
            <StudyForm onAddEntry={handleAddEntry} subjects={subjects} />
            <LogList logs={logs} onDelete={handleDeleteLog} />
          </div>
          
          <div className="middle-column">
            <Timer />
            <Charts logs={logs} />
          </div>
          
          <div className="right-column">
            <Goal dailyGoal={dailyGoal} setGoal={handleSetGoal} todayHours={todayHours} />
            <Streak logs={logs} />
            <Badges achievements={achievements} />
            <Summary logs={logs} />
          </div>
        </div>
      </main>
      
      <AuthModal 
        isOpen={showAuth} 
        onClose={() => setShowAuth(false)} 
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    </div>
  );
}

export default App;

