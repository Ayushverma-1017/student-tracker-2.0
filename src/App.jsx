import React, { useEffect, useRef, useState } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend } from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import './App.css';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const GUEST_LOGS_KEY = 'studyLogs:guest';
const LEGACY_LOGS_KEY = 'studyLogs';
const palette = ['#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981', '#06b6d4', '#3b82f6'];

function readJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function getGuestLogs() {
  const saved = readJson(localStorage.getItem(GUEST_LOGS_KEY), null);
  if (Array.isArray(saved)) return saved;

  // Preserve entries from the earlier local-only version as guest data.
  const legacy = readJson(localStorage.getItem(LEGACY_LOGS_KEY), []);
  const logs = Array.isArray(legacy) ? legacy : [];
  localStorage.setItem(GUEST_LOGS_KEY, JSON.stringify(logs));
  localStorage.removeItem(LEGACY_LOGS_KEY);
  return logs;
}

function saveGuestLogs(logs) {
  localStorage.setItem(GUEST_LOGS_KEY, JSON.stringify(logs));
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function getStreak(logs) {
  const days = [...new Set(logs.map(log => log.date).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort().reverse();
  if (!days.length) return 0;

  const dayNumber = value => {
    const parts = value.split('-').map(Number);
    return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  };
  const today = dayNumber(localDateString());
  let previous = dayNumber(days[0]);
  if (today - previous > 1 || previous > today) return 0;

  let streak = 1;
  for (const date of days.slice(1)) {
    const current = dayNumber(date);
    if (previous - current !== 1) break;
    streak += 1;
    previous = current;
  }
  return streak;
}

function getLongestStreak(logs) {
  const dayNumber = value => {
    const parts = value.split('-').map(Number);
    return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  };
  const days = [...new Set(logs.map(log => log.date).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date)))]
    .map(dayNumber)
    .sort((a, b) => a - b);
  let longest = 0;
  let current = 0;
  let previous = null;
  for (const day of days) {
    current = previous !== null && day - previous === 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = day;
  }
  return longest;
}

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Request failed. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

async function fetchJson(url, options) {
  try {
    return await readResponse(await fetch(url, { credentials: 'same-origin', ...options }));
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Unable to reach the server. Check your connection and try again.');
    }
    throw error;
  }
}

async function apiRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  const token = localStorage.getItem('authToken');
  if (token) headers.Authorization = 'Bearer ' + token;
  return fetchJson(url, { ...options, headers });
}

const AuthService = {
  getToken: () => localStorage.getItem('authToken'),
  getUser: () => {
    const user = readJson(localStorage.getItem('currentUser'), null);
    return user && typeof user === 'object' ? user : null;
  },
  saveSession: data => {
    localStorage.removeItem('authToken');
    localStorage.setItem('currentUser', JSON.stringify(data));
    return data;
  },
  login: async (email, password) => {
    const data = await fetchJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return AuthService.saveSession(data.user);
  },
  register: async (username, email, password, displayName) => {
    const data = await fetchJson('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, displayName })
    });
    return AuthService.saveSession(data.user);
  },
  getProfile: () => apiRequest('/api/user/profile'),
  updateProfile: updates => apiRequest('/api/user/profile', {
    method: 'PUT',
    body: JSON.stringify(updates)
  }),
  getLogs: () => apiRequest('/api/logs'),
  addLog: data => apiRequest('/api/logs', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  deleteLog: id => apiRequest('/api/logs/' + encodeURIComponent(id), { method: 'DELETE' }),
  logout: async () => {
    try {
      await fetchJson('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear the local session even if the API is offline.
    } finally {
      localStorage.removeItem('authToken');
      localStorage.removeItem('currentUser');
    }
  }
};

function themeKey(user) {
  return 'studyTheme:' + (user?.id || 'guest');
}

function savedTheme(user) {
  return localStorage.getItem(themeKey(user)) === 'light' ? 'light' : 'dark';
}

const Navbar = ({ user, onLoginClick, onLogout, theme, onThemeToggle, stats }) => (
  <nav className="navbar">
    <div className="navbar-brand">
      <span className="brand-icon">🎓</span>
      <div className="brand-text">
        <h1>StudyTracker Pro</h1>
        <span>Master Your Learning Journey</span>
      </div>
    </div>
    <div className="navbar-stats" aria-label="Study summary">
      <div className="stat-mini"><span>🔥</span><span>{stats.streak}</span><small>Streak</small></div>
      <div className="stat-mini"><span>⏰</span><span>{stats.todayHours}h</span><small>Today</small></div>
      <div className="stat-mini"><span>🏆</span><span>{stats.badges}</span><small>Badges</small></div>
    </div>
    <div className="navbar-actions">
      {user ? (
        <>
          <div className="user-info"><span aria-hidden="true">👤</span><span>{user.displayName || user.username}</span></div>
          <button className="btn btn-logout" onClick={onLogout}>🚪 Logout</button>
        </>
      ) : (
        <button className="btn btn-login" onClick={onLoginClick}>🔐 Login</button>
      )}
      <button className="btn btn-theme" onClick={onThemeToggle} aria-label="Toggle color theme">
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
    </div>
  </nav>
);

const AuthModal = ({ isOpen, onClose, onLogin, onRegister }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({ username: '', email: '', password: '', displayName: '' });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        const controls = [...(dialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled)') || [])];
        if (!controls.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    dialogRef.current?.querySelector('input')?.focus();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      if (isRegister) {
        await onRegister(formData.username, formData.email, formData.password, formData.displayName);
      } else {
        await onLogin(formData.email, formData.password);
      }
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div ref={dialogRef} className="modal-content" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close sign in dialog">×</button>
        <h2 id="auth-title">{isRegister ? 'Create Account' : 'Welcome Back!'}</h2>
        {error && <div className="error-message" role="alert">{error}</div>}
        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <input type="text" aria-label="Username" placeholder="Username" autoComplete="username"
                value={formData.username} onChange={event => setFormData({ ...formData, username: event.target.value })}
                minLength={3} maxLength={32} required />
              <input type="text" aria-label="Display name (optional)" placeholder="Display Name (Optional)" maxLength={60}
                value={formData.displayName} onChange={event => setFormData({ ...formData, displayName: event.target.value })} />
            </>
          )}
          <input type="email" aria-label="Email" placeholder="Email" autoComplete="email"
            value={formData.email} onChange={event => setFormData({ ...formData, email: event.target.value })} required />
          <input type="password" aria-label="Password" placeholder="Password"
            autoComplete={isRegister ? 'new-password' : 'current-password'} value={formData.password}
            onChange={event => setFormData({ ...formData, password: event.target.value })}
            minLength={8} maxLength={72} required />
          <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : isRegister ? '📝 Register' : '🔓 Login'}
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'Don’t have an account?'}{' '}
          <button type="button" disabled={isSubmitting} onClick={() => { setIsRegister(!isRegister); setError(''); }}>
            {isRegister ? 'Login' : 'Register'}
          </button>
        </p>
      </div>
    </div>
  );
};

const Timer = () => {
  const [time, setTime] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState('focus');

  useEffect(() => {
    if (!isRunning) return undefined;
    const interval = setInterval(() => {
      setTime(current => {
        if (current <= 1) {
          setIsRunning(false);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const formatTime = seconds => String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  const reset = minutes => {
    setTime(minutes * 60);
    setIsRunning(false);
    setMode(minutes === 25 ? 'focus' : minutes === 5 ? 'break' : 'longBreak');
  };

  return (
    <div className={'timer-card timer-' + mode}>
      <h3>🍅 Focus Timer</h3>
      <div className="timer-display" role="timer" aria-live="off">{formatTime(time)}</div>
      <div className="timer-label">{mode === 'focus' ? 'Focus Time' : mode === 'break' ? 'Short Break' : 'Long Break'}</div>
      <div className="timer-controls">
        <button className="btn btn-success" onClick={() => setIsRunning(!isRunning)} disabled={time === 0}>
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

const Badges = ({ achievements }) => {
  const badges = [
    { id: 'firstEntry', icon: '🎯', name: 'First Step', desc: 'Complete your first study session' },
    { id: 'streak3', icon: '🔥', name: '3-Day Streak', desc: 'Study for 3 consecutive days' },
    { id: 'streak7', icon: '⚡', name: 'Week Warrior', desc: 'Study for 7 consecutive days' },
    { id: 'hours10', icon: '📚', name: 'Study Starter', desc: 'Complete 10 total hours' },
    { id: 'hours50', icon: '🎓', name: 'Knowledge Seeker', desc: 'Complete 50 total hours' },
    { id: 'hours100', icon: '🏆', name: 'Study Master', desc: 'Complete 100 total hours' }
  ];
  const earned = badges.filter(badge => achievements[badge.id]).length;

  return (
    <div className="badges-card">
      <h3>🏆 Achievement Badges</h3>
      <div className="badges-progress">
        <div className="progress-bar"><div className="progress-fill" style={{ width: (earned / badges.length * 100) + '%' }} /></div>
        <span>{earned}/{badges.length} badges earned</span>
      </div>
      <div className="badges-grid">
        {badges.map(badge => (
          <div key={badge.id} className={'badge ' + (achievements[badge.id] ? 'earned' : 'locked')}>
            <span className="badge-icon">{badge.icon}</span>
            <span className="badge-name">{badge.name}</span>
            <span className="badge-desc">{badge.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const StudyForm = ({ onAddEntry, subjects, disabled = false }) => {
  const [formData, setFormData] = useState({ date: localDateString(), subject: '', hours: '', grade: '', notes: '' });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    if (disabled) return;
    setError('');
    setIsSubmitting(true);
    try {
      await onAddEntry({ ...formData, subject: formData.subject.trim(), notes: formData.notes.trim() });
      setFormData(current => ({ ...current, subject: '', hours: '', grade: '', notes: '' }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="study-form" onSubmit={handleSubmit}>
      <h3>📚 Add Study Entry</h3>
      {error && <div className="error-message" role="alert">{error}</div>}
      <div className="form-grid">
        <input type="date" aria-label="Study date" value={formData.date} onChange={event => setFormData({ ...formData, date: event.target.value })} required />
        <input type="text" aria-label="Subject or topic" placeholder="Subject/Topic" value={formData.subject}
          onChange={event => setFormData({ ...formData, subject: event.target.value })} required maxLength={100} list="subjects" />
        <datalist id="subjects">{subjects.map(subject => <option key={subject} value={subject} />)}</datalist>
        <input type="number" aria-label="Hours studied" placeholder="Hours" step="0.25" min="0.25" max="24"
          value={formData.hours} onChange={event => setFormData({ ...formData, hours: event.target.value })} required />
        <input type="number" aria-label="Grade, optional" placeholder="Grade (Optional)" step="0.1" min="0" max="100"
          value={formData.grade} onChange={event => setFormData({ ...formData, grade: event.target.value })} />
      </div>
      <textarea aria-label="Notes, optional" placeholder="Notes/Thoughts..." maxLength={2000}
        value={formData.notes} onChange={event => setFormData({ ...formData, notes: event.target.value })} />
      <button type="submit" className="btn btn-primary" disabled={isSubmitting || disabled}>
        {isSubmitting ? 'Saving…' : '➕ Add Entry'}
      </button>
    </form>
  );
};

const LogList = ({ logs, onDelete, disabled = false }) => {
  if (logs.length === 0) return <div className="logs-empty">No logs yet. Start studying! 📚</div>;
  const orderedLogs = [...logs].sort((a, b) => {
    const dateOrder = String(a.date).localeCompare(String(b.date));
    return dateOrder || String(a.timestamp || '').localeCompare(String(b.timestamp || ''));
  }).reverse();

  return (
    <div className="logs-card">
      <h3>📘 My Logs</h3>
      <div className="logs-list">
        {orderedLogs.map(log => (
          <div key={log.id} className="log-entry">
            <div className="log-header">
              <span className="log-date">📅 {log.date}</span>
              <span className="log-subject">📖 {log.displaySubject || log.subject}</span>
            </div>
            <div className="log-details">
              <span>⏰ {log.hours}h</span>
              {log.grade !== null && log.grade !== undefined && <span>🎯 {log.grade}%</span>}
              {log.notes && <span title={log.notes}>📝 {log.notes}</span>}
            </div>
            <button className="btn-delete" aria-label={'Delete ' + (log.displaySubject || log.subject) + ' entry'} onClick={() => onDelete(log.id)} disabled={disabled}>❌</button>
          </div>
        ))}
      </div>
    </div>
  );
};

const Charts = ({ logs }) => {
  const hoursByDate = {};
  const hoursBySubject = {};
  logs.forEach(log => {
    hoursByDate[log.date] = (hoursByDate[log.date] || 0) + Number(log.hours || 0);
    const subject = log.displaySubject || log.subject || 'Other';
    hoursBySubject[subject] = (hoursBySubject[subject] || 0) + Number(log.hours || 0);
  });

  const dates = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (13 - index));
    return date;
  });
  const dateKeys = dates.map(localDateString);
  const dateLabels = dates.map(date => String(date.getDate()).padStart(2, '0') + '/' + String(date.getMonth() + 1).padStart(2, '0'));
  const subjectNames = Object.keys(hoursBySubject).sort();
  const colors = subjectNames.map((_, index) => palette[index % palette.length]);
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#a1a1aa' } },
      tooltip: { callbacks: { title: items => items[0]?.label === undefined ? '' : items[0].label } }
    },
    scales: {
      y: { beginAtZero: true, ticks: { color: '#a1a1aa' }, grid: { color: 'rgba(255,255,255,0.1)' } },
      x: { ticks: { color: '#a1a1aa' }, grid: { color: 'rgba(255,255,255,0.1)' } }
    }
  };

  return (
    <div className="charts-container">
      <div className="chart-card">
        <h3>📈 Study Hours · Last 14 Days</h3>
        <div className="chart-wrapper">
          <Bar data={{ labels: dateLabels, datasets: [{ label: 'Hours Studied', data: dateKeys.map(date => hoursByDate[date] || 0), backgroundColor: '#6366f1' }] }} options={options} />
        </div>
      </div>
      <div className="chart-card">
        <h3>📚 Hours by Subject</h3>
        <div className="chart-wrapper">
          <Pie data={{ labels: subjectNames, datasets: [{ data: subjectNames.map(subject => hoursBySubject[subject]), backgroundColor: colors }] }}
            options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#a1a1aa' } } } }} />
        </div>
      </div>
    </div>
  );
};

const Summary = ({ logs }) => {
  const total = logs.reduce((sum, log) => sum + Number(log.hours || 0), 0);
  const studyDays = new Set(logs.map(log => log.date)).size;
  const average = studyDays ? (total / studyDays).toFixed(1) : '0.0';
  const subjectStats = {};
  logs.forEach(log => {
    const subject = log.displaySubject || log.subject || 'Other';
    subjectStats[subject] = (subjectStats[subject] || 0) + Number(log.hours || 0);
  });
  const subjects = Object.entries(subjectStats);
  const most = subjects.length ? subjects.reduce((a, b) => a[1] > b[1] ? a : b)[0] : '-';
  const least = subjects.length ? subjects.reduce((a, b) => a[1] < b[1] ? a : b)[0] : '-';

  return (
    <div className="summary-card">
      <h3>📊 Summary</h3>
      <div className="summary-stats">
        <div className="stat-box"><span className="stat-value">{total.toFixed(1)}</span><span className="stat-label">Total Hours</span></div>
        <div className="stat-box"><span className="stat-value">{average}</span><span className="stat-label">Avg Hours / Study Day</span></div>
        <div className="stat-box"><span className="stat-value">{most}</span><span className="stat-label">Most Studied</span></div>
        <div className="stat-box"><span className="stat-value">{least}</span><span className="stat-label">Least Studied</span></div>
        <div className="stat-box"><span className="stat-value">{logs.length}</span><span className="stat-label">Total Entries</span></div>
      </div>
    </div>
  );
};

const Streak = ({ streak }) => {
  const message = streak === 0
    ? 'Study today to start a new streak! 🚀'
    : streak < 3
      ? 'Great start! Keep it up! 💪'
      : streak < 7
        ? 'Amazing consistency! 🔥'
        : 'Incredible streak! On fire! 🎆';
  return (
    <div className="streak-card">
      <h3>🔥 Study Streak</h3>
      <div className="streak-display"><span className="streak-number">{streak}</span><span className="streak-label">days</span></div>
      <p>{message}</p>
    </div>
  );
};

const Goal = ({ dailyGoal, setGoal, todayHours }) => {
  const [goalInput, setGoalInput] = useState(dailyGoal || '');
  const [error, setError] = useState('');
  useEffect(() => setGoalInput(dailyGoal || ''), [dailyGoal]);
  const progress = dailyGoal ? Math.min(todayHours / dailyGoal * 100, 100) : 0;

  const handleSubmit = event => {
    event.preventDefault();
    const value = Number(goalInput);
    if (!Number.isFinite(value) || value < 0.5 || value > 24) {
      setError('Choose a goal between 0.5 and 24 hours.');
      return;
    }
    setError('');
    setGoal(value);
  };

  return (
    <div className="goal-card">
      <h3>🎯 Daily Goal</h3>
      <form className="goal-input-group" onSubmit={handleSubmit}>
        <input type="number" aria-label="Daily goal in hours" placeholder="Goal (hours)" value={goalInput}
          onChange={event => setGoalInput(event.target.value)} min="0.5" max="24" step="0.5" required />
        <button className="btn btn-success" type="submit">Set</button>
      </form>
      {error && <div className="error-message" role="alert">{error}</div>}
      {dailyGoal > 0 && (
        <div className="goal-progress">
          <div className="goal-bar"><div className="goal-fill" style={{ width: progress + '%' }} /></div>
          <span>{todayHours.toFixed(1)}h / {dailyGoal}h ({progress.toFixed(0)}%)</span>
        </div>
      )}
    </div>
  );
};

function App() {
  const [user, setUser] = useState(() => AuthService.getUser());
  const [logs, setLogs] = useState(() => AuthService.getUser() ? [] : getGuestLogs());
  const [theme, setTheme] = useState(() => savedTheme(AuthService.getUser()));
  const [showAuth, setShowAuth] = useState(false);
  const [dailyGoal, setDailyGoal] = useState(() => {
    const goal = Number(localStorage.getItem('dailyGoal:guest') || 0);
    return Number.isFinite(goal) && goal >= 0 && goal <= 24 ? goal : 0;
  });
  const [isLoadingData, setIsLoadingData] = useState(() => Boolean(AuthService.getUser()));
  const [appError, setAppError] = useState('');

  useEffect(() => {
    document.body.className = theme;
    localStorage.setItem(themeKey(user), theme);
  }, [theme, user?.id]);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      localStorage.removeItem('authToken');
      if (user) setUser(null);
      setLogs(getGuestLogs());
      const guestGoal = Number(localStorage.getItem('dailyGoal:guest') || 0);
      setDailyGoal(Number.isFinite(guestGoal) && guestGoal >= 0 && guestGoal <= 24 ? guestGoal : 0);
      setTheme(savedTheme(null));
      setIsLoadingData(false);
      return () => { active = false; };
    }

    setIsLoadingData(true);
    Promise.all([AuthService.getProfile(), AuthService.getLogs()])
      .then(([profile, accountLogs]) => {
        if (!active) return;
        const signedInUser = profile.user || profile;
        localStorage.removeItem('authToken');
        setUser(signedInUser);
        localStorage.setItem('currentUser', JSON.stringify(signedInUser));
        setLogs(Array.isArray(accountLogs) ? accountLogs : []);
        setDailyGoal(Number(signedInUser.dailyGoal) || 0);
        setTheme(signedInUser.theme === 'light' ? 'light' : 'dark');
      })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) {
          AuthService.logout();
          setUser(null);
          setLogs(getGuestLogs());
          const guestGoal = Number(localStorage.getItem('dailyGoal:guest') || 0);
          setDailyGoal(Number.isFinite(guestGoal) && guestGoal >= 0 && guestGoal <= 24 ? guestGoal : 0);
          setTheme(savedTheme(null));
          setAppError('Your session expired. Please sign in again.');
        } else {
          setAppError(error.message || 'Could not load your account data. Refresh to try again.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingData(false);
      });

    return () => { active = false; };
  }, [user?.id]);

  const today = localDateString();
  const todayHours = logs.filter(log => log.date === today).reduce((sum, log) => sum + Number(log.hours || 0), 0);
  const subjects = [...new Set(logs.map(log => log.displaySubject || log.subject).filter(Boolean))];
  const totalHours = logs.reduce((sum, log) => sum + Number(log.hours || 0), 0);
  const streak = getStreak(logs);
  const longestStreak = getLongestStreak(logs);
  const achievements = {
    firstEntry: logs.length >= 1,
    streak3: longestStreak >= 3,
    streak7: longestStreak >= 7,
    hours10: totalHours >= 10,
    hours50: totalHours >= 50,
    hours100: totalHours >= 100
  };
  const badgeCount = Object.values(achievements).filter(Boolean).length;

  const handleLogin = async (email, password) => {
    const signedInUser = await AuthService.login(email, password);
    setAppError('');
    setUser(signedInUser);
  };

  const handleRegister = async (username, email, password, displayName) => {
    const signedInUser = await AuthService.register(username, email, password, displayName);
    setAppError('');
    setUser(signedInUser);
  };

  const handleLogout = async () => {
    await AuthService.logout();
    setAppError('');
    setUser(null);
  };

  const handleAddEntry = async data => {
    if (user) {
      const created = await AuthService.addLog(data);
      setLogs(current => [...current, created]);
      return;
    }
    const created = {
      id: globalThis.crypto?.randomUUID?.() || String(Date.now()),
      ...data,
      displaySubject: data.subject.charAt(0).toUpperCase() + data.subject.slice(1),
      hours: Number(data.hours),
      grade: data.grade ? Number(data.grade) : null,
      timestamp: new Date().toISOString()
    };
    setLogs(current => {
      const updated = [...current, created];
      saveGuestLogs(updated);
      return updated;
    });
  };

  const handleDeleteLog = async id => {
    if (!window.confirm('Delete this entry?')) return;
    try {
      if (user) {
        await AuthService.deleteLog(id);
        setLogs(current => current.filter(log => log.id !== id));
      } else {
        setLogs(current => {
          const updated = current.filter(log => log.id !== id);
          saveGuestLogs(updated);
          return updated;
        });
      }
    } catch (error) {
      setAppError(error.message);
    }
  };

  const handleSetGoal = async goal => {
    const previous = dailyGoal;
    setDailyGoal(goal);
    if (!user) {
      localStorage.setItem('dailyGoal:guest', String(goal));
      return;
    }
    try {
      const response = await AuthService.updateProfile({ dailyGoal: goal });
      if (response.user) setUser(response.user);
    } catch (error) {
      setDailyGoal(previous);
      setAppError(error.message);
    }
  };

  const toggleTheme = async () => {
    const previous = theme;
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (!user) return;
    try {
      const response = await AuthService.updateProfile({ theme: next });
      if (response.user) setUser(response.user);
    } catch (error) {
      setTheme(previous);
      setAppError(error.message);
    }
  };

  return (
    <div className={'app ' + theme}>
      <Navbar user={user} onLoginClick={() => setShowAuth(true)} onLogout={handleLogout} theme={theme}
        onThemeToggle={toggleTheme} stats={{ streak, todayHours: todayHours.toFixed(1), badges: badgeCount }} />
      <main className="main-content">
        {appError && <div className="error-message app-notice" role="alert">{appError}</div>}
        {isLoadingData && <p className="loading-notice" role="status">Loading your study data…</p>}
        <div className="content-grid">
          <div className="left-column">
            <StudyForm onAddEntry={handleAddEntry} subjects={subjects} disabled={isLoadingData} />
            <LogList logs={logs} onDelete={handleDeleteLog} disabled={isLoadingData} />
          </div>
          <div className="middle-column">
            <Timer />
            <Charts logs={logs} />
          </div>
          <div className="right-column">
            <Goal dailyGoal={dailyGoal} setGoal={handleSetGoal} todayHours={todayHours} />
            <Streak streak={streak} />
            <Badges achievements={achievements} />
            <Summary logs={logs} />
          </div>
        </div>
      </main>
      <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} onLogin={handleLogin} onRegister={handleRegister} />
    </div>
  );
}

export default App;
