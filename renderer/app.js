// ============================================================
//  番茄钟 - Pomodoro Timer
// ============================================================

// ---- 配置 ----
const CONFIG = {
  focus:     { duration: 25 * 60, label: '专注中...',    accent: '#eb5c54' },
  shortBreak:{ duration: 5 * 60,  label: '休息一下 ☕',  accent: '#71a7a2' },
  longBreak: { duration: 15 * 60, label: '长休息 🏖️',    accent: '#37678a' },
  longBreakInterval: 4,  // 每 4 个番茄钟一次长休息
};

// ---- 状态 ----
const state = {
  mode: 'focus',
  timeLeft: CONFIG.focus.duration,
  totalTime: CONFIG.focus.duration,
  isRunning: false,
  isPaused: false,
  intervalId: null,
  completedPomodoros: 0,
  todayPomodoros: parseInt(localStorage.getItem('pomodoro_today') || '0'),
  totalMinutes: parseInt(localStorage.getItem('pomodoro_total') || '0'),
  phaseLabel: '准备开始',
  sessionCount: 0,  // 当前模式循环中的番茄钟数
};

// ---- DOM 引用 ----
const $ = (id) => document.getElementById(id);

const timerDisplay     = $('timerDisplay');
const phaseLabel       = $('phaseLabel');
const startBtn         = $('startBtn');
const resetBtn         = $('resetBtn');
const pomodoroCountEl  = $('pomodoroCount');
const todayCountEl     = $('todayCount');
const totalMinutesEl   = $('totalMinutes');
const modeTabs         = document.querySelectorAll('.mode-btn');
const progressCircle   = document.querySelector('.progress-circle');
const timerSection     = document.querySelector('.timer-section');

const CIRCUMFERENCE = 2 * Math.PI * 115;  // ~722.56

// ---- 待办事项 ----
const TODO_KEY = 'pomodoro_todos';
let todos = [];

function loadTodos() {
  try {
    todos = JSON.parse(localStorage.getItem(TODO_KEY)) || [];
  } catch { todos = []; }
  renderTodos();
}

function saveTodos() {
  localStorage.setItem(TODO_KEY, JSON.stringify(todos));
  renderTodos();
}

function renderTodos() {
  const list = $('todoList');
  list.innerHTML = todos.map((todo, i) => `
    <div class="todo-item">
      <div class="todo-checkbox ${todo.done ? 'done' : ''}"
           onclick="toggleTodo(${i})"></div>
      <span class="todo-text ${todo.done ? 'done' : ''}"
            ondblclick="editTodo(${i})">${escapeHtml(todo.text)}</span>
      <button class="todo-delete" onclick="deleteTodo(${i})">✕</button>
    </div>
  `).join('');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function addTodo() {
  const text = prompt('添加新任务：');
  if (text && text.trim()) {
    todos.push({ text: text.trim(), done: false });
    saveTodos();
  }
}

function toggleTodo(index) {
  todos[index].done = !todos[index].done;
  saveTodos();
}

function deleteTodo(index) {
  todos.splice(index, 1);
  saveTodos();
}

function editTodo(index) {
  const newText = prompt('编辑任务：', todos[index].text);
  if (newText && newText.trim()) {
    todos[index].text = newText.trim();
    saveTodos();
  }
}

$('addTodoBtn').addEventListener('click', addTodo);

// ---- 工具函数 ----
function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function updateProgress() {
  const progress = state.totalTime > 0
    ? (state.timeLeft / state.totalTime) * CIRCUMFERENCE
    : 0;
  progressCircle.style.strokeDashoffset = progress;
}

function updateDisplay() {
  timerDisplay.textContent = formatTime(state.timeLeft);
  phaseLabel.textContent = state.phaseLabel;
  updateProgress();
}

function updateStats() {
  pomodoroCountEl.textContent = state.completedPomodoros;
  todayCountEl.textContent = state.todayPomodoros;
  totalMinutesEl.textContent = state.totalMinutes;
  localStorage.setItem('pomodoro_today', state.todayPomodoros.toString());
  localStorage.setItem('pomodoro_total', state.totalMinutes.toString());
}

// ---- 通知 ----
function sendNotification(title, body) {
  try {
    window.electronAPI?.showNotification(title, body);
  } catch {
    // 非 Electron 环境忽略
  }
}

// ---- 模式切换 ----
function switchMode(mode) {
  if (state.isRunning) return;

  state.mode = mode;
  state.totalTime = CONFIG[mode].duration;
  state.timeLeft = state.totalTime;

  // 更新标签高亮
  modeTabs.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  // 更新主题色
  document.querySelectorAll('.mode-btn').forEach(btn => btn.style.removeProperty('background'));

  state.phaseLabel = `准备开始 · ${mode === 'focus' ? '专注' : mode === 'shortBreak' ? '短休息' : '长休息'}`;

  // 重置按钮文字
  startBtn.querySelector('.btn-text').textContent = '开始';
  startBtn.querySelector('.btn-icon').textContent = '▶';
  startBtn.classList.remove('running');

  state.isRunning = false;
  state.isPaused = false;
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }

  timerSection.classList.remove('alert');
  updateDisplay();
}

modeTabs.forEach(btn => {
  btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

// ---- 计时器核心 ----
function tick() {
  state.timeLeft--;

  // 更新托盘
  try {
    window.electronAPI?.updateTrayTimer(formatTime(state.timeLeft));
  } catch {}

  updateDisplay();

  if (state.timeLeft <= 0) {
    clearInterval(state.intervalId);
    state.intervalId = null;
    state.isRunning = false;
    state.isPaused = false;

    startBtn.querySelector('.btn-text').textContent = '开始';
    startBtn.querySelector('.btn-icon').textContent = '▶';
    startBtn.classList.remove('running');

    timerSection.classList.add('alert');
    handleSessionComplete();
  }
}

function handleSessionComplete() {
  if (state.mode === 'focus') {
    // 完成一个番茄钟
    state.completedPomodoros++;
    state.todayPomodoros++;
    state.totalMinutes += 25;
    state.sessionCount++;

    updateStats();
    sendNotification('🍅 专注完成！', `太棒了！已完成 ${state.completedPomodoros} 个番茄钟。`);

    // 自动切换模式
    const nextMode = (state.sessionCount % CONFIG.longBreakInterval === 0)
      ? 'longBreak' : 'shortBreak';
    state.totalTime = CONFIG[nextMode].duration;
    state.timeLeft = state.totalTime;
    state.mode = nextMode;

    // 更新标签
    modeTabs.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === nextMode);
    });

    state.phaseLabel = CONFIG[nextMode].label;
    updateDisplay();
    updateProgress();

  } else {
    // 休息结束，自动切回专注
    sendNotification('⏰ 休息结束！', '该开始新的番茄钟了！');
    state.totalTime = CONFIG.focus.duration;
    state.timeLeft = state.totalTime;
    state.mode = 'focus';

    modeTabs.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === 'focus');
    });

    state.phaseLabel = '准备开始 · 专注';
    updateDisplay();
    updateProgress();
  }

  startBtn.querySelector('.btn-text').textContent = '开始';
  startBtn.querySelector('.btn-icon').textContent = '▶';
  startBtn.classList.remove('running');
}

function toggleTimer() {
  if (!state.isRunning) {
    // 开始 / 继续
    if (state.timeLeft <= 0) return;

    state.isRunning = true;
    state.isPaused = false;

    state.phaseLabel = CONFIG[state.mode].label;
    phaseLabel.textContent = state.phaseLabel;

    startBtn.querySelector('.btn-text').textContent = '暂停';
    startBtn.querySelector('.btn-icon').textContent = '⏸';
    startBtn.classList.add('running');
    timerSection.classList.remove('alert');

    state.intervalId = setInterval(tick, 1000);
  } else {
    // 暂停
    clearInterval(state.intervalId);
    state.intervalId = null;
    state.isRunning = false;
    state.isPaused = true;

    startBtn.querySelector('.btn-text').textContent = '继续';
    startBtn.querySelector('.btn-icon').textContent = '▶';
    startBtn.classList.remove('running');
  }
}

function resetTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.isRunning = false;
  state.isPaused = false;

  state.timeLeft = state.totalTime;
  state.phaseLabel = CONFIG[state.mode].label.startsWith('准备')
    ? state.phaseLabel
    : `准备开始 · ${state.mode === 'focus' ? '专注' : state.mode === 'shortBreak' ? '短休息' : '长休息'}`;

  startBtn.querySelector('.btn-text').textContent = '开始';
  startBtn.querySelector('.btn-icon').textContent = '▶';
  startBtn.classList.remove('running');
  timerSection.classList.remove('alert');

  updateDisplay();
  updateProgress();
}

// ---- 事件绑定 ----
startBtn.addEventListener('click', toggleTimer);
resetBtn.addEventListener('click', resetTimer);

// 键盘快捷键
document.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Space') {
    e.preventDefault();
    toggleTimer();
  }
  if (e.key === 'r' || e.key === 'R') {
    resetTimer();
  }
});

// 标题栏
$('minimizeBtn').addEventListener('click', () => {
  try { window.electronAPI?.minimizeWindow(); } catch {}
});
$('closeBtn').addEventListener('click', () => {
  try { window.electronAPI?.closeWindow(); } catch {}
});

// 托盘切换监听
try {
  window.electronAPI?.onTrayToggle(() => toggleTimer());
} catch {}

// ---- 初始化 ----
function init() {
  loadTodos();
  state.completedPomodoros = parseInt(localStorage.getItem('pomodoro_completed') || '0');
  state.sessionCount = state.completedPomodoros;
  updateStats();
  switchMode('focus');
}

init();
