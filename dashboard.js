'use strict';

/* =========================================================
   dashboard.js
   1. Data (mock)   2. State   3. Helpers   4. Renderers
   5. Events        6. Init
   ========================================================= */


/* ---------- 1. Data (replace with your real data / API) ---------- */

const DAY_MS = 24 * 60 * 60 * 1000;

const data = {
  profile: { title: 'My progress', subtitle: 'Touch typing' },

  // Lessons in the whole path, by difficulty
  totals: { Easy: 12, Medium: 6, Hard: 6 },

  // Completed lessons
  lessons: [
    { name: 'Ten fingers', difficulty: 'Easy', stars: 3, seconds: 40, daysAgo: 9 },
    { name: 'Build speed',  difficulty: 'Easy', stars: 2, seconds: 28, daysAgo: 4 },
    { name: 'Practice',     difficulty: 'Easy', stars: 3, seconds: 33, daysAgo: 2 },
    { name: 'Eyes up',      difficulty: 'Easy', stars: 3, seconds: 36, daysAgo: 1 },
    { name: 'Right hand',   difficulty: 'Easy', stars: 1, seconds: 30, daysAgo: 0 },
  ],

  // Stars per lesson in each skill (0 = not done yet)
  skills: [
    { name: 'Home Row',        level: 'Beginner',  stars: [3, 2, 3, 3, 1, 0] },
    { name: 'Top Row',         level: 'Beginner',  stars: [0, 0, 0, 0, 0, 0] },
    { name: 'Common Words',    level: 'Medium',    stars: [0, 0, 0, 0, 0, 0] },
    { name: 'Numbers & Symbols', level: 'Advanced', stars: [0, 0, 0, 0, 0, 0] },
  ],

  due: [
    { name: 'Practice',   stage: 'Home Row', overdueDays: 1 },
    { name: 'Eyes up',    stage: 'Home Row', overdueDays: 0 },
  ],

  badges: [
    { icon: '🥇', label: 'First lesson',   earned: true  },
    { icon: '🔥', label: '7-day streak',   earned: false },
    { icon: '🎯', label: '100% accuracy',  earned: false },
    { icon: '🏁', label: 'Stage complete', earned: false },
    { icon: '📅', label: 'Weekly badge',   earned: true  },
    { icon: '🌙', label: 'Monthly badge',  earned: false },
  ],
};

// Minutes studied per day for the last 365 days (oldest -> newest).
// Mock data: replace with your real study log.
function buildMockMinutes() {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list = Array.from({ length: 365 }, (_, i) => {
    if (i > 300 && random() > 0.35) return Math.round(random() * 50) + 8;
    return random() > 0.9 ? Math.round(random() * 25) + 5 : 0;
  });
  list[list.length - 1] = 12; // today
  return list;
}
const minutes = buildMockMinutes();


/* ---------- 2. State (saved in the browser) ---------- */

const STORAGE_KEY = 'dashboard-state';

const state = {
  goalMinutes: 30,
  tasks: [
    { title: 'Finish the next lesson', done: false },
    { title: 'Review the due cards',   done: false },
    { title: 'Practice for 10 minutes', done: true },
  ],
  activeTab: 'recent', // recent | skills | due
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) {
      state.goalMinutes = saved.goalMinutes ?? state.goalMinutes;
      state.tasks = saved.tasks ?? state.tasks;
    }
  } catch (_) { /* storage unavailable: keep defaults */ }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ goalMinutes: state.goalMinutes, tasks: state.tasks }));
  } catch (_) { /* ignore */ }
}


/* ---------- 3. Helpers ---------- */

const $ = (selector) => document.querySelector(selector);

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function formatMinutes(value) {
  const total = Math.round(value);
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

const starsHtml = (n) =>
  `<span class="stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;

// Date for index i in the `minutes` array (last item = today)
function dateOfIndex(i) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (minutes.length - 1 - i));
  return d;
}

function daysAgoLabel(daysAgo) {
  if (daysAgo === 0) return 'Today';
  return daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`;
}

function currentStreak() {
  let i = minutes.length - 1;
  if (minutes[i] === 0) i--; // today may not have started yet
  let count = 0;
  while (i >= 0 && minutes[i] > 0) { count++; i--; }
  return count;
}

function longestStreak() {
  let best = 0, run = 0;
  minutes.forEach((m) => { run = m > 0 ? run + 1 : 0; best = Math.max(best, run); });
  return best;
}

// Mastery of one lesson by its stars (3 = mastered, 2 = medium, 0-1 = weak)
function masteryCounts(stars) {
  return {
    mastered: stars.filter((s) => s === 3).length,
    medium:   stars.filter((s) => s === 2).length,
    weak:     stars.filter((s) => s <= 1).length,
  };
}


/* ---------- 4. Renderers ---------- */

function renderProfile() {
  $('#profile').innerHTML = `
    <div class="row">
      <div class="avatar">⌨️</div>
      <div><b>${escapeHtml(data.profile.title)}</b><div class="muted">${escapeHtml(data.profile.subtitle)}</div></div>
    </div>
    <button class="btn block" style="margin-top:12px">Continue</button>
    <button class="btn ghost block" style="margin-top:8px">Weekly test</button>`;
}

function renderStats() {
  const totalStars = data.lessons.reduce((sum, l) => sum + l.stars, 0);
  const totalLessons = Object.values(data.totals).reduce((a, b) => a + b, 0);
  const rows = [
    ['🔥 Streak', `${currentStreak()} days`],
    ['★ Stars', totalStars],
    ['Lessons', `${data.lessons.length} / ${totalLessons}`],
  ];
  $('#stats').innerHTML = rows
    .map(([label, value]) => `<div class="stat-row"><span>${label}</span><b>${value}</b></div>`)
    .join('');
}

function renderSkillsSide() {
  const levels = [['Advanced', 'mastered'], ['Medium', 'medium'], ['Beginner', 'weak']];
  $('#skills-side').innerHTML = levels
    .map(([level, dotClass]) => {
      const skills = data.skills.filter((s) => s.level === level);
      if (!skills.length) return '';
      const chips = skills
        .map((s) => `<span class="chip">${escapeHtml(s.name)} <small>${masteryCounts(s.stars).mastered}/${s.stars.length}</small></span>`)
        .join('');
      return `<div class="skill-group">
        <div class="muted"><span class="dot ${dotClass}"></span>${level}</div>
        <div class="skill-chips">${chips}</div>
      </div>`;
    })
    .join('');
}

function renderGoal() {
  const today = minutes[minutes.length - 1];
  const percent = Math.min(100, Math.round((today / state.goalMinutes) * 100));
  const message = percent >= 100
    ? 'Goal reached 🎉'
    : `${formatMinutes(state.goalMinutes - today)} left to reach your goal`;

  $('#goal').innerHTML = `
    <div class="row between">
      <h2>Today's goal</h2>
      <div class="goal-buttons">
        <button class="btn ghost" data-action="goal-down" aria-label="Decrease goal">−</button>
        <button class="btn ghost" data-action="goal-up" aria-label="Increase goal">+</button>
      </div>
    </div>
    <div class="big">${formatMinutes(today)} <span class="muted">/ ${state.goalMinutes} min</span></div>
    <div class="bar goal-bar"><i class="fill" style="width:${percent}%"></i></div>
    <div class="muted">${message}</div>`;
}

function renderTasks() {
  const doneCount = state.tasks.filter((t) => t.done).length;
  const items = state.tasks
    .map((task, i) => `
      <div class="task ${task.done ? 'done' : ''}">
        <input type="checkbox" data-action="toggle-task" data-index="${i}" ${task.done ? 'checked' : ''} aria-label="Done">
        <span>${escapeHtml(task.title)}</span>
        <button class="remove" data-action="remove-task" data-index="${i}" aria-label="Delete task">✕</button>
      </div>`)
    .join('') || '<p class="muted">No tasks yet. Add one below.</p>';

  $('#tasks').innerHTML = `
    <div class="row between"><h2>Task list</h2><span class="muted">${doneCount} / ${state.tasks.length} done</span></div>
    <div>${items}</div>
    <form class="task-form" id="task-form">
      <input name="title" placeholder="Add a task…" autocomplete="off" aria-label="New task">
      <button class="btn" type="submit">Add</button>
    </form>`;
}

function renderProgress() {
  const totalLessons = Object.values(data.totals).reduce((a, b) => a + b, 0);
  const done = data.lessons.length;
  const circumference = 2 * Math.PI * 62;
  const colors = { Easy: 'var(--green)', Medium: 'var(--yellow)', Hard: 'var(--red)' };

  const pills = Object.entries(data.totals)
    .map(([level, total]) => {
      const count = data.lessons.filter((l) => l.difficulty === level).length;
      return `<div class="pill" style="border-color:${colors[level]}">
        <b style="color:${colors[level]}">${level}</b><span class="muted">${count} / ${total}</span>
      </div>`;
    })
    .join('');

  $('#progress').innerHTML = `
    <div class="ring">
      <svg viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="62" fill="none" stroke="var(--line)" stroke-width="10"/>
        <circle cx="75" cy="75" r="62" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round"
                stroke-dasharray="${(circumference * done) / totalLessons} ${circumference}"/>
      </svg>
      <div class="ring-label"><div class="big">${done}<span class="muted">/${totalLessons}</span></div><div class="muted">lessons done</div></div>
    </div>
    <div class="pills">${pills}</div>`;
}

function renderBadges() {
  $('#badges').innerHTML = data.badges
    .map((b) => `<div class="badge ${b.earned ? '' : 'locked'}"><span>${b.icon}</span>${escapeHtml(b.label)}</div>`)
    .join('');
}

// Heatmap: one block per month. The 1st of each month starts on the top row.
function renderHeatmap() {
  const activeDays = minutes.filter((m) => m > 0).length;
  $('#heatmap-summary').innerHTML = `
    <b>${data.lessons.length}</b> lessons in the past year
    <div class="muted">Active days: ${activeDays} · Longest streak: ${longestStreak()}</div>`;

  const max = Math.max(...minutes, 1);
  const months = [];
  minutes.forEach((m, i) => {
    const date = dateOfIndex(i);
    const key = date.getFullYear() * 12 + date.getMonth();
    let month = months[months.length - 1];
    if (!month || month.key !== key) {
      month = { key, label: date.toLocaleDateString('en-US', { month: 'short' }), days: [] };
      months.push(month);
    }
    month.days.push({ m, date });
  });

  const level = (m) => (m ? Math.min(4, 1 + Math.floor((m / max) * 3.99)) : 0);

  const el = $('#heatmap');
  el.innerHTML = months
    .map((month) => `
      <div class="month">
        <div class="month-grid">
          ${month.days.map(({ m, date }) =>
            `<i class="cell" data-level="${level(m)}" title="${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${formatMinutes(m)}"></i>`
          ).join('')}
        </div>
        <div class="month-label">${month.label}</div>
      </div>`)
    .join('');

  // Pick a cell size so the whole year fits the card (min 8px, max 18px)
  const columns = months.reduce((sum, mo) => sum + Math.ceil(mo.days.length / 7), 0);
  const room = el.clientWidth - (months.length - 1) * 10 - (columns - months.length) * 3;
  el.style.setProperty('--cell', `${Math.max(8, Math.min(18, Math.floor(room / columns)))}px`);
  el.scrollLeft = el.scrollWidth;
}

// Last 7 days: x = days, y = hours
function renderHours() {
  const days = [];
  for (let j = 6; j >= 0; j--) {
    const i = minutes.length - 1 - j;
    const date = dateOfIndex(i);
    days.push({ m: minutes[i], weekday: date.toLocaleDateString('en-US', { weekday: 'short' }), number: date.getDate() });
  }

  const total = days.reduce((sum, d) => sum + d.m, 0);
  const hours = days.map((d) => d.m / 60);
  const top = Math.max(1, Math.ceil(Math.max(...hours) * 2) / 2);

  const left = 40, right = 396, topPad = 18, height = 110;
  const base = topPad + height;
  const slot = (right - left) / 7;
  const tick = (n) => String(+n.toFixed(1));

  const grid = [0, 0.5, 1].map((f) => `
    <line x1="${left}" x2="${right}" y1="${base - height * f}" y2="${base - height * f}" stroke="var(--line)" stroke-dasharray="${f ? '3 3' : '0'}"/>
    <text x="${left - 6}" y="${base - height * f + 3}" font-size="9" text-anchor="end" fill="var(--muted)">${tick(top * f)}</text>`).join('');

  const bars = days.map((d, i) => {
    const barHeight = (hours[i] / top) * height;
    const width = Math.min(slot * 0.6, 34);
    const x = left + i * slot + (slot - width) / 2;
    return `
      <rect x="${x}" y="${base - barHeight}" width="${width}" height="${Math.max(barHeight, d.m > 0 ? 2 : 0)}" rx="4" fill="var(--accent)"><title>${formatMinutes(d.m)}</title></rect>
      ${d.m > 0 ? `<text x="${x + width / 2}" y="${base - barHeight - 4}" font-size="8" text-anchor="middle" fill="var(--ink)">${formatMinutes(d.m)}</text>` : ''}
      <text x="${x + width / 2}" y="${base + 13}" font-size="9" text-anchor="middle" fill="var(--ink)">${d.weekday}</text>
      <text x="${x + width / 2}" y="${base + 24}" font-size="8" text-anchor="middle" fill="var(--muted)">${d.number}</text>`;
  }).join('');

  $('#hours').innerHTML = `
    <div class="row" style="gap:24px;margin-bottom:6px">
      <div><b>${formatMinutes(total)}</b><div class="muted">Total, last 7 days</div></div>
      <div><b>${formatMinutes(total / 7)}</b><div class="muted">Daily average</div></div>
    </div>
    <svg viewBox="0 0 400 ${base + 30}" style="width:100%;height:auto" role="img" aria-label="Study hours over the last 7 days">
      <text x="${left - 6}" y="9" font-size="9" text-anchor="end" fill="var(--muted)">Hours</text>
      ${grid}${bars}
    </svg>`;
}

function renderActivity() {
  const tabs = [
    ['recent', 'Recent lessons'],
    ['skills', 'Skills'],
    ['due', `Due today (${data.due.length})`],
  ];
  $('#activity-tabs').innerHTML = tabs
    .map(([id, label]) => `<button class="tab ${state.activeTab === id ? 'active' : ''}" data-action="tab" data-tab="${id}">${label}</button>`)
    .join('');

  const views = {
    recent: () => data.lessons.slice().reverse().map((l) => `
      <div class="list-row">
        <span>${escapeHtml(l.name)}</span>
        <span class="muted">${starsHtml(l.stars)} · ${l.seconds} s · ${daysAgoLabel(l.daysAgo)}</span>
      </div>`).join(''),

    skills: () => data.skills.map((skill) => {
      const c = masteryCounts(skill.stars);
      const segments = [['weak', c.weak], ['medium', c.medium], ['mastered', c.mastered]]
        .filter(([, n]) => n > 0)
        .map(([name, n]) => `<i class="${name}" style="flex:${n}"></i>`).join('');
      return `<div class="list-row skill-detail">
        <div class="row between"><b>${escapeHtml(skill.name)} <span class="chip">${skill.level}</span></b><span class="muted">${c.mastered} / ${skill.stars.length} mastered</span></div>
        <div class="bar" style="margin:8px 0">${segments}</div>
        <div class="legend">
          <span><span class="dot weak"></span>Weak ${c.weak}</span>
          <span><span class="dot medium"></span>Medium ${c.medium}</span>
          <span><span class="dot mastered"></span>Mastered ${c.mastered}</span>
        </div>
      </div>`;
    }).join(''),

    due: () => data.due.length
      ? data.due.map((d) => `
        <div class="list-row">
          <span>${escapeHtml(d.name)} <span class="muted">· ${escapeHtml(d.stage)}</span></span>
          <button class="btn ghost">Review</button>
        </div>`).join('')
      : '<p class="muted">Nothing is due today.</p>',
  };

  $('#activity').innerHTML = views[state.activeTab]();
}

function renderAll() {
  renderProfile();
  renderStats();
  renderSkillsSide();
  renderGoal();
  renderTasks();
  renderProgress();
  renderBadges();
  renderHeatmap();
  renderHours();
  renderActivity();
}


/* ---------- 5. Events (one listener per type) ---------- */

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const index = Number(target.dataset.index);

  switch (target.dataset.action) {
    case 'goal-up':
    case 'goal-down': {
      const step = target.dataset.action === 'goal-up' ? 5 : -5;
      state.goalMinutes = Math.max(5, Math.min(240, state.goalMinutes + step));
      saveState();
      renderGoal();
      break;
    }
    case 'remove-task':
      state.tasks.splice(index, 1);
      saveState();
      renderTasks();
      break;
    case 'tab':
      state.activeTab = target.dataset.tab;
      renderActivity();
      break;
  }
});

document.addEventListener('change', (event) => {
  if (event.target.dataset.action !== 'toggle-task') return;
  const task = state.tasks[Number(event.target.dataset.index)];
  task.done = event.target.checked;
  saveState();
  renderTasks();
});

document.addEventListener('submit', (event) => {
  if (event.target.id !== 'task-form') return;
  event.preventDefault();
  const title = event.target.elements.title.value.trim();
  if (!title) return;
  state.tasks.push({ title, done: false });
  saveState();
  renderTasks();
  $('#task-form input').focus();
});

window.addEventListener('resize', renderHeatmap);


/* ---------- 6. Init ---------- */

loadState();
renderAll();