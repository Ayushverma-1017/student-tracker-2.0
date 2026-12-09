import React, { useEffect, useState } from 'react';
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

const THEME_KEY = 'studyTheme:local';

function savedTheme() {
  const saved = localStorage.getItem(THEME_KEY) || localStorage.getItem('studyTheme:guest') || localStorage.getItem('theme');
  return saved === 'dark' ? 'dark' : 'light';
}

const Navbar = ({ theme, onThemeToggle }) => (
  <header className="navbar">
    <div className="navbar-brand">
      <span className="brand-icon" aria-hidden="true">ST</span>
      <div className="brand-text">
        <h1>StudyTracker</h1>
        <span>Personal study dashboard</span>
      </div>
    </div>
    <div className="navbar-actions">
      <span className="workspace-pill"><span className="status-dot" /> Saved on this device</span>
      <button className="btn btn-theme" onClick={onThemeToggle} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
        <span className="theme-button-label">{theme === 'dark' ? 'Light' : 'Dark'} mode</span>
      </button>
    </div>
  </header>
);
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
      <h3>Focus session</h3>
      <div className="timer-display" role="timer" aria-live="off">{formatTime(time)}</div>
      <div className="timer-label">{mode === 'focus' ? 'Focus Time' : mode === 'break' ? 'Short Break' : 'Long Break'}</div>
      <div className="timer-controls">
        <button className="btn btn-success" onClick={() => setIsRunning(!isRunning)} disabled={time === 0}>
          {isRunning ? 'Pause' : 'Start session'}
        </button>
        <button className="btn btn-warning" onClick={() => reset(25)}>Reset</button>
      </div>
      <div className="timer-presets">
        <button onClick={() => reset(25)}>25 min</button>
        <button onClick={() => reset(5)}>5 min</button>
        <button onClick={() => reset(15)}>15 min</button>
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
      <h3>Milestones</h3>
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
      <h3>Log a study session</h3>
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
        {isSubmitting ? 'Saving…' : 'Save session'}
      </button>
    </form>
  );
};

const LogList = ({ logs, onDelete, disabled = false }) => {
  if (logs.length === 0) {
    return (
      <div className="logs-card">
        <h3>Recent sessions</h3>
        <div className="logs-empty">Your sessions will appear here after you log your first study block.</div>
      </div>
    );
  }
  const orderedLogs = [...logs].sort((a, b) => {
    const dateOrder = String(a.date).localeCompare(String(b.date));
    return dateOrder || String(a.timestamp || '').localeCompare(String(b.timestamp || ''));
  }).reverse();

  return (
    <div className="logs-card">
      <h3>Recent sessions</h3>
      <div className="logs-list">
        {orderedLogs.map(log => (
          <div key={log.id} className="log-entry">
            <div className="log-header">
              <span className="log-date">{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(log.date + 'T12:00:00'))}</span>
              <span className="log-subject">{log.displaySubject || log.subject}</span>
            </div>
            <div className="log-details">
              <span>{log.hours}h</span>
              {log.grade !== null && log.grade !== undefined && <span>Grade {log.grade}%</span>}
              {log.notes && <span title={log.notes}>{log.notes}</span>}
            </div>
            <button className="btn-delete" aria-label={'Delete ' + (log.displaySubject || log.subject) + ' entry'} onClick={() => onDelete(log.id)} disabled={disabled}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
};

const Charts = ({ logs }) => {
  const chartText = getComputedStyle(document.body).getPropertyValue('--text-muted').trim() || '#778197';
  const chartGrid = getComputedStyle(document.body).getPropertyValue('--border-color').trim() || 'rgba(31,46,74,0.1)';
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
      legend: { labels: { color: chartText } },
      tooltip: { callbacks: { title: items => items[0]?.label === undefined ? '' : items[0].label } }
    },
    scales: {
      y: { beginAtZero: true, ticks: { color: chartText }, grid: { color: chartGrid } },
      x: { ticks: { color: chartText }, grid: { color: chartGrid } }
    }
  };

  return (
    <div className="charts-container">
      <div className="chart-card">
        <h3>Study activity <span>Last 14 days</span></h3>
        <div className="chart-wrapper">
          <Bar data={{ labels: dateLabels, datasets: [{ label: 'Hours Studied', data: dateKeys.map(date => hoursByDate[date] || 0), backgroundColor: '#6366f1' }] }} options={options} />
        </div>
      </div>
      <div className="chart-card">
        <h3>Time by subject</h3>
        <div className="chart-wrapper">
          <Pie data={{ labels: subjectNames, datasets: [{ data: subjectNames.map(subject => hoursBySubject[subject]), backgroundColor: colors }] }}
            options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: chartText } } } }} />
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
      <h3>Study summary</h3>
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
      <h3>Current streak</h3>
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
      <h3>Daily target</h3>
      <form className="goal-input-group" onSubmit={handleSubmit}>
        <input type="number" aria-label="Daily goal in hours" placeholder="Goal (hours)" value={goalInput}
          onChange={event => setGoalInput(event.target.value)} min="0.5" max="24" step="0.5" required />
        <button className="btn btn-success" type="submit">Save target</button>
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
  const [logs, setLogs] = useState(() => getGuestLogs());
  const [theme, setTheme] = useState(() => savedTheme());
  const [dailyGoal, setDailyGoal] = useState(() => {
    const goal = Number(localStorage.getItem('dailyGoal:guest') || 0);
    return Number.isFinite(goal) && goal >= 0 && goal <= 24 ? goal : 0;
  });

  useEffect(() => {
    document.body.className = theme;
    localStorage.setItem(THEME_KEY, theme);
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
  }, [theme]);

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

  const handleAddEntry = data => {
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

  const handleDeleteLog = id => {
    if (!window.confirm('Delete this study session?')) return;
    setLogs(current => {
      const updated = current.filter(log => log.id !== id);
      saveGuestLogs(updated);
      return updated;
    });
  };

  const handleSetGoal = goal => {
    setDailyGoal(goal);
    localStorage.setItem('dailyGoal:guest', String(goal));
  };

  const handleExport = () => {
    const backup = {
      app: 'StudyTracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      dailyGoal,
      theme,
      logs
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const download = document.createElement('a');
    download.href = url;
    download.download = 'studytracker-backup-' + localDateString() + '.json';
    download.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const toggleTheme = () => setTheme(current => current === 'dark' ? 'light' : 'dark');

  return (
    <div className={'app ' + theme}>
      <Navbar theme={theme} onThemeToggle={toggleTheme} />
      <main className="main-content">
        <section className="dashboard-heading">
          <div className="dashboard-intro">
            <p className="eyebrow">STUDY DASHBOARD</p>
            <h2>Your learning, in focus.</h2>
            <p>A clear view of your sessions, goals, and progress — saved on this device.</p>
          </div>
          <div className="dashboard-toolbar">
            <span className="date-pill">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</span>
            <button className="btn btn-secondary" onClick={handleExport}>Export backup</button>
          </div>
        </section>

        <section className="dashboard-metrics" aria-label="Study metrics">
          <article className="metric-card metric-blue">
            <span className="metric-label">STUDY TODAY</span>
            <strong className="metric-value">{todayHours.toFixed(1)}<small>h</small></strong>
            <span className="metric-note">{dailyGoal ? todayHours.toFixed(1) + ' of ' + dailyGoal + ' goal hours' : 'Hours logged today'}</span>
          </article>
          <article className="metric-card metric-green">
            <span className="metric-label">CURRENT STREAK</span>
            <strong className="metric-value">{streak}<small>{streak === 1 ? 'day' : 'days'}</small></strong>
            <span className="metric-note">Keep your momentum going</span>
          </article>
          <article className="metric-card metric-violet">
            <span className="metric-label">TOTAL STUDY TIME</span>
            <strong className="metric-value">{totalHours.toFixed(1)}<small>h</small></strong>
            <span className="metric-note">{logs.length} {logs.length === 1 ? 'session' : 'sessions'} recorded</span>
          </article>
          <article className="metric-card metric-amber">
            <span className="metric-label">MILESTONES</span>
            <strong className="metric-value">{badgeCount}<small>/6</small></strong>
            <span className="metric-note">Achievements reached</span>
          </article>
        </section>

        <div className="content-grid">
          <section className="left-column" aria-label="Plan your study">
            <StudyForm onAddEntry={handleAddEntry} subjects={subjects} />
            <Goal dailyGoal={dailyGoal} setGoal={handleSetGoal} todayHours={todayHours} />
          </section>
          <section className="middle-column" aria-label="Study activity">
            <Charts logs={logs} />
            <LogList logs={logs} onDelete={handleDeleteLog} />
          </section>
          <aside className="right-column" aria-label="Study tools and achievements">
            <Timer />
            <Streak streak={streak} />
            <Summary logs={logs} />
            <Badges achievements={achievements} />
          </aside>
        </div>
      </main>
    </div>
  );
}
export default App;
