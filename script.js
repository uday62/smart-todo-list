/* ==========================================================================
   Smart To-Do — Application Logic (script.js)
   Vanilla JavaScript with LocalStorage persistence, smart deadline tracking,
   live search, priority filtering, sorting, and accessible modals.
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- Storage Keys ---------- */
  const STORAGE_KEYS = {
    tasks: 'smart_todo_tasks_v1',
    settings: 'smart_todo_settings_v1',
    initialized: 'smart_todo_initialized_v1',
  };

  /* ---------- Default Preferences ---------- */
  const DEFAULT_SETTINGS = {
    userName: '',
    theme: 'light',
    warningHours: 24,
    defaultPriority: 'medium',
    confirmDelete: true,
  };

  /* ---------- Application State ---------- */
  const state = {
    tasks: [],
    settings: { ...DEFAULT_SETTINGS },
    activeView: 'dashboard', // dashboard | all | pending | completed | settings
    searchQuery: '',
    priorityFilter: 'all', // all | high | medium | low
    dueFilter: 'all', // all | overdue | soon | today
    sortBy: 'dueAsc', // dueAsc | priority | newest | title
    overdueBannerDismissed: false,
    confirmCallback: null,
    lastFocusedElement: null,
  };

  /* ---------- DOM Element References ---------- */
  const dom = {
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    sidebarCloseBtn: document.getElementById('sidebarCloseBtn'),
    menuToggleBtn: document.getElementById('menuToggleBtn'),
    brandLink: document.getElementById('brandLink'),
    navItems: document.querySelectorAll('.nav-item[data-view]'),
    navCountAll: document.getElementById('navCountAll'),
    navCountPending: document.getElementById('navCountPending'),
    navCountCompleted: document.getElementById('navCountCompleted'),

    topbarSectionTitle: document.getElementById('topbarSectionTitle'),
    addTaskBtn: document.getElementById('addTaskBtn'),

    pageIntro: document.getElementById('pageIntro'),
    welcomeHeading: document.getElementById('welcomeHeading'),
    pageSubtitle: document.getElementById('pageSubtitle'),
    todayDateDisplay: document.getElementById('todayDateDisplay'),

    overdueBanner: document.getElementById('overdueBanner'),
    overdueBannerTitle: document.getElementById('overdueBannerTitle'),
    overdueBannerMessage: document.getElementById('overdueBannerMessage'),
    viewOverdueBtn: document.getElementById('viewOverdueBtn'),
    dismissOverdueBtn: document.getElementById('dismissOverdueBtn'),

    dashboardOverview: document.getElementById('dashboardOverview'),
    statTotal: document.getElementById('statTotal'),
    statTotalMeta: document.getElementById('statTotalMeta'),
    statCompleted: document.getElementById('statCompleted'),
    statCompletedMeta: document.getElementById('statCompletedMeta'),
    statPending: document.getElementById('statPending'),
    statPendingMeta: document.getElementById('statPendingMeta'),
    statOverdue: document.getElementById('statOverdue'),
    statOverdueMeta: document.getElementById('statOverdueMeta'),
    statCards: document.querySelectorAll('.stat-card[data-stat-action]'),

    progressSummary: document.getElementById('progressSummary'),
    progressPercent: document.getElementById('progressPercent'),
    progressTrack: document.getElementById('progressTrack'),
    progressFill: document.getElementById('progressFill'),
    progressFootnotes: document.getElementById('progressFootnotes'),

    tasksSection: document.getElementById('tasksSection'),
    taskSectionTitle: document.getElementById('taskSectionTitle'),
    taskSectionCount: document.getElementById('taskSectionCount'),
    clearCompletedBtn: document.getElementById('clearCompletedBtn'),

    searchInput: document.getElementById('searchInput'),
    priorityButtons: document.querySelectorAll('#priorityFilters .segment-btn'),
    dueFilterSelect: document.getElementById('dueFilterSelect'),
    sortSelect: document.getElementById('sortSelect'),

    activeFilterBar: document.getElementById('activeFilterBar'),
    activeFilterText: document.getElementById('activeFilterText'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),

    taskList: document.getElementById('taskList'),
    emptyState: document.getElementById('emptyState'),
    emptyStateTitle: document.getElementById('emptyStateTitle'),
    emptyStateCopy: document.getElementById('emptyStateCopy'),
    emptyActionBtn: document.getElementById('emptyActionBtn'),

    // Settings
    settingsSection: document.getElementById('settingsSection'),
    settingUserName: document.getElementById('settingUserName'),
    saveNameBtn: document.getElementById('saveNameBtn'),
    themeButtons: document.querySelectorAll('[data-theme-choice]'),
    settingWarningHours: document.getElementById('settingWarningHours'),
    settingDefaultPriority: document.getElementById('settingDefaultPriority'),
    settingConfirmDelete: document.getElementById('settingConfirmDelete'),
    exportDataBtn: document.getElementById('exportDataBtn'),
    importDataBtn: document.getElementById('importDataBtn'),
    importFileInput: document.getElementById('importFileInput'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    clearAllTasksBtn: document.getElementById('clearAllTasksBtn'),

    // Task Modal
    taskModal: document.getElementById('taskModal'),
    taskModalTitle: document.getElementById('taskModalTitle'),
    closeTaskModalBtn: document.getElementById('closeTaskModalBtn'),
    taskForm: document.getElementById('taskForm'),
    taskIdInput: document.getElementById('taskIdInput'),
    taskTitleInput: document.getElementById('taskTitleInput'),
    taskDescInput: document.getElementById('taskDescInput'),
    descCharCount: document.getElementById('descCharCount'),
    taskDateInput: document.getElementById('taskDateInput'),
    taskTimeInput: document.getElementById('taskTimeInput'),
    taskPrioritySelect: document.getElementById('taskPrioritySelect'),
    titleError: document.getElementById('titleError'),
    dateError: document.getElementById('dateError'),
    timeError: document.getElementById('timeError'),
    cancelTaskBtn: document.getElementById('cancelTaskBtn'),
    saveTaskBtn: document.getElementById('saveTaskBtn'),

    // Confirmation Modal
    confirmModal: document.getElementById('confirmModal'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmMessage: document.getElementById('confirmMessage'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmAcceptBtn: document.getElementById('confirmAcceptBtn'),

    toastContainer: document.getElementById('toastContainer'),
  };

  /* ---------- Utility Helpers ---------- */

  /** Generate a simple unique task ID. */
  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  /** Format a Date object into YYYY-MM-DD (local time). */
  function toDateInputValue(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** Format a Date object into HH:MM (local 24h time). */
  function toTimeInputValue(date) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  /** Strictly validate a YYYY-MM-DD calendar date string (rejects Feb 31, month 13, etc.). */
  function isValidDateString(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const [year, month, day] = str.split('-').map(Number);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const probe = new Date(year, month - 1, day);
    return (
      probe.getFullYear() === year &&
      probe.getMonth() === month - 1 &&
      probe.getDate() === day
    );
  }

  /** Strictly validate an HH:MM 24-hour time string (rejects 25:99, etc.). */
  function isValidTimeString(str) {
    if (typeof str !== 'string' || !/^\d{2}:\d{2}$/.test(str)) return false;
    const [hour, minute] = str.split(':').map(Number);
    return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
  }

  /** Parse a task's local dueDate + dueTime into a timestamp in milliseconds. */
  function getDueTimestamp(task) {
    if (!isValidDateString(task.dueDate) || !isValidTimeString(task.dueTime)) return NaN;
    const [year, month, day] = task.dueDate.split('-').map(Number);
    const [hour, minute] = task.dueTime.split(':').map(Number);
    return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
  }

  /** Build a human-friendly relative duration (e.g., "2h 15m" or "3 days"). */
  function formatRelativeSpan(diffMs) {
    const absMinutes = Math.max(1, Math.round(Math.abs(diffMs) / 60000));
    if (absMinutes < 60) {
      return `${absMinutes}m`;
    }
    const hours = Math.floor(absMinutes / 60);
    const minutes = absMinutes % 60;
    if (hours < 24) {
      return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    if (days < 7 && remHours > 0) {
      return `${days}d ${remHours}h`;
    }
    return days === 1 ? '1 day' : `${days} days`;
  }

  /** Format due date + time nicely (e.g., "Today · 5:30 PM", "Dec 27 · 9:00 AM"). */
  function formatDueDisplay(task) {
    const ts = getDueTimestamp(task);
    if (Number.isNaN(ts)) return 'No deadline set';

    const due = new Date(ts);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dueDayStart = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
    const dayDiff = Math.round((dueDayStart - todayStart) / 86400000);

    const timeText = due.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });

    if (dayDiff === 0) return `Today, ${timeText}`;
    if (dayDiff === 1) return `Tomorrow, ${timeText}`;
    if (dayDiff === -1) return `Yesterday, ${timeText}`;

    const dateText = due.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      year: due.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
    return `${dateText}, ${timeText}`;
  }

  /** Check whether a task's deadline falls on today's local calendar date. */
  function isDueToday(task) {
    return task.dueDate === toDateInputValue(new Date());
  }

  /**
   * Smart deadline evaluator:
   * Returns { status: 'completed' | 'overdue' | 'soon' | 'scheduled', label: string, diffMs: number }
   */
  function evaluateDeadline(task, nowMs = Date.now()) {
    const dueMs = getDueTimestamp(task);
    if (task.completed) {
      return { status: 'completed', label: 'Completed', diffMs: 0 };
    }
    if (Number.isNaN(dueMs)) {
      return { status: 'scheduled', label: 'Scheduled', diffMs: Infinity };
    }

    const diffMs = dueMs - nowMs;
    const warningWindowMs = Number(state.settings.warningHours || 24) * 3600000;

    if (diffMs < 0) {
      return {
        status: 'overdue',
        label: `Overdue by ${formatRelativeSpan(diffMs)}`,
        diffMs,
      };
    }

    if (diffMs <= warningWindowMs) {
      return {
        status: 'soon',
        label: `Due in ${formatRelativeSpan(diffMs)}`,
        diffMs,
      };
    }

    return {
      status: 'scheduled',
      label: '',
      diffMs,
    };
  }

  /** Return numeric rank for sorting priorities (High first). */
  function priorityRank(priority) {
    if (priority === 'high') return 0;
    if (priority === 'medium') return 1;
    return 2;
  }

  /** Create a small inline SVG element safely using createElementNS. */
  function createSvgIcon(paths, size = 15, strokeWidth = 2) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', String(strokeWidth));
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    paths.forEach((def) => {
      const el = document.createElementNS(ns, def.tag);
      Object.entries(def.attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    });

    return svg;
  }

  /* ---------- Sample Starter Tasks (Seeded Once on First Visit) ---------- */
  function buildSampleTasks() {
    const now = new Date();
    const offsetDate = (hoursFromNow) => {
      const d = new Date(now.getTime() + hoursFromNow * 3600000);
      // Round minutes neatly to nearest 15 minutes
      d.setMinutes(Math.round(d.getMinutes() / 15) * 15, 0, 0);
      return {
        dueDate: toDateInputValue(d),
        dueTime: toTimeInputValue(d),
      };
    };

    const pastDue = offsetDate(-3);
    const soonOne = offsetDate(3);
    const soonTwo = offsetDate(10);
    const laterOne = offsetDate(30);
    const laterTwo = offsetDate(54);
    const doneOne = offsetDate(-20);
    const doneTwo = offsetDate(-6);

    return [
      {
        id: createId(),
        title: 'Submit monthly expense report',
        description: 'Attach software subscription receipts and verify travel reimbursement totals before payroll closes.',
        ...pastDue,
        priority: 'high',
        completed: false,
        createdAt: new Date(now.getTime() - 48 * 3600000).toISOString(),
        completedAt: null,
      },
      {
        id: createId(),
        title: 'Review product launch presentation',
        description: 'Tighten slide flow, check customer metrics, and add speaking notes for the Q1 kickoff.',
        ...soonOne,
        priority: 'high',
        completed: false,
        createdAt: new Date(now.getTime() - 26 * 3600000).toISOString(),
        completedAt: null,
      },
      {
        id: createId(),
        title: 'Send project timeline update to client',
        description: 'Confirm design approval date and share the revised delivery schedule for phase two.',
        ...soonTwo,
        priority: 'medium',
        completed: false,
        createdAt: new Date(now.getTime() - 18 * 3600000).toISOString(),
        completedAt: null,
      },
      {
        id: createId(),
        title: 'Plan weekly study and reading goals',
        description: 'Pick two chapters on frontend accessibility and schedule focused evening blocks.',
        ...laterOne,
        priority: 'low',
        completed: false,
        createdAt: new Date(now.getTime() - 10 * 3600000).toISOString(),
        completedAt: null,
      },
      {
        id: createId(),
        title: 'Book annual dental checkup',
        description: 'Request an early morning appointment slot for next week.',
        ...laterTwo,
        priority: 'low',
        completed: false,
        createdAt: new Date(now.getTime() - 5 * 3600000).toISOString(),
        completedAt: null,
      },
      {
        id: createId(),
        title: 'Organize shared team drive folders',
        description: 'Archive completed campaign assets and standardize file naming conventions.',
        ...doneOne,
        priority: 'medium',
        completed: true,
        createdAt: new Date(now.getTime() - 72 * 3600000).toISOString(),
        completedAt: new Date(now.getTime() - 19 * 3600000).toISOString(),
      },
      {
        id: createId(),
        title: 'Backup personal workspace files',
        description: 'Save exported notes and project documents to external cloud storage.',
        ...doneTwo,
        priority: 'medium',
        completed: true,
        createdAt: new Date(now.getTime() - 36 * 3600000).toISOString(),
        completedAt: new Date(now.getTime() - 4 * 3600000).toISOString(),
      },
    ];
  }

  /* ---------- LocalStorage Persistence ---------- */
  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks));
    } catch (err) {
      showToast('Could not save tasks to browser storage.', 'danger');
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
    } catch (err) {
      showToast('Could not save preferences to browser storage.', 'danger');
    }
  }

  /** Sanitize user preferences loaded from LocalStorage. */
  function normalizeSettings(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ...DEFAULT_SETTINGS };
    }
    const allowedWindows = [6, 12, 24, 48, 72];
    const parsedWindow = Number(raw.warningHours);
    return {
      userName: typeof raw.userName === 'string' ? raw.userName.trim().slice(0, 40) : '',
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      warningHours: allowedWindows.includes(parsedWindow) ? parsedWindow : 24,
      defaultPriority: ['high', 'medium', 'low'].includes(raw.defaultPriority)
        ? raw.defaultPriority
        : 'medium',
      confirmDelete: typeof raw.confirmDelete === 'boolean' ? raw.confirmDelete : true,
    };
  }

  function loadFromStorage() {
    try {
      const savedSettings = localStorage.getItem(STORAGE_KEYS.settings);
      if (savedSettings) {
        state.settings = normalizeSettings(JSON.parse(savedSettings));
      }

      const savedTasks = localStorage.getItem(STORAGE_KEYS.tasks);
      const initialized = localStorage.getItem(STORAGE_KEYS.initialized);

      if (savedTasks !== null) {
        const parsed = JSON.parse(savedTasks);
        state.tasks = Array.isArray(parsed) ? parsed.map(normalizeTask).filter(Boolean) : [];
      } else if (!initialized) {
        // First visit only: seed helpful starter tasks
        state.tasks = buildSampleTasks();
        localStorage.setItem(STORAGE_KEYS.initialized, 'true');
        saveTasks();
      }
    } catch (err) {
      state.tasks = [];
      state.settings = { ...DEFAULT_SETTINGS };
    }
  }

  /** Validate and normalize a task object loaded from storage or JSON import. */
  function normalizeTask(item) {
    if (!item || typeof item !== 'object') return null;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!title) return null;
    const priority = ['high', 'medium', 'low'].includes(item.priority)
      ? item.priority
      : 'medium';
    const fallbackDate = toDateInputValue(new Date());
    return {
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      title: title.slice(0, 100),
      description: typeof item.description === 'string' ? item.description.trim().slice(0, 400) : '',
      dueDate: isValidDateString(item.dueDate) ? item.dueDate : fallbackDate,
      dueTime: isValidTimeString(item.dueTime) ? item.dueTime : '17:00',
      priority,
      completed: Boolean(item.completed),
      createdAt:
        typeof item.createdAt === 'string' && !Number.isNaN(new Date(item.createdAt).getTime())
          ? item.createdAt
          : new Date().toISOString(),
      completedAt:
        typeof item.completedAt === 'string' && !Number.isNaN(new Date(item.completedAt).getTime())
          ? item.completedAt
          : null,
    };
  }

  /* ---------- Theme Management ---------- */
  function applyTheme() {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    dom.themeButtons.forEach((btn) => {
      const isSelected = btn.dataset.themeChoice === (isDark ? 'dark' : 'light');
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  /* ---------- Statistics Computation ---------- */
  function computeStats() {
    const nowMs = Date.now();
    const total = state.tasks.length;
    let completed = 0;
    let pending = 0;
    let overdue = 0;
    let soon = 0;
    let highPending = 0;
    let dueTodayPending = 0;

    state.tasks.forEach((task) => {
      if (task.completed) {
        completed += 1;
        return;
      }
      pending += 1;
      if (task.priority === 'high') highPending += 1;
      if (isDueToday(task)) dueTodayPending += 1;

      const info = evaluateDeadline(task, nowMs);
      if (info.status === 'overdue') overdue += 1;
      if (info.status === 'soon') soon += 1;
    });

    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, overdue, soon, highPending, dueTodayPending, percentage };
  }

  /* ---------- Filtering & Sorting ---------- */
  function getVisibleTasks() {
    const nowMs = Date.now();
    const query = state.searchQuery.trim().toLowerCase();

    let list = state.tasks.filter((task) => {
      // View scope
      if (state.activeView === 'pending' && task.completed) return false;
      if (state.activeView === 'completed' && !task.completed) return false;

      // Priority filter
      if (state.priorityFilter !== 'all' && task.priority !== state.priorityFilter) {
        return false;
      }

      // Title search
      if (query && !task.title.toLowerCase().includes(query)) {
        return false;
      }

      // Smart deadline filter
      if (state.dueFilter !== 'all') {
        const info = evaluateDeadline(task, nowMs);
        if (state.dueFilter === 'overdue' && info.status !== 'overdue') return false;
        if (state.dueFilter === 'soon' && info.status !== 'soon') return false;
        if (state.dueFilter === 'today' && !isDueToday(task)) return false;
      }

      return true;
    });

    // Sort results (NaN-safe comparators)
    const safeDue = (task) => {
      const ts = getDueTimestamp(task);
      return Number.isNaN(ts) ? Infinity : ts;
    };
    const safeCreated = (task) => {
      const ts = new Date(task.createdAt).getTime();
      return Number.isNaN(ts) ? 0 : ts;
    };

    list.sort((a, b) => {
      // In dashboard/all views, keep pending tasks above completed ones
      if (state.activeView !== 'completed' && a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }

      switch (state.sortBy) {
        case 'priority': {
          const pDiff = priorityRank(a.priority) - priorityRank(b.priority);
          if (pDiff !== 0) return pDiff;
          return safeDue(a) - safeDue(b);
        }
        case 'newest':
          return safeCreated(b) - safeCreated(a);
        case 'title':
          return a.title.localeCompare(b.title);
        case 'dueAsc':
        default:
          return safeDue(a) - safeDue(b);
      }
    });

    return list;
  }

  /* ---------- Rendering Functions ---------- */

  function renderWelcomeHeader(stats) {
    const now = new Date();
    const hour = now.getHours();
    let greeting = 'Good evening';
    if (hour < 12) greeting = 'Good morning';
    else if (hour < 18) greeting = 'Good afternoon';

    const name = state.settings.userName.trim();
    dom.welcomeHeading.textContent = name ? `${greeting}, ${name}` : `${greeting}, welcome back`;

    dom.todayDateDisplay.textContent = now.toLocaleDateString([], {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });

    if (stats.total === 0) {
      dom.pageSubtitle.textContent = 'Start by adding a task with a deadline and priority.';
    } else if (stats.pending === 0) {
      dom.pageSubtitle.textContent = 'Every task on your list is complete.';
    } else {
      const parts = [
        `${stats.pending} pending ${stats.pending === 1 ? 'task' : 'tasks'}`,
      ];
      if (stats.overdue > 0) {
        const verb = stats.overdue === 1 ? 'needs' : 'need';
        parts.push(`${stats.overdue} overdue ${verb} attention`);
      } else if (stats.soon > 0) {
        parts.push(`${stats.soon} due within ${state.settings.warningHours} hours`);
      } else if (stats.dueTodayPending > 0) {
        parts.push(`${stats.dueTodayPending} due today`);
      }
      dom.pageSubtitle.textContent = parts.join(' · ');
    }
  }

  function renderOverdueBanner(stats) {
    const showInView = state.activeView !== 'completed' && state.activeView !== 'settings';
    const shouldShow = showInView && stats.overdue > 0 && !state.overdueBannerDismissed;

    dom.overdueBanner.hidden = !shouldShow;
    if (!shouldShow) return;

    const noun = stats.overdue === 1 ? 'task is' : 'tasks are';
    dom.overdueBannerTitle.textContent = `${stats.overdue} ${noun} overdue`;
    dom.overdueBannerMessage.textContent =
      'Complete or reschedule past-due items to keep your schedule on track.';
  }

  function renderStatsAndProgress(stats) {
    // Sidebar counts
    dom.navCountAll.textContent = String(stats.total);
    dom.navCountPending.textContent = String(stats.pending);
    dom.navCountCompleted.textContent = String(stats.completed);

    // Summary KPI cards
    dom.statTotal.textContent = String(stats.total);
    dom.statTotalMeta.textContent =
      stats.dueTodayPending > 0
        ? `${stats.dueTodayPending} due today`
        : 'Across all priorities';

    dom.statCompleted.textContent = String(stats.completed);
    dom.statCompletedMeta.textContent = `${stats.percentage}% completion rate`;

    dom.statPending.textContent = String(stats.pending);
    dom.statPendingMeta.textContent =
      stats.soon > 0
        ? `${stats.soon} approaching deadline`
        : 'No urgent deadlines';

    dom.statOverdue.textContent = String(stats.overdue);
    dom.statOverdueMeta.textContent =
      stats.overdue > 0 ? 'Action needed' : 'All caught up';

    // Completion progress bar (GPU compositor scaleX animation)
    dom.progressSummary.textContent = `${stats.completed} of ${stats.total} ${
      stats.total === 1 ? 'task' : 'tasks'
    } completed`;
    dom.progressPercent.textContent = `${stats.percentage}%`;
    dom.progressTrack.setAttribute('aria-valuenow', String(stats.percentage));
    dom.progressFill.style.transform = `scaleX(${stats.percentage / 100})`;

    // Progress footnote breakdown (clean unboxed text with middots)
    dom.progressFootnotes.textContent = '';
    const notes = [
      `${stats.highPending} high priority remaining`,
      `${stats.soon} due within ${state.settings.warningHours}h`,
      stats.overdue > 0 ? `${stats.overdue} overdue` : 'On schedule',
    ];
    notes.forEach((text, index) => {
      if (index > 0) {
        const sep = document.createElement('span');
        sep.className = 'meta-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '·';
        dom.progressFootnotes.appendChild(sep);
      }
      const item = document.createElement('span');
      item.textContent = text;
      dom.progressFootnotes.appendChild(item);
    });
  }

  function createTaskRowElement(task, nowMs) {
    const deadline = evaluateDeadline(task, nowMs);
    const row = document.createElement('div');
    row.className = 'task-row';
    row.setAttribute('role', 'listitem');
    row.dataset.id = task.id;

    if (task.completed) row.classList.add('is-completed');
    else if (deadline.status === 'overdue') row.classList.add('is-overdue');
    else if (deadline.status === 'soon') row.classList.add('is-soon');

    // Complete / Pending Toggle Button
    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'task-check' + (task.completed ? ' checked' : '');
    checkBtn.setAttribute(
      'aria-label',
      task.completed ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`
    );
    checkBtn.setAttribute('aria-pressed', String(task.completed));
    if (task.completed) {
      checkBtn.appendChild(
        createSvgIcon([{ tag: 'polyline', attrs: { points: '20 6 9 17 4 12' } }], 13, 3)
      );
    }
    checkBtn.addEventListener('click', () => toggleTaskComplete(task.id));

    // Task Body
    const body = document.createElement('div');
    body.className = 'task-body';

    const titleEl = document.createElement('p');
    titleEl.className = 'task-title';
    titleEl.textContent = task.title;
    body.appendChild(titleEl);

    if (task.description) {
      const descEl = document.createElement('p');
      descEl.className = 'task-description';
      descEl.textContent = task.description;
      body.appendChild(descEl);
    }

    // Zero-pill unboxed metadata row
    const metaRow = document.createElement('div');
    metaRow.className = 'task-meta';

    const priorityLabel = document.createElement('span');
    priorityLabel.className = `meta-priority meta-priority-${task.priority}`;
    priorityLabel.textContent = `${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority`;
    metaRow.appendChild(priorityLabel);

    const addSeparator = () => {
      const sep = document.createElement('span');
      sep.className = 'meta-sep';
      sep.setAttribute('aria-hidden', 'true');
      sep.textContent = '·';
      metaRow.appendChild(sep);
    };

    addSeparator();
    const dueEl = document.createElement('span');
    dueEl.textContent = formatDueDisplay(task);
    metaRow.appendChild(dueEl);

    if (deadline.label) {
      addSeparator();
      const statusEl = document.createElement('span');
      if (deadline.status === 'overdue') statusEl.className = 'meta-status-overdue';
      else if (deadline.status === 'soon') statusEl.className = 'meta-status-soon';
      else if (deadline.status === 'completed') statusEl.className = 'meta-status-done';
      statusEl.textContent = deadline.label;
      metaRow.appendChild(statusEl);
    }

    body.appendChild(metaRow);

    // Action Buttons (Edit & Delete)
    const actions = document.createElement('div');
    actions.className = 'task-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-btn';
    editBtn.setAttribute('aria-label', `Edit "${task.title}"`);
    editBtn.title = 'Edit task';
    editBtn.appendChild(
      createSvgIcon(
        [
          { tag: 'path', attrs: { d: 'M12 20h9' } },
          {
            tag: 'path',
            attrs: { d: 'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z' },
          },
        ],
        15,
        1.9
      )
    );
    editBtn.addEventListener('click', () => openTaskModal(task));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'icon-btn danger';
    deleteBtn.setAttribute('aria-label', `Delete "${task.title}"`);
    deleteBtn.title = 'Delete task';
    deleteBtn.appendChild(
      createSvgIcon(
        [
          { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
          {
            tag: 'path',
            attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' },
          },
          { tag: 'path', attrs: { d: 'M10 11v6' } },
          { tag: 'path', attrs: { d: 'M14 11v6' } },
          { tag: 'path', attrs: { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' } },
        ],
        15,
        1.9
      )
    );
    deleteBtn.addEventListener('click', () => requestDeleteTask(task));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    row.appendChild(checkBtn);
    row.appendChild(body);
    row.appendChild(actions);

    return row;
  }

  function renderTaskList(stats) {
    const viewTitles = {
      dashboard: 'Your Tasks',
      all: 'All Tasks',
      pending: 'Pending Tasks',
      completed: 'Completed Tasks',
    };
    dom.taskSectionTitle.textContent = viewTitles[state.activeView] || 'Tasks';

    const tasks = getVisibleTasks();
    dom.taskSectionCount.textContent = `${tasks.length} ${
      tasks.length === 1 ? 'task' : 'tasks'
    } shown`;

    // Show "Clear Completed" button when there are completed tasks in All or Completed view
    dom.clearCompletedBtn.hidden =
      stats.completed === 0 || state.activeView === 'pending';

    // Sync filter control visuals and aria-pressed state
    dom.priorityButtons.forEach((btn) => {
      const isSelected = btn.dataset.priority === state.priorityFilter;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
    dom.dueFilterSelect.value = state.dueFilter;
    dom.sortSelect.value = state.sortBy;

    // Active filter banner
    const activeFilters = [];
    if (state.searchQuery.trim()) activeFilters.push(`Search: "${state.searchQuery.trim()}"`);
    if (state.priorityFilter !== 'all') activeFilters.push(`Priority: ${state.priorityFilter}`);
    if (state.dueFilter !== 'all') {
      const labelMap = { overdue: 'Overdue only', soon: 'Due soon', today: 'Due today' };
      activeFilters.push(`Deadline: ${labelMap[state.dueFilter]}`);
    }

    dom.activeFilterBar.hidden = activeFilters.length === 0;
    if (activeFilters.length > 0) {
      dom.activeFilterText.textContent = activeFilters.join(' · ');
    }

    // Render list safely without innerHTML
    const fragment = document.createDocumentFragment();
    const nowMs = Date.now();
    tasks.forEach((task) => {
      fragment.appendChild(createTaskRowElement(task, nowMs));
    });
    dom.taskList.textContent = '';
    dom.taskList.appendChild(fragment);

    // Empty state messaging
    const isEmpty = tasks.length === 0;
    dom.emptyState.hidden = !isEmpty;
    dom.taskList.hidden = isEmpty;

    if (isEmpty) {
      if (activeFilters.length > 0) {
        dom.emptyStateTitle.textContent = 'No matching tasks';
        dom.emptyStateCopy.textContent =
          'Try adjusting your search keywords, priority filter, or deadline filter.';
        dom.emptyActionBtn.textContent = 'Reset Filters';
        dom.emptyActionBtn.dataset.mode = 'reset';
      } else if (state.activeView === 'completed') {
        dom.emptyStateTitle.textContent = 'No completed tasks yet';
        dom.emptyStateCopy.textContent =
          'Check off a task to track your progress here.';
        dom.emptyActionBtn.textContent = 'View Pending';
        dom.emptyActionBtn.dataset.mode = 'pending';
      } else if (state.activeView === 'pending' && stats.total > 0) {
        dom.emptyStateTitle.textContent = 'All caught up';
        dom.emptyStateCopy.textContent =
          'You have no pending tasks left. Enjoy the clear schedule.';
        dom.emptyActionBtn.textContent = 'Add New Task';
        dom.emptyActionBtn.dataset.mode = 'add';
      } else {
        dom.emptyStateTitle.textContent = 'Your task list is empty';
        dom.emptyStateCopy.textContent =
          'Create your first task with a deadline and priority to stay organized.';
        dom.emptyActionBtn.textContent = 'Add New Task';
        dom.emptyActionBtn.dataset.mode = 'add';
      }
    }
  }

  function renderSettingsValues() {
    dom.settingUserName.value = state.settings.userName;
    dom.settingWarningHours.value = String(state.settings.warningHours);
    dom.settingDefaultPriority.value = state.settings.defaultPriority;
    dom.settingConfirmDelete.setAttribute('aria-checked', String(state.settings.confirmDelete));
    applyTheme();
  }

  /** Master render function keeping all dashboard components synchronized. */
  function renderApp() {
    const stats = computeStats();
    const viewLabels = {
      dashboard: 'Dashboard',
      all: 'All Tasks',
      pending: 'Pending',
      completed: 'Completed',
      settings: 'Settings',
    };

    dom.topbarSectionTitle.textContent = viewLabels[state.activeView] || 'Dashboard';

    // Active sidebar navigation highlight
    dom.navItems.forEach((btn) => {
      const isActive = btn.dataset.view === state.activeView;
      btn.classList.toggle('active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    const isSettings = state.activeView === 'settings';
    dom.pageIntro.hidden = isSettings;
    dom.dashboardOverview.hidden = state.activeView !== 'dashboard';
    dom.tasksSection.hidden = isSettings;
    dom.settingsSection.hidden = !isSettings;

    renderWelcomeHeader(stats);
    renderOverdueBanner(stats);
    renderStatsAndProgress(stats);

    if (isSettings) {
      renderSettingsValues();
    } else {
      renderTaskList(stats);
    }
  }

  /* ---------- Navigation & Mobile Drawer ---------- */
  function switchView(viewName, options = {}) {
    if (!['dashboard', 'all', 'pending', 'completed', 'settings'].includes(viewName)) return;
    state.activeView = viewName;

    if (options.resetFilters) {
      state.searchQuery = '';
      state.priorityFilter = 'all';
      dom.searchInput.value = '';
    }

    if (options.dueFilter) {
      state.dueFilter = options.dueFilter;
    } else if (!options.preserveFilters) {
      state.dueFilter = 'all';
    }

    if (viewName === 'completed' && state.dueFilter !== 'all') {
      state.dueFilter = 'all';
    }

    closeSidebar();
    renderApp();
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function openSidebar() {
    dom.sidebar.classList.add('open');
    dom.sidebarBackdrop.classList.add('visible');
    dom.menuToggleBtn.setAttribute('aria-expanded', 'true');
  }

  function closeSidebar() {
    dom.sidebar.classList.remove('open');
    dom.sidebarBackdrop.classList.remove('visible');
    dom.menuToggleBtn.setAttribute('aria-expanded', 'false');
  }

  /* ---------- CRUD Task Operations ---------- */
  function toggleTaskComplete(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;

    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    saveTasks();
    renderApp();

    showToast(task.completed ? 'Task marked as completed.' : 'Task moved back to pending.');
  }

  function requestDeleteTask(task) {
    if (!state.settings.confirmDelete) {
      deleteTask(task.id);
      return;
    }

    openConfirmModal(
      'Delete Task',
      `Are you sure you want to permanently delete "${task.title}"?`,
      'Delete Task',
      () => deleteTask(task.id)
    );
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveTasks();
    renderApp();
    showToast('Task deleted.');
  }

  function clearCompletedTasks() {
    const count = state.tasks.filter((t) => t.completed).length;
    if (count === 0) return;

    openConfirmModal(
      'Clear Completed Tasks',
      `Remove all ${count} completed ${count === 1 ? 'task' : 'tasks'} from your list?`,
      'Clear Completed',
      () => {
        state.tasks = state.tasks.filter((t) => !t.completed);
        saveTasks();
        renderApp();
        showToast('Completed tasks cleared.');
      }
    );
  }

  /* ---------- Add / Edit Task Modal ---------- */
  function clearFormErrors() {
    dom.titleError.textContent = '';
    dom.dateError.textContent = '';
    dom.timeError.textContent = '';
    dom.taskTitleInput.classList.remove('has-error');
    dom.taskDateInput.classList.remove('has-error');
    dom.taskTimeInput.classList.remove('has-error');
    dom.taskTitleInput.removeAttribute('aria-invalid');
    dom.taskDateInput.removeAttribute('aria-invalid');
    dom.taskTimeInput.removeAttribute('aria-invalid');
  }

  function openTaskModal(taskToEdit = null) {
    state.lastFocusedElement = document.activeElement;
    clearFormErrors();

    if (taskToEdit) {
      dom.taskModalTitle.textContent = 'Edit Task';
      dom.saveTaskBtn.textContent = 'Update Task';
      dom.taskIdInput.value = taskToEdit.id;
      dom.taskTitleInput.value = taskToEdit.title;
      dom.taskDescInput.value = taskToEdit.description || '';
      dom.taskDateInput.value = taskToEdit.dueDate;
      dom.taskTimeInput.value = taskToEdit.dueTime;
      dom.taskPrioritySelect.value = taskToEdit.priority;
    } else {
      dom.taskModalTitle.textContent = 'Add New Task';
      dom.saveTaskBtn.textContent = 'Save Task';
      dom.taskIdInput.value = '';
      dom.taskTitleInput.value = '';
      dom.taskDescInput.value = '';

      // Sensible default: 2 hours from now rounded to next half hour
      const defaultDue = new Date(Date.now() + 2 * 3600000);
      defaultDue.setMinutes(defaultDue.getMinutes() < 30 ? 30 : 0, 0, 0);
      if (defaultDue.getMinutes() === 0) defaultDue.setHours(defaultDue.getHours() + 1);

      dom.taskDateInput.value = toDateInputValue(defaultDue);
      dom.taskTimeInput.value = toTimeInputValue(defaultDue);
      dom.taskPrioritySelect.value = state.settings.defaultPriority || 'medium';
    }

    dom.descCharCount.textContent = `${dom.taskDescInput.value.length} / 400`;
    dom.taskModal.hidden = false;
    setTimeout(() => dom.taskTitleInput.focus(), 20);
  }

  function closeTaskModal() {
    dom.taskModal.hidden = true;
    clearFormErrors();
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
    }
  }

  function handleTaskFormSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    const id = dom.taskIdInput.value.trim();
    const title = dom.taskTitleInput.value.trim();
    const description = dom.taskDescInput.value.trim();
    const dueDate = dom.taskDateInput.value.trim();
    const dueTime = dom.taskTimeInput.value.trim();
    const priority = dom.taskPrioritySelect.value;

    let firstInvalid = null;

    if (!title) {
      dom.titleError.textContent = 'Please enter a task title.';
      dom.taskTitleInput.classList.add('has-error');
      dom.taskTitleInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || dom.taskTitleInput;
    }

    if (!isValidDateString(dueDate)) {
      dom.dateError.textContent = 'Please select a valid due date.';
      dom.taskDateInput.classList.add('has-error');
      dom.taskDateInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || dom.taskDateInput;
    }

    if (!isValidTimeString(dueTime)) {
      dom.timeError.textContent = 'Please select a valid due time.';
      dom.taskTimeInput.classList.add('has-error');
      dom.taskTimeInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || dom.taskTimeInput;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const safePriority = ['high', 'medium', 'low'].includes(priority) ? priority : 'medium';

    if (id) {
      const existing = state.tasks.find((t) => t.id === id);
      if (existing) {
        existing.title = title;
        existing.description = description;
        existing.dueDate = dueDate;
        existing.dueTime = dueTime;
        existing.priority = safePriority;
        if (evaluateDeadline(existing).status === 'overdue') {
          state.overdueBannerDismissed = false;
        }
      }
      showToast('Task updated successfully.');
    } else {
      state.tasks.unshift({
        id: createId(),
        title,
        description,
        dueDate,
        dueTime,
        priority: safePriority,
        completed: false,
        createdAt: new Date().toISOString(),
        completedAt: null,
      });
      state.overdueBannerDismissed = false;
      showToast('New task added.');
    }

    saveTasks();
    closeTaskModal();
    if (state.activeView === 'settings') {
      state.activeView = 'dashboard';
    }
    renderApp();
  }

  /* ---------- Confirmation Modal ---------- */
  function openConfirmModal(title, message, acceptLabel, onConfirm) {
    state.lastFocusedElement = document.activeElement;
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    dom.confirmAcceptBtn.textContent = acceptLabel;
    state.confirmCallback = onConfirm;
    dom.confirmModal.hidden = false;
    setTimeout(() => dom.confirmCancelBtn.focus(), 20);
  }

  function closeConfirmModal() {
    dom.confirmModal.hidden = true;
    state.confirmCallback = null;
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
    }
  }

  /* ---------- Toast Feedback ---------- */
  function showToast(message, variant = 'default') {
    const toast = document.createElement('div');
    toast.className = 'toast' + (variant === 'danger' ? ' toast-danger' : '');
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-out');
      setTimeout(() => toast.remove(), 180);
    }, 2800);
  }

  /* ---------- Data Export / Import ---------- */
  function exportTasksAsJson() {
    const payload = JSON.stringify(
      {
        app: 'Smart To-Do',
        exportedAt: new Date().toISOString(),
        tasks: state.tasks,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart-todo-backup-${toDateInputValue(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Defer revoking Blob URL so downloads finish reliably across Safari/Firefox
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Tasks exported as JSON.');
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const rawList = Array.isArray(parsed)
          ? parsed
          : parsed && Array.isArray(parsed.tasks)
          ? parsed.tasks
          : null;
        if (!rawList) {
          showToast('Invalid JSON backup file.', 'danger');
          return;
        }
        const existingIds = new Set(state.tasks.map((t) => t.id));
        let addedCount = 0;
        let skippedDuplicates = 0;

        rawList.forEach((raw) => {
          const normalized = normalizeTask(raw);
          if (!normalized) return;
          if (existingIds.has(normalized.id)) {
            skippedDuplicates += 1;
            return;
          }
          state.tasks.push(normalized);
          existingIds.add(normalized.id);
          addedCount += 1;
        });

        if (addedCount === 0) {
          if (skippedDuplicates > 0) {
            showToast(
              `No new tasks added (${skippedDuplicates} ${
                skippedDuplicates === 1 ? 'duplicate' : 'duplicates'
              } skipped).`
            );
          } else {
            showToast('No valid tasks found in the selected file.', 'danger');
          }
          return;
        }

        saveTasks();
        renderApp();
        const dupNote =
          skippedDuplicates > 0
            ? ` (${skippedDuplicates} ${
                skippedDuplicates === 1 ? 'duplicate' : 'duplicates'
              } skipped)`
            : '';
        showToast(`Imported ${addedCount} ${addedCount === 1 ? 'task' : 'tasks'}${dupNote}.`);
      } catch (err) {
        showToast('Could not read JSON file.', 'danger');
      } finally {
        event.target.value = '';
      }
    };
    reader.onerror = () => {
      event.target.value = '';
      showToast('Failed to read the selected file.', 'danger');
    };
    reader.readAsText(file);
  }

  /* ---------- Event Listeners ---------- */
  function bindEvents() {
    // Sidebar navigation
    dom.navItems.forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    dom.brandLink.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('dashboard');
    });

    // Mobile sidebar controls
    dom.menuToggleBtn.addEventListener('click', openSidebar);
    dom.sidebarCloseBtn.addEventListener('click', closeSidebar);
    dom.sidebarBackdrop.addEventListener('click', closeSidebar);

    // Primary Add New Task button
    dom.addTaskBtn.addEventListener('click', () => openTaskModal());

    // Overdue banner actions
    dom.viewOverdueBtn.addEventListener('click', () => {
      switchView('pending', { dueFilter: 'overdue', resetFilters: true });
    });
    dom.dismissOverdueBtn.addEventListener('click', () => {
      state.overdueBannerDismissed = true;
      dom.overdueBanner.hidden = true;
    });

    // Summary KPI card quick links
    dom.statCards.forEach((card) => {
      card.addEventListener('click', () => {
        const action = card.dataset.statAction;
        if (action === 'overdue') {
          switchView('pending', { dueFilter: 'overdue', resetFilters: true });
        } else {
          switchView(action);
        }
      });
    });

    // Clear Completed
    dom.clearCompletedBtn.addEventListener('click', clearCompletedTasks);

    // Search, priority filters, deadline filter & sorting
    dom.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderTaskList(computeStats());
    });

    dom.priorityButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.priorityFilter = btn.dataset.priority;
        renderTaskList(computeStats());
      });
    });

    dom.dueFilterSelect.addEventListener('change', (e) => {
      state.dueFilter = e.target.value;
      renderTaskList(computeStats());
    });

    dom.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderTaskList(computeStats());
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.priorityFilter = 'all';
      state.dueFilter = 'all';
      dom.searchInput.value = '';
      renderTaskList(computeStats());
    });

    dom.emptyActionBtn.addEventListener('click', () => {
      const mode = dom.emptyActionBtn.dataset.mode;
      if (mode === 'reset') {
        state.searchQuery = '';
        state.priorityFilter = 'all';
        state.dueFilter = 'all';
        dom.searchInput.value = '';
        renderTaskList(computeStats());
      } else if (mode === 'pending') {
        switchView('pending');
      } else {
        openTaskModal();
      }
    });

    // Task modal events
    dom.closeTaskModalBtn.addEventListener('click', closeTaskModal);
    dom.cancelTaskBtn.addEventListener('click', closeTaskModal);
    dom.taskModal.addEventListener('click', (e) => {
      if (e.target === dom.taskModal) closeTaskModal();
    });
    dom.taskForm.addEventListener('submit', handleTaskFormSubmit);
    dom.taskDescInput.addEventListener('input', () => {
      dom.descCharCount.textContent = `${dom.taskDescInput.value.length} / 400`;
    });

    // Confirm modal events
    dom.confirmCancelBtn.addEventListener('click', closeConfirmModal);
    dom.confirmModal.addEventListener('click', (e) => {
      if (e.target === dom.confirmModal) closeConfirmModal();
    });
    dom.confirmAcceptBtn.addEventListener('click', () => {
      const callback = state.confirmCallback;
      closeConfirmModal();
      if (typeof callback === 'function') callback();
    });

    // Escape key closes modals/sidebar & Tab stays trapped inside active modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.confirmModal.hidden) {
          closeConfirmModal();
        } else if (!dom.taskModal.hidden) {
          closeTaskModal();
        } else if (dom.sidebar.classList.contains('open')) {
          closeSidebar();
        }
        return;
      }

      if (e.key === 'Tab') {
        const activeModal = !dom.confirmModal.hidden
          ? dom.confirmModal
          : !dom.taskModal.hidden
          ? dom.taskModal
          : null;
        if (!activeModal) return;

        const focusables = activeModal.querySelectorAll(
          'button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Settings controls
    const saveDisplayName = () => {
      state.settings.userName = dom.settingUserName.value.trim().slice(0, 40);
      saveSettings();
      renderWelcomeHeader(computeStats());
      showToast('Display name saved.');
    };
    dom.saveNameBtn.addEventListener('click', saveDisplayName);
    dom.settingUserName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveDisplayName();
      }
    });

    dom.themeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.settings.theme = btn.dataset.themeChoice;
        saveSettings();
        applyTheme();
      });
    });

    dom.settingWarningHours.addEventListener('change', (e) => {
      state.settings.warningHours = Number(e.target.value) || 24;
      saveSettings();
      renderApp();
      showToast('Deadline warning window updated.');
    });

    dom.settingDefaultPriority.addEventListener('change', (e) => {
      state.settings.defaultPriority = e.target.value;
      saveSettings();
      showToast('Default task priority updated.');
    });

    dom.settingConfirmDelete.addEventListener('click', () => {
      state.settings.confirmDelete = !state.settings.confirmDelete;
      dom.settingConfirmDelete.setAttribute('aria-checked', String(state.settings.confirmDelete));
      saveSettings();
    });

    dom.exportDataBtn.addEventListener('click', exportTasksAsJson);
    dom.importDataBtn.addEventListener('click', () => dom.importFileInput.click());
    dom.importFileInput.addEventListener('change', handleImportFile);

    dom.loadSampleBtn.addEventListener('click', () => {
      const samples = buildSampleTasks();
      state.tasks = [...samples, ...state.tasks];
      state.overdueBannerDismissed = false;
      saveTasks();
      renderApp();
      showToast('Sample tasks loaded.');
    });

    dom.clearAllTasksBtn.addEventListener('click', () => {
      if (state.tasks.length === 0) {
        showToast('There are no tasks to clear.');
        return;
      }
      openConfirmModal(
        'Clear All Tasks',
        `This will permanently delete all ${state.tasks.length} tasks stored in your browser. This cannot be undone.`,
        'Clear Everything',
        () => {
          state.tasks = [];
          saveTasks();
          renderApp();
          showToast('All tasks have been removed.');
        }
      );
    });
  }

  /* ---------- Initialization ---------- */
  function init() {
    loadFromStorage();
    applyTheme();
    bindEvents();
    renderApp();

    // Automatically re-evaluate overdue & approaching deadlines every 30 seconds
    setInterval(() => {
      if (dom.taskModal.hidden && dom.confirmModal.hidden && state.activeView !== 'settings') {
        renderApp();
      }
    }, 30000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
