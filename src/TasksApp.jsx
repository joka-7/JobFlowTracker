import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus, Search, Download, Upload, Layout, List, BarChart2, Activity, FileSpreadsheet,
  Trash2, Edit2, ArrowLeft, ArrowRight, CheckCircle2, CheckCircle, Circle,
  Clock, AlertCircle, Calendar, Cloud, CloudOff, RefreshCw,
  ClipboardList, X, GripVertical, MoreVertical, Settings, Smartphone, Sparkles,
  Timer, Repeat, Bell, Zap, Tag,
} from 'lucide-react';
import { initAI, getGoalsTasksSystemPrompt } from './services/aiAssistant';
import { TASK_TEMPLATES } from './data/taskTemplates';
import {
  getLocalizedQuestions, getLocalizedCategoryLabel, formatQuestionList,
} from './utils/templateQuestions';
import AppFooter from './components/AppFooter';
import ChatModal from './components/ChatModal';
import {
  signInWithGoogle, formatSignInError,
  updateItem, deleteItem, batchSaveItems,
} from './driveSync';
import { getStorageKey, STATUSES_TASKS, filterItemsForMode } from './statuses';
import ModeDropdown from './components/ModeDropdown';
import LanguageSwitcher from './components/LanguageSwitcher';
import ThemeToggle from './components/ThemeToggle';
import MobileOverflowMenu from './components/MobileOverflowMenu';
import CalendarView from './components/CalendarView';
import TemplateLibrary from './components/TemplateLibrary';
import APIKeySettings from './components/APIKeySettings';
import { usePwaInstall } from './usePwaInstall';
import AppBrandMark from './components/AppBrandMark';
import Onboarding from './components/Onboarding';
import UpdateBanner from './components/UpdateBanner';
import { STORAGE_KEYS, TASKS_LABELS_KEY, TASKS_EFFORT_TIERS_KEY } from './storageKeys.js';
import {
  sanitizeTaskRecords, parseTaskStoragePayload, generateId,
  parseTaskLabelsStoragePayload, safeStr,
} from './sanitize';
import { saveJsonFile, saveCsvFile } from './utils/saveFile';
import { toCSV } from './utils/csv';
import { useBackGestureGuard } from './hooks/useBackGestureGuard';
import { useBackClose } from './hooks/useBackClose';
import ExitConfirmDialog from './components/ExitConfirmDialog';
import { formatDate } from './utils/date';
import { appendNote } from './utils/notes';
import { useCloudSync, countUnsyncedRecords } from './hooks/useCloudSync';
import { useTaskReminders } from './hooks/useTaskReminders';
import { unionOnSignIn } from './utils/cloudSync';
import {
  fingerprintItems, diffFingerprints, readPending, recordLocalChanges,
} from './utils/pendingSync';
import { useToast } from './hooks/useToast';
import LabelPicker, { LabelChipsReadOnly } from './components/LabelPicker';
import CardColorPicker from './components/CardColorPicker';
import KanbanDndBoard, { SortableKanbanCard } from './components/KanbanDndBoard';
import { itemsInColumn } from './utils/boardOrder';
import { LABEL_COLOR_PALETTE, readableTextColor } from './utils/labelColors';
import RoutineReminderFields from './components/RoutineReminderFields';
import EffortPicker, { EffortChip } from './components/EffortPicker';
import PriorityBadge from './components/PriorityBadge';
import TypeBadge from './components/TypeBadge';
import TypePicker from './components/TypePicker';
import PriorityView from './components/PriorityView';
import TypeView from './components/TypeView';
import {
  scoreTask, getBandStyle, IMPACT_LEVELS, URGENCY_CHOICES, urgencyToDueDate,
} from './utils/taskPriority';
import { parseEffortTiersPayload, sanitizeEffortTiers } from './utils/effortScale';
import { TASK_TYPES } from './utils/taskTypes';
import { applyTaskStatusChange } from './utils/recurrence';
import {
  buildReminderKey, formatDueDateTime,
  snoozeTaskReminder, isReminderSnoozed, SNOOZE_MINUTES,
} from './utils/reminders';
import {
  makeInitialDuration, makeInitialTask, getProgress, getNextPendingStep,
  isTaskOverdue, mergeTaskIntoList, formatDuration, cycleStepStatus, DURATION_UNITS,
} from './utils/taskHelpers';

const MODE = 'tasks';

const PRIORITY_COLORS = {
  high: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
  medium: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  low: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
};

const STEP_STATUS_CONFIG = {
  todo: { icon: Circle, color: 'text-gray-400 dark:text-gray-500', bg: 'bg-gray-50 dark:bg-gray-900', label: 'todo' },
  in_progress: { icon: Clock, color: 'text-blue-500 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20', label: 'in_progress' },
  done: { icon: CheckCircle2, color: 'text-green-500 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-900/20', label: 'done' },
  blocked: { icon: AlertCircle, color: 'text-red-500 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20', label: 'blocked' },
};

export default function TasksApp({ onModeChange }) {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'he';
  const lang = i18n.language;

  const tt = useCallback((key, fb) => t(`tasks.${key}`, fb), [t]);
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const [tasks, setTasks] = useState(() => {
    const sanitized = parseTaskStoragePayload(localStorage.getItem(getStorageKey(MODE)));
    return filterItemsForMode(sanitized, MODE);
  });
  const tasksRef = useRef(tasks);
  useEffect(() => { tasksRef.current = tasks; }, [tasks]);
  const [labels, setLabels] = useState(
    () => parseTaskLabelsStoragePayload(localStorage.getItem(TASKS_LABELS_KEY)),
  );
  // Where small/medium/large fall on the effort ladder — a local preference,
  // so it is not synced to Drive alongside the tasks themselves.
  const [effortTiers, setEffortTiers] = useState(
    () => parseEffortTiersPayload(localStorage.getItem(TASKS_EFFORT_TIERS_KEY)),
  );

  const [selectedId, setSelectedId] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(makeInitialTask());
  const [activeTab, setActiveTab] = useState('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [labelFilter, setLabelFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [reminderPrompt, setReminderPrompt] = useState(null);
  const { toastMessage, showToast } = useToast();
  // A failed write keeps its id in the pending set (see utils/pendingSync), so
  // the next pull retries it; the user still needs to know it hasn't landed.
  const reportSyncError = useCallback((e) => {
    console.error('Cloud sync failed:', e);
    showToast(t('toast.syncFailed'));
  }, [showToast, t]);
  const [isSaved, setIsSaved] = useState(true);
  const [newStepTitle, setNewStepTitle] = useState('');
  const [visibleCount, setVisibleCount] = useState(25);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showAISettings, setShowAISettings] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [showGoalsFinder, setShowGoalsFinder] = useState(false);
  const [simulationData, setSimulationData] = useState(null);
  const [showTasksWelcome, setShowTasksWelcome] = useState(
    () => !localStorage.getItem(STORAGE_KEYS.tasksWelcome),
  );
  const { canInstall, runInstall } = usePwaInstall();

  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      if (tasks.length > 0 || localStorage.getItem(getStorageKey(MODE))) {
        setIsSaved(false);
        localStorage.setItem(getStorageKey(MODE), JSON.stringify(tasks));
        const timer = setTimeout(() => setIsSaved(true), 800);
        return () => clearTimeout(timer);
      }
    } catch (e) {
      console.error('Saving tasks to localStorage failed:', e);
      showToast(t('toast.storageFull'));
    }
  }, [tasks, showToast, t]);

  // One place that notices every local task change, whatever mutated it, and
  // records the touched ids as not-yet-in-the-cloud. Hooking the state instead
  // of the ~10 individual mutation call sites is what makes it impossible to
  // add a new one that silently forgets to protect its own writes.
  const syncedSnapshotRef = useRef(null);
  useEffect(() => {
    const next = fingerprintItems(tasks);
    const previous = syncedSnapshotRef.current;
    syncedSnapshotRef.current = next;
    // First run establishes the baseline. What is already in localStorage was
    // either pulled from the cloud or is already recorded as pending from an
    // earlier session; re-flagging it here would push stale copies over newer
    // cloud ones on the next sign-in.
    if (previous === null) return;
    recordLocalChanges(MODE, diffFingerprints(previous, next));
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_LABELS_KEY, JSON.stringify(labels));
    } catch (e) {
      console.error('Saving labels to localStorage failed:', e);
      showToast(t('toast.storageFull'));
    }
  }, [labels, showToast, t]);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_EFFORT_TIERS_KEY, JSON.stringify(effortTiers));
    } catch (e) {
      console.error('Saving effortTiers to localStorage failed:', e);
      showToast(t('toast.storageFull'));
    }
  }, [effortTiers, showToast, t]);

  const handleEffortTiersChange = useCallback((next) => {
    setEffortTiers(sanitizeEffortTiers(next));
  }, []);

  useEffect(() => {
    const provider = localStorage.getItem('aiProvider') || 'gemini';
    const apiKey = localStorage.getItem('aiApiKey') || localStorage.getItem('anthropicApiKey') || '';
    const model = localStorage.getItem('aiModel') || '';
    const ollamaUrl = localStorage.getItem('ollamaUrl') || 'http://localhost:11434';
    initAI(provider, apiKey, model, ollamaUrl);
  }, []);

  const {
    user, authResolved, syncing, syncNow, cloudConfigured, signOutAndClear, deleteSyncedDataAndClear,
  } = useCloudSync({
    mode: MODE,
    sanitizeAndFilter: (data, m) => filterItemsForMode(sanitizeTaskRecords(data), m),
    // Union-merge, not overwrite: a task typed locally since the last pull —
    // including during the brief window before a returning session resolves
    // (see useCloudSync's authResolved) — must survive a cloud pull that
    // doesn't have it yet, not be silently discarded by it.
    onData: (cloudTasks, uid, { deletedIds }) => {
      const { merged, pushIds, deleteFromCloud } = unionOnSignIn(tasksRef.current, cloudTasks, {
        pending: readPending(MODE),
        cloudDeletedIds: deletedIds,
      });
      // The pull is the new baseline: without reseating the snapshot the effect
      // above would read every record the pull changed as a fresh local edit
      // and pin it against all future pulls.
      syncedSnapshotRef.current = fingerprintItems(merged);
      tasksRef.current = merged;
      setTasks(merged);
      // Only what the cloud lacks or holds stale: every Drive write is stamped
      // newest, so re-sending the rest would override other devices' edits.
      const toPush = new Set(pushIds);
      if (toPush.size) {
        batchSaveItems(uid, MODE, merged.filter((task) => toPush.has(String(task.id)))).catch(reportSyncError);
      }
      // Replay deletes made while unsynced, or the next pull resurrects them.
      deleteFromCloud.forEach((id) => deleteItem(uid, MODE, id).catch(reportSyncError));
    },
    onSignedIn: (hasData) => { if (hasData) showToast(tt('toast.imported', 'Data loaded from cloud!')); },
    // Another account's data was on this device; it must not reach this account's Drive.
    onLocalDataDiscarded: () => {
      syncedSnapshotRef.current = fingerprintItems([]);
      tasksRef.current = [];
      setTasks([]);
      setLabels([]);
    },
    onSyncError: reportSyncError,
  });

  const handleSignOut = async () => {
    const message = countUnsyncedRecords() > 0
      ? t('alert.unsyncedSignOut')
      : t('alert.signOutConfirm');
    if (!window.confirm(message)) return;
    try {
      await signOutAndClear();
    } catch (e) {
      reportSyncError(e);
    }
  };

  const handleDeleteSyncedData = async () => {
    if (!window.confirm(t('alert.deleteSyncedDataConfirm'))) return;
    try {
      await deleteSyncedDataAndClear();
    } catch (e) {
      console.error('Deleting synced data failed:', e);
      showToast(t('alert.deleteSyncedDataFailed'));
    }
  };

  const saveTasks = useCallback(async (newTasks) => {
    setTasks(newTasks);
    if (user) {
      try {
        await batchSaveItems(user.uid, MODE, newTasks);
      } catch (e) { reportSyncError(e); }
    }
  }, [user, reportSyncError]);

  const saveTask = useCallback(async (task) => {
    setTasks(prev => mergeTaskIntoList(prev, task));
    if (user) {
      try { await updateItem(user.uid, MODE, task); } catch (e) { reportSyncError(e); }
    }
  }, [user, reportSyncError]);

  const deleteTask = useCallback(async (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    if (user) {
      try { await deleteItem(user.uid, MODE, id); } catch (e) { reportSyncError(e); }
    }
  }, [user, reportSyncError]);

  const applyTaskUpdate = useCallback(async (updated) => {
    setTasks(prev => prev.map(t => (t.id === updated.id ? updated : t)));
    if (user) {
      try { await updateItem(user.uid, MODE, updated); } catch (e) { reportSyncError(e); }
    }
  }, [user, reportSyncError]);

  const handleSnoozeReminder = useCallback(async (taskId, minutes) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    const updated = snoozeTaskReminder(task, minutes);
    await applyTaskUpdate(updated);
    setReminderPrompt(null);
    showToast(tt('reminder.snoozed', 'Reminder snoozed.'));
  }, [tasks, applyTaskUpdate, showToast, tt]);

  // Side effects (notifications, prompt, Drive writes) run here, outside
  // any setState updater — updaters must stay pure since React may invoke
  // them more than once per commit.
  const notifyDueTasks = useCallback((due) => {
    const dueIds = new Set(due.map(p => p.id));
    const first = due[0];
    setReminderPrompt({ taskId: first.id, name: first.name || tt('reminder.defaultTitle', 'Task reminder') });
    due.forEach(task => {
      try {
        new Notification(task.name || tt('reminder.defaultTitle', 'Task reminder'), {
          body: formatDueDateTime(task.dueDate, task.dueTime, lang, formatDate)
            || tt('reminder.body', 'Your task is coming up.'),
          tag: `tasks-reminder-${task.id}-${buildReminderKey(task)}`,
        });
      } catch (e) {
        // The in-app prompt above still shows; only the OS banner is lost.
        console.warn('Notification failed:', e);
      }
    });

    setTasks(prev => prev.map(task => (
      dueIds.has(task.id)
        ? { ...task, lastReminderKey: buildReminderKey(task) }
        : task
    )));

    if (user) {
      due.forEach(task => {
        updateItem(user.uid, MODE, { ...task, lastReminderKey: buildReminderKey(task) }).catch(reportSyncError);
      });
    }
  }, [lang, tt, user, reportSyncError]);

  const { requestPermission: requestReminderPermission } = useTaskReminders({
    getTasks: () => tasksRef.current,
    onDue: notifyDueTasks,
  });

  const handleReminderEnable = useCallback(async () => {
    const result = await requestReminderPermission();
    if (result === 'denied') {
      alert(tt('reminder.permissionDenied', 'Enable notifications in your browser settings to use reminders.'));
    }
  }, [requestReminderPermission, tt]);

  const openNewForm = useCallback(() => {
    setFormData(makeInitialTask());
    setSelectedId(null);
    setIsEditing(true);
    setNewStepTitle('');
    setActiveTab('list');
  }, []);

  const openEditForm = useCallback((task) => {
    setFormData({ ...task, steps: Array.isArray(task.steps) ? [...task.steps] : [] });
    setIsEditing(true);
    setNewStepTitle('');
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

      if (e.key === 'Escape') {
        // Close whichever modal is on top instead of reaching past it to
        // clear the detail panel behind it.
        if (showTasksWelcome) { setShowTasksWelcome(false); return; }
        if (showAISettings) { setShowAISettings(false); return; }
        if (showTemplates) { setShowTemplates(false); return; }
        if (chatOpen) { setChatOpen(false); return; }
        if (simulationData) { setSimulationData(null); return; }
        if (showGoalsFinder) { setShowGoalsFinder(false); return; }
        setSelectedId(null);
        setIsEditing(false);
        return;
      }

      const anyModalOpen = showTasksWelcome || showAISettings || showTemplates
        || chatOpen || simulationData || showGoalsFinder;
      if (anyModalOpen) return;

      if (e.key === 'n' || e.key === 'N') openNewForm();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openNewForm, showTasksWelcome, showAISettings, showTemplates, chatOpen, simulationData, showGoalsFinder]);

  // Browser back/forward support
  const navigateTo = useCallback((tab, taskId = null) => {
    setActiveTab(tab);
    if (taskId) {
      setSelectedId(taskId);
      setIsEditing(false);
    } else if (tab !== 'list') {
      setSelectedId(null);
      setIsEditing(false);
    }
    window.history.pushState({ tab, selectedId: taskId }, '');
  }, []);

  const releaseBackGuard = useBackGestureGuard({
    activeTab,
    selectedId,
    onNavigate: (tab, itemId) => { setActiveTab(tab); setSelectedId(itemId); setIsEditing(false); },
    onExit: () => {
      if (activeTab === 'board' && !selectedId && !isEditing) {
        setShowExitConfirm(true);
        return;
      }
      setActiveTab('board');
      setSelectedId(null);
      setIsEditing(false);
    },
  });

  // Two entries sit above the one the app was opened on (the guard's sentinel
  // and the re-armed entry), so -2 steps out of the app where the browser has
  // an earlier page. On a PWA or Android shell there is none and this is a
  // no-op; with the guard released the next Back then leaves.
  const leaveApp = () => {
    releaseBackGuard();
    setShowExitConfirm(false);
    window.history.go(-2);
  };

  // Back closes the open form, dialog or menu before it leaves the view.
  useBackClose(isEditing, () => setIsEditing(false), 'editing');
  useBackClose(showTasksWelcome, () => setShowTasksWelcome(false), 'welcome');
  useBackClose(showTemplates, () => setShowTemplates(false), 'templates');
  useBackClose(showAISettings, () => setShowAISettings(false), 'ai-settings');
  useBackClose(chatOpen, () => setChatOpen(false), 'chat');
  useBackClose(showGoalsFinder, () => setShowGoalsFinder(false), 'goals-finder');
  useBackClose(Boolean(simulationData), () => setSimulationData(null), 'simulation');
  useBackClose(mobileMenuOpen, () => setMobileMenuOpen(false), 'mobile-menu');

  const isSavingRef = useRef(false);
  const handleSave = async () => {
    if (isSavingRef.current) return;
    if (!safeStr(formData.name).trim()) {
      alert(tt('form.requiredName', 'Task name is required'));
      return;
    }
    isSavingRef.current = true;
    try {
      const rawTask = {
        ...formData,
        id: formData.id || generateId(),
        name: safeStr(formData.name).trim(),
      };
      const task = rawTask.status === 'completed'
        ? applyTaskStatusChange(rawTask, 'completed')
        : rawTask;
      await saveTask(task);
      setSelectedId(task.id);
      setIsEditing(false);
      showToast(tt('toast.saved', 'Task saved!'));
    } finally {
      isSavingRef.current = false;
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(tt('alert.deleteConfirm', 'Delete this task?'))) return;
    await deleteTask(id);
    setSelectedId(null);
    setIsEditing(false);
    showToast(tt('toast.deleted', 'Task deleted.'));
  };

  // Reads the current task and writes outside setTasks: a Drive write
  // inside an updater runs twice whenever React replays it.
  const handleStepStatusToggle = useCallback((taskId, stepId) => {
    const task = tasksRef.current.find(t => t.id === taskId);
    if (!task) return;
    const steps = (task.steps || []).map(s =>
      s.id === stepId ? { ...s, status: cycleStepStatus(s.status) } : s
    );
    applyTaskUpdate({ ...task, steps });
  }, [applyTaskUpdate]);

  const handleFormStepToggle = (stepId) => {
    setFormData(prev => ({
      ...prev,
      steps: (prev.steps || []).map(s =>
        s.id === stepId ? { ...s, status: cycleStepStatus(s.status) } : s
      ),
    }));
  };

  const handleAddStep = () => {
    const title = newStepTitle.trim();
    if (!title) return;
    const newStep = {
      id: generateId(), title, status: 'todo', notes: '', dueDate: '',
      duration: makeInitialDuration(), labelIds: [],
    };
    setFormData(prev => ({ ...prev, steps: [...(prev.steps || []), newStep] }));
    setNewStepTitle('');
  };

  const handleDeleteStep = (stepId) => {
    setFormData(prev => ({ ...prev, steps: (prev.steps || []).filter(s => s.id !== stepId) }));
  };

  const handleCreateLabel = useCallback((text) => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const id = generateId();
    const color = LABEL_COLOR_PALETTE[labels.length % LABEL_COLOR_PALETTE.length];
    setLabels(prev => [...prev, { id, text: trimmed, color }]);
    return id;
  }, [labels]);

  const handleLabelColorChange = useCallback((id, color) => {
    setLabels(prev => prev.map(l => l.id === id ? { ...l, color } : l));
  }, []);

  const handleDeleteLabel = useCallback((id) => {
    setLabels(prev => prev.filter(l => l.id !== id));
    setFormData(prev => ({ ...prev, labelIds: (prev.labelIds || []).filter(x => x !== id) }));
    setTasks(prev => prev.map(task => ({
      ...task,
      labelIds: Array.isArray(task.labelIds) ? task.labelIds.filter(x => x !== id) : task.labelIds,
      steps: Array.isArray(task.steps)
        ? task.steps.map(s => ({
          ...s,
          labelIds: Array.isArray(s.labelIds) ? s.labelIds.filter(x => x !== id) : s.labelIds,
        }))
        : task.steps,
    })));
  }, []);

  const handleTaskLabelToggle = useCallback((id) => {
    setFormData(prev => {
      const current = prev.labelIds || [];
      return {
        ...prev,
        labelIds: current.includes(id) ? current.filter(x => x !== id) : [...current, id],
      };
    });
  }, []);

  const handleStepLabelToggle = useCallback((stepId, id) => {
    setFormData(prev => ({
      ...prev,
      steps: (prev.steps || []).map(s => {
        if (s.id !== stepId) return s;
        const current = s.labelIds || [];
        return {
          ...s,
          labelIds: current.includes(id) ? current.filter(x => x !== id) : [...current, id],
        };
      }),
    }));
  }, []);

  const handleBoardReorder = useCallback(({ items: nextItems, changed }) => {
    // A drag into the completed column advances a routine task to its next
    // due date instead of just marking it done, same as completing it from
    // the edit form.
    const advanced = changed.map(t => (
      t.status === 'completed' ? applyTaskStatusChange(t, 'completed') : t
    ));
    const finalItems = advanced.length
      ? nextItems.map(t => advanced.find(a => a.id === t.id) || t)
      : nextItems;
    setTasks(finalItems);
    showToast(tt('toast.saved', 'Saved!'));
    if (user && advanced.length) {
      batchSaveItems(user.uid, MODE, advanced).catch(reportSyncError);
    }
  }, [user, showToast, tt, reportSyncError]);

  const handleExport = async () => {
    const saved = await saveJsonFile(`tasks-backup-${Date.now()}.json`, tasks);
    if (saved) showToast(tt('toast.exported', 'Backup downloaded!'));
  };

  const handleExportCsv = async () => {
    const columns = [
      { key: 'name', label: tt('form.taskName', 'Task Name') },
      { key: 'status', label: tt('form.status', 'Status'), get: task => tt(`status.${task.status}`, task.status) },
      { key: 'priority', label: tt('form.priority', 'Priority') },
      { key: 'type', label: tt('form.type', 'Type'), get: task => task.type ? tt(`type.${task.type}`, task.type) : '' },
      { key: 'dueDate', label: tt('form.dueDate', 'Due Date') },
      { key: 'dueTime', label: tt('form.dueTime', 'Due Time') },
      {
        key: 'effort',
        label: tt('form.effort', 'Effort'),
        get: task => formatDuration(task.effort?.value ? task.effort : task.duration, tt) || '',
      },
      { key: 'notes', label: tt('form.notes', 'Notes') },
    ];
    const saved = await saveCsvFile(`tasks-export-${Date.now()}.csv`, toCSV(tasks, columns));
    if (saved) showToast(tt('toast.exportedCsv', 'CSV file downloaded!'));
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!Array.isArray(data)) throw new Error('not array');
        const sanitized = sanitizeTaskRecords(data);
        if (sanitized.length === 0) throw new Error('empty');
        saveTasks(filterItemsForMode(sanitized, MODE));
        showToast(tt('toast.imported', 'File loaded!'));
      } catch {
        alert(tt('alert.importError', 'Error importing file.'));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const selectedTask = selectedId ? tasks.find(t => t.id === selectedId) : null;

  const handleSaveToTask = useCallback((taskId, text) => {
    const task = tasksRef.current.find(t => t.id === taskId);
    if (!task) return;
    applyTaskUpdate({ ...task, notes: appendNote(task.notes, text) });
  }, [applyTaskUpdate]);

  const handleStartSimulation = useCallback((categoryKey) => {
    const cat = TASK_TEMPLATES[categoryKey];
    if (!cat) return;
    const label = getLocalizedCategoryLabel(t, true, categoryKey, cat.label);
    const questions = getLocalizedQuestions(t, true, categoryKey, cat.questions);
    const questionList = formatQuestionList(questions);
    const taskCtx = selectedTask
      ? `The user is working on task "${selectedTask.name}" (status: ${selectedTask.status}${selectedTask.dueDate ? `, due ${selectedTask.dueDate}` : ''}).`
      : 'No specific task is selected — general task-management practice.';
    const systemPrompt = `You are a supportive productivity coach running a ${label} coaching session.
${taskCtx}

Work through these prompts one at a time:
${questionList}

Rules:
- Ask ONE prompt at a time
- After the user responds, reflect in 2-3 sentences and suggest one concrete next action
- Then move to the next prompt
- Keep tone practical and encouraging
- When the user says "begin", welcome them briefly and ask prompt 1`;

    setSimulationData({ systemPrompt, title: `${cat.icon} ${label}` });
    setShowTemplates(false);
  }, [selectedTask, t]);

  const filteredTasks = useMemo(() => {
    let result = tasks;
    if (statusFilter !== 'all') result = result.filter(t => t.status === statusFilter);
    if (labelFilter !== 'all') {
      result = result.filter(t => {
        const taskLabels = t.labelIds || [];
        const stepLabels = (t.steps || []).flatMap(s => s.labelIds || []);
        return taskLabels.includes(labelFilter) || stepLabels.includes(labelFilter);
      });
    }
    if (typeFilter !== 'all') {
      result = result.filter(t => (typeFilter === 'untyped' ? !t.type : t.type === typeFilter));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(t =>
        safeStr(t.name).toLowerCase().includes(q) ||
        safeStr(t.description).toLowerCase().includes(q)
      );
    }
    return result;
  }, [tasks, statusFilter, labelFilter, typeFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const active = tasks.filter(t => t.status === 'active').length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const allSteps = tasks.flatMap(t => t.steps || []);
    const totalSteps = allSteps.length;
    const doneSteps = allSteps.filter(s => s.status === 'done').length;
    const byStatus = {};
    STATUSES_TASKS.forEach(s => { byStatus[s.id] = tasks.filter(t => t.status === s.id).length; });
    const byLabel = {};
    labels.forEach(l => {
      byLabel[l.id] = tasks.filter(t => {
        const ids = new Set([...(t.labelIds || []), ...(t.steps || []).flatMap(s => s.labelIds || [])]);
        return ids.has(l.id);
      }).length;
    });
    return { total, active, completed, totalSteps, doneSteps, byStatus, byLabel };
  }, [tasks, labels]);

  const calendarEvents = useMemo(() => {
    const events = [];
    tasks.forEach(task => {
      const taskName = safeStr(task.name) || 'Untitled';
      if (task.dueDate) {
        events.push({
          date: task.dueDate,
          title: taskName,
          type: 'task',
          parentId: task.id,
        });
      }
      (task.steps || []).forEach(step => {
        if (!step.dueDate) return;
        const stepTitle = safeStr(step.title);
        events.push({
          date: step.dueDate,
          title: stepTitle ? `${taskName} – ${stepTitle}` : taskName,
          type: 'step',
          parentId: task.id,
        });
      });
    });
    return events;
  }, [tasks]);

  const timelineEvents = useMemo(() => {
    const events = [];
    tasks.forEach(task => {
      if (task.dueDate) {
        events.push({
          date: task.dueDate,
          taskName: safeStr(task.name),
          status: task.status,
          notes: safeStr(task.notes),
          parentId: task.id,
          isStep: false,
        });
      }
      (task.steps || []).forEach(step => {
        if (!step.dueDate) return;
        const overdue = task.dueDate && new Date(step.dueDate) > new Date(task.dueDate);
        events.push({
          date: step.dueDate,
          taskName: safeStr(task.name),
          stepTitle: safeStr(step.title),
          stepStatus: step.status,
          parentId: task.id,
          isStep: true,
          overdue,
        });
      });
    });
    return events.sort((a, b) => new Date(safeStr(a.date)) - new Date(safeStr(b.date)));
  }, [tasks]);

  const timelineBorder = isRTL ? 'border-r-2 pr-6' : 'border-l-2 pl-6';
  const timelineDot = isRTL ? '-right-[31px]' : '-left-[31px]';

  const renderStepStatusBadge = (status) => {
    const cfg = STEP_STATUS_CONFIG[status] || STEP_STATUS_CONFIG.todo;
    const Icon = cfg.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.color}`}>
        <Icon size={11} />
        {tt(`stepStatus.${status}`, status)}
      </span>
    );
  };

  const renderProgressBar = (task) => {
    const prog = getProgress(task);
    if (!prog) return null;
    const pct = prog.total === 0 ? 0 : Math.round((prog.done / prog.total) * 100);
    return (
      <div className="mt-2">
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
          <span>{prog.done}/{prog.total} {tt('detail.progress', 'steps')}</span>
          <span>{pct}%</span>
        </div>
        <div className="h-1.5 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : 'bg-blue-500'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  };

  const renderTaskCard = (task, { overlay } = {}) => {
    const next = getNextPendingStep(task);
    const overdue = isTaskOverdue(task);
    const priority = scoreTask(task, { tiers: effortTiers });
    const body = (
      <>
        <div className="flex items-start justify-between gap-2 mb-1">
          <p className="font-semibold text-gray-800 dark:text-gray-100 text-xs sm:text-sm leading-snug flex-1">{safeStr(task.name)}</p>
          <GripVertical size={14} className="text-gray-300 shrink-0 mt-0.5 group-hover:text-gray-400 dark:group-hover:text-gray-500 hidden sm:block" />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <PriorityBadge priority={priority} tt={tt} />
          <EffortChip effort={task.effort?.value ? task.effort : task.duration} tt={tt} tiers={effortTiers} />
          <TypeBadge type={task.type} tt={tt} />
          {task.priority && (
            <span className={`inline-block text-xs px-1.5 py-0.5 rounded border font-medium ${PRIORITY_COLORS[task.priority]}`}>
              {t(`priority.${task.priority}`, task.priority)}
            </span>
          )}
        </div>
        {task.dueDate && (
          <div className={`flex items-center gap-1 text-xs mt-1 ${overdue ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-gray-400 dark:text-gray-500'}`}>
            {overdue ? <AlertCircle size={10} /> : <Calendar size={10} />}
            {formatDueDateTime(task.dueDate, task.dueTime, lang, formatDate)}
            {overdue && <span>· {tt('overdue', 'Overdue')}</span>}
          </div>
        )}
        {(task.routine?.enabled || task.reminder?.enabled) && (
          <div className="flex items-center gap-2 mt-1">
            {task.routine?.enabled && (
              <Repeat size={10} className="text-violet-500 dark:text-violet-400" aria-label={tt('routine.badge', 'Routine')} />
            )}
            {task.reminder?.enabled && (
              <Bell size={10} className="text-amber-500 dark:text-amber-400" aria-label={tt('reminder.badge', 'Reminder')} />
            )}
          </div>
        )}
        {(task.labelIds || []).length > 0 && (
          <div className="mt-1.5">
            <LabelChipsReadOnly labels={labels} labelIds={task.labelIds} />
          </div>
        )}
        {renderProgressBar(task)}
        {next && (
          <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 truncate">
            <span className="text-gray-400 dark:text-gray-500">{tt('detail.nextStep', 'Next')}: </span>
            {safeStr(next.title)}
          </div>
        )}
      </>
    );
    const cardClass = `${task.cardColor ? '' : 'bg-white dark:bg-gray-800'} border rounded-xl p-2.5 sm:p-3 cursor-grab active:cursor-grabbing hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 active:bg-emerald-50/50 dark:active:bg-emerald-900/30 transition-all group touch-manipulation ${
      isRTL ? 'border-r-4' : 'border-l-4'
    } ${getBandStyle(priority.band).stripe} ${overdue ? 'border-red-300 dark:border-red-700' : 'border-gray-200 dark:border-gray-700'}`;
    const cardStyle = task.cardColor ? { backgroundColor: task.cardColor } : undefined;
    if (overlay) {
      return (
        <div style={cardStyle} className={`${cardClass} shadow-lg rotate-1 scale-105`}>
          {body}
        </div>
      );
    }
    return (
      <SortableKanbanCard
        key={task.id}
        id={task.id}
        style={cardStyle}
        className={cardClass}
        onOpen={() => navigateTo('list', task.id)}
      >
        {body}
      </SortableKanbanCard>
    );
  };

  const renderBoard = () => (
    <div className="flex-1 overflow-y-auto overflow-x-hidden sm:overflow-x-auto sm:overflow-y-hidden p-3 sm:p-4 bg-slate-50 dark:bg-slate-900 min-h-0 flex flex-col">
      {tasks.length === 0 ? (
        <div className="flex items-center justify-center flex-1 min-h-[200px]">
          <div className="text-center max-w-sm px-4">
            <div className="mx-auto mb-4 w-14 h-14 flex items-center justify-center">
              <AppBrandMark size={56} />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-700 dark:text-gray-200 mb-2">{tt('board.emptyTitle', 'Welcome to Task Manager')}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{tt('board.emptyDesc', 'Add your first task to get started.')}</p>
            <button
              onClick={openNewForm}
              className="bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-emerald-800 transition-colors mb-3"
            >
              {tt('board.addFirstButton', 'Add your first task')}
            </button>
            <button
              type="button"
              onClick={() => setShowTasksWelcome(true)}
              className="text-sm text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100 font-medium"
            >
              💡 {tt('board.viewTutorial', 'View welcome')}
            </button>
          </div>
        </div>
      ) : (
        <KanbanDndBoard
          items={tasks}
          statuses={STATUSES_TASKS}
          onReorder={handleBoardReorder}
          getColumnItems={itemsInColumn}
          className="flex flex-col sm:flex-row gap-3 sm:gap-4 sm:h-full min-h-0"
          columnClassName="w-full sm:w-72 sm:flex-shrink-0 flex flex-col sm:h-full bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden"
          listClassName="p-2 sm:p-3 space-y-2 sm:space-y-3 sm:flex-1 sm:overflow-y-auto sm:custom-scrollbar"
          renderColumnHeader={(status, columnTasks) => (
            <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold border ${status.color}`}>
                  {tt(`status.${status.id}`, status.id)}
                </span>
                <span className="text-gray-400 dark:text-gray-500 text-xs sm:text-sm font-medium">{columnTasks.length}</span>
              </div>
            </div>
          )}
          renderCard={renderTaskCard}
        />
      )}
    </div>
  );

  const renderStepRow = (step, editable, taskId, taskDueDate) => {
    const cfg = STEP_STATUS_CONFIG[step.status] || STEP_STATUS_CONFIG.todo;
    const Icon = cfg.icon;
    return (
      <div key={step.id} className={`flex items-start gap-3 p-3 rounded-xl border ${cfg.bg} border-gray-100 dark:border-gray-700 group`}>
        <button
          onClick={() => editable ? handleFormStepToggle(step.id) : handleStepStatusToggle(taskId, step.id)}
          className={`mt-0.5 shrink-0 ${cfg.color} hover:opacity-70 transition-opacity`}
          title={tt(`stepStatus.${step.status}`, step.status)}
        >
          <Icon size={18} />
        </button>
        <div className="flex-1 min-w-0">
          {editable ? (
            <input
              value={safeStr(step.title)}
              onChange={e => setFormData(prev => ({
                ...prev,
                steps: prev.steps.map(s => s.id === step.id ? { ...s, title: e.target.value } : s),
              }))}
              className="w-full text-sm font-medium bg-transparent border-0 outline-none text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
              placeholder={tt('form.addStepPlaceholder', 'Describe the step...')}
            />
          ) : (
            <p className={`text-sm font-medium ${step.status === 'done' ? 'line-through text-gray-400 dark:text-gray-500' : 'text-gray-800 dark:text-gray-100'}`}>
              {safeStr(step.title)}
            </p>
          )}
          {step.notes && !editable && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{safeStr(step.notes)}</p>
          )}
          {step.dueDate && !editable && (
            <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 mt-0.5">
              <Calendar size={10} />
              {formatDate(step.dueDate, lang)}
            </div>
          )}
          {editable && (
            <input
              value={safeStr(step.notes)}
              onChange={e => setFormData(prev => ({
                ...prev,
                steps: prev.steps.map(s => s.id === step.id ? { ...s, notes: e.target.value } : s),
              }))}
              className="w-full text-xs text-gray-500 dark:text-gray-400 bg-transparent border-0 outline-none mt-1 placeholder-gray-400 dark:placeholder-gray-500"
              placeholder={tt('form.stepNotesPlaceholder', 'Add description...')}
            />
          )}
          {editable && (
            <div className="flex items-center gap-1 mt-1">
              <Calendar size={10} className="text-gray-400 dark:text-gray-500 shrink-0" />
              <input
                type="date"
                value={safeStr(step.dueDate)}
                max={taskDueDate || undefined}
                onChange={e => setFormData(prev => ({
                  ...prev,
                  steps: prev.steps.map(s => s.id === step.id ? { ...s, dueDate: e.target.value } : s),
                }))}
                className={`text-xs bg-transparent border-0 outline-none ${step.dueDate && taskDueDate && step.dueDate > taskDueDate ? 'text-red-500 dark:text-red-400 font-semibold' : 'text-gray-500 dark:text-gray-400'}`}
              />
            </div>
          )}
          {editable && step.dueDate && taskDueDate && step.dueDate > taskDueDate && (
            <div className="flex items-center gap-1 mt-1 text-xs text-red-500 dark:text-red-400">
              <AlertCircle size={11} />
              {tt('form.stepDateAfterTask', 'Date is after the task due date')}
            </div>
          )}
          {editable && (
            <div className="flex items-center gap-1 mt-1.5">
              <Timer size={10} className="text-gray-400 dark:text-gray-500 shrink-0" />
              <input
                type="number"
                min="0"
                value={safeStr(step.duration?.value)}
                onChange={e => setFormData(prev => ({
                  ...prev,
                  steps: prev.steps.map(s => s.id === step.id
                    ? { ...s, duration: { value: e.target.value, unit: s.duration?.unit || 'hour' } }
                    : s),
                }))}
                placeholder={tt('form.durationValuePlaceholder', 'Duration')}
                className="w-16 text-xs bg-transparent border-0 outline-none text-gray-500 dark:text-gray-400"
              />
              <select
                value={step.duration?.unit || 'hour'}
                onChange={e => setFormData(prev => ({
                  ...prev,
                  steps: prev.steps.map(s => s.id === step.id
                    ? { ...s, duration: { value: s.duration?.value || '', unit: e.target.value } }
                    : s),
                }))}
                className="text-xs bg-transparent border-0 outline-none text-gray-500 dark:text-gray-400 cursor-pointer"
              >
                {DURATION_UNITS.map(u => (
                  <option key={u} value={u}>{tt(`duration.${u}`, u)}</option>
                ))}
              </select>
            </div>
          )}
          {!editable && formatDuration(step.duration, tt) && (
            <div className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 mt-0.5">
              <Timer size={10} />
              {formatDuration(step.duration, tt)}
            </div>
          )}
          {editable && (
            <div className="mt-1.5">
              <LabelPicker
                labels={labels}
                selectedIds={step.labelIds || []}
                onToggle={(id) => handleStepLabelToggle(step.id, id)}
                onCreate={(text) => {
                  const id = handleCreateLabel(text);
                  if (id) handleStepLabelToggle(step.id, id);
                }}
                onColorChange={handleLabelColorChange}
                onDelete={handleDeleteLabel}
                t={tt}
                compact
              />
            </div>
          )}
          {!editable && (step.labelIds || []).length > 0 && (
            <div className="mt-1.5">
              <LabelChipsReadOnly labels={labels} labelIds={step.labelIds} />
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!editable && renderStepStatusBadge(step.status)}
          {editable && (
            <button
              onClick={() => handleDeleteStep(step.id)}
              className="text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              title={tt('form.deleteStep', 'Delete step')}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderDetailPanel = () => {
    if (isEditing) {
      const steps = formData.steps || [];
      return (
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 pb-20 custom-scrollbar">
          <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="text-base sm:text-lg font-bold text-gray-800 dark:text-gray-100">
              {formData.id ? tt('form.editTitle', 'Edit Task') : tt('form.addTitle', 'Add New Task')}
            </h2>
            <button
              type="button"
              onClick={() => { setIsEditing(false); if (!formData.id) setSelectedId(null); }}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors text-sm font-semibold"
              title={tt('form.cancel', 'Cancel')}
              aria-label={tt('form.cancel', 'Cancel')}
            >
              <X size={18} />
              {tt('form.cancel', 'Cancel')}
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <label htmlFor="task-form-name" className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                {tt('form.taskName', 'Task Name *')}
              </label>
              <input
                id="task-form-name"
                value={safeStr(formData.name)}
                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                placeholder={tt('form.taskNamePlaceholder', 'What needs to be done?')}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-form-status" className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                  {tt('form.status', 'Status')}
                </label>
                <select
                  id="task-form-status"
                  value={formData.status}
                  onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                >
                  {STATUSES_TASKS.map(s => (
                    <option key={s.id} value={s.id}>{tt(`status.${s.id}`, s.id)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-form-priority" className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                  {tt('form.priority', 'Priority')}
                </label>
                <select
                  id="task-form-priority"
                  value={formData.priority}
                  onChange={e => setFormData(prev => ({ ...prev, priority: e.target.value }))}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                >
                  {['high', 'medium', 'low'].map(p => (
                    <option key={p} value={p}>{t(`priority.${p}`, p)}</option>
                  ))}
                </select>
              </div>
            </div>

            <TypePicker
              label={tt('form.type', 'Type')}
              value={formData.type}
              onChange={next => setFormData(prev => ({ ...prev, type: next }))}
              tt={tt}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-form-impact" className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                  {tt('form.impact', 'Impact')}
                </label>
                <select
                  id="task-form-impact"
                  value={formData.impact || 'medium'}
                  onChange={e => setFormData(prev => ({ ...prev, impact: e.target.value }))}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                >
                  {IMPACT_LEVELS.map(level => (
                    <option key={level} value={level}>{tt(`impact.${level}`, level)}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <p className="text-xs text-gray-400 dark:text-gray-500 pb-2.5">
                  {tt('form.impactHint', 'How much does finishing this actually move things?')}
                </p>
              </div>
            </div>

            <EffortPicker
              label={tt('form.effort', 'Effort')}
              value={formData.effort}
              onChange={next => setFormData(prev => ({ ...prev, effort: next }))}
              tiers={effortTiers}
              tt={tt}
              noneLabel={tt('effort.none', 'No estimate')}
            />

            <div>
              <span className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                {tt('form.when', 'When')}
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={tt('form.when', 'When')}>
                {URGENCY_CHOICES.map(choice => {
                  const selected = formData.urgency === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFormData(prev => {
                        // Toggling off clears only the urgency; the date the
                        // user can see stays put rather than vanishing on them.
                        if (prev.urgency === choice) return { ...prev, urgency: '' };
                        const due = urgencyToDueDate(choice);
                        return due
                          ? { ...prev, urgency: choice, dueDate: due.dueDate, dueTime: due.dueTime || prev.dueTime }
                          : { ...prev, urgency: choice };
                      })}
                      className={`text-xs px-2.5 py-1.5 rounded-full border font-medium transition-colors min-h-[34px] ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-emerald-400'
                      }`}
                    >
                      {tt(`urgency.${choice}`, choice)}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                {tt('form.whenHint', 'Sets the due date below. You can still edit it by hand.')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-form-due-date" className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                  {tt('form.dueDate', 'Due Date')}
                </label>
                <input
                  id="task-form-due-date"
                  type="date"
                  value={safeStr(formData.dueDate)}
                  onChange={e => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                />
              </div>
              <div>
                <label htmlFor="task-form-due-time" className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                  {tt('form.dueTime', 'Due Time')}
                </label>
                <input
                  id="task-form-due-time"
                  type="time"
                  value={formData.dueTime || ''}
                  onChange={e => setFormData(prev => ({ ...prev, dueTime: e.target.value }))}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                />
              </div>
            </div>

            <RoutineReminderFields
              formData={formData}
              setFormData={setFormData}
              tt={tt}
              onReminderEnable={handleReminderEnable}
            />

            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                {tt('form.labels', 'Labels')}
              </label>
              <LabelPicker
                labels={labels}
                selectedIds={formData.labelIds || []}
                onToggle={handleTaskLabelToggle}
                onCreate={(text) => {
                  const id = handleCreateLabel(text);
                  if (id) handleTaskLabelToggle(id);
                }}
                onColorChange={handleLabelColorChange}
                onDelete={handleDeleteLabel}
                t={tt}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                {tt('form.cardColor', 'Card Color')}
              </label>
              <CardColorPicker
                value={formData.cardColor || ''}
                onChange={(color) => setFormData(prev => ({ ...prev, cardColor: color }))}
                noneLabel={tt('form.cardColorNone', 'None')}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                {tt('form.description', 'Description')}
              </label>
              <textarea
                value={safeStr(formData.description)}
                onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
                className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm resize-none"
                placeholder={tt('form.descriptionPlaceholder', 'Goal, context...')}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                {tt('form.steps', 'Steps')} ({steps.length})
              </label>
              <div className="space-y-2 mb-3">
                {steps.length === 0 && (
                  <p className="text-sm text-gray-400 dark:text-gray-500 italic py-2">{tt('form.noSteps', 'No steps yet.')}</p>
                )}
                {steps.map(step => renderStepRow(step, true, null, formData.dueDate))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newStepTitle}
                  onChange={e => setNewStepTitle(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddStep(); } }}
                  placeholder={tt('form.addStepPlaceholder', 'Describe the step...')}
                  className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <button
                  onClick={handleAddStep}
                  className="px-3 py-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-xl hover:bg-emerald-200 dark:hover:bg-emerald-900/60 transition-colors"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                {tt('form.notes', 'Notes')}
              </label>
              <textarea
                value={safeStr(formData.notes)}
                onChange={e => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                rows={3}
                className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm resize-none"
                placeholder={tt('form.notesPlaceholder', 'Any additional notes...')}
              />
            </div>

            <div className={`flex gap-3 pt-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <button
                onClick={handleSave}
                className="flex-1 bg-emerald-700 text-white py-2.5 rounded-xl font-semibold hover:bg-emerald-800 transition-colors text-sm"
              >
                {tt('form.save', 'Save Changes')}
              </button>
              <button
                onClick={() => { setIsEditing(false); if (!selectedTask) setSelectedId(null); }}
                className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-sm"
              >
                {tt('form.cancel', 'Cancel')}
              </button>
            </div>
          </div>
          </div>
        </div>
      );
    }

    if (!selectedTask) {
      return (
        <div className="flex-1 flex items-center justify-center text-center p-6">
          <div>
            <ClipboardList className="mx-auto text-gray-300 mb-3" size={48} />
            <p className="text-gray-400 dark:text-gray-500">{tt('list.selectTask', 'Select a task from the list')}</p>
          </div>
        </div>
      );
    }

    const task = selectedTask;
    const steps = Array.isArray(task.steps) ? task.steps : [];
    const prog = getProgress(task);
    const statusDef = STATUSES_TASKS.find(s => s.id === task.status);
    const overdue = isTaskOverdue(task);

    return (
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 custom-scrollbar">
        <div className="flex items-start justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
          <div className="flex-1 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-gray-100 leading-tight">{safeStr(task.name)}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {statusDef && (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusDef.color}`}>
                  {tt(`status.${task.status}`, task.status)}
                </span>
              )}
              {task.priority && (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${PRIORITY_COLORS[task.priority]}`}>
                  {t(`priority.${task.priority}`, task.priority)}
                </span>
              )}
              <TypeBadge type={task.type} tt={tt} />
              {(() => {
                const priority = scoreTask(task, { tiers: effortTiers });
                return (
                  <>
                    <PriorityBadge priority={priority} tt={tt} />
                    <span className="text-xs px-2 py-0.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400">
                      {tt('form.impact', 'Impact')}: {tt(`impact.${priority.impact}`, priority.impact)}
                    </span>
                    <EffortChip
                      effort={task.effort?.value ? task.effort : task.duration}
                      tt={tt}
                      tiers={effortTiers}
                    />
                    {priority.urgency && (
                      <span className="text-xs px-2 py-0.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400">
                        {tt(`urgency.${priority.urgency}`, priority.urgency)}
                      </span>
                    )}
                  </>
                );
              })()}
              {task.dueDate && (
                <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${overdue ? 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 font-bold' : 'text-gray-500 dark:text-gray-400'}`}>
                  {overdue ? <AlertCircle size={11} /> : <Calendar size={11} />}
                  {formatDueDateTime(task.dueDate, task.dueTime, lang, formatDate)}
                  {overdue && ` · ${tt('overdue', 'Overdue')}`}
                </span>
              )}
              {task.routine?.enabled && (
                <span className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400">
                  <Repeat size={11} />
                  {tt('routine.badge', 'Routine')}
                </span>
              )}
              {task.reminder?.enabled && (
                <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                  <Bell size={11} />
                  {isReminderSnoozed(task.reminder)
                    ? tt('reminder.snoozedBadge', 'Snoozed')
                    : tt('reminder.badge', 'Reminder')}
                </span>
              )}
              {task.routine?.enabled && task.routine?.endDate && (
                <span className="flex items-center gap-1 text-xs text-violet-500 dark:text-violet-400">
                  <Repeat size={11} />
                  {tt('routine.until', 'Until')} {formatDate(task.routine.endDate, lang)}
                </span>
              )}
            </div>
            {(task.labelIds || []).length > 0 && (
              <div className="mt-2">
                <LabelChipsReadOnly labels={labels} labelIds={task.labelIds} size="sm" />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => openEditForm(task)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-sm font-medium"
            >
              <Edit2 size={13} />
              {tt('detail.editDetails', 'Edit')}
            </button>
            <button
              onClick={() => handleDelete(task.id)}
              className="p-1.5 text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {task.description && (
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4 whitespace-pre-wrap">{safeStr(task.description)}</p>
        )}

        {task.reminder?.enabled && (
          <div className="mb-4 p-3 rounded-xl border border-amber-100 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-900/20">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 uppercase tracking-wide mb-2">
              {tt('reminder.snoozeTitle', 'Reminder')}
            </p>
            <div className="flex flex-wrap gap-2">
              {SNOOZE_MINUTES.map(minutes => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => handleSnoozeReminder(task.id, minutes)}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-white dark:bg-gray-800 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
                >
                  {tt(`reminder.snooze${minutes}`, `${minutes} min`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {prog && (
          <div className="mb-4">
            {renderProgressBar(task)}
          </div>
        )}

        <div className="mb-4">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
            {tt('form.steps', 'Steps')} ({steps.length})
          </h3>
          {steps.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-500 italic py-2">{tt('detail.noSteps', 'No steps. Click "Edit Details" to add.')}</p>
          ) : (
            <div className="space-y-2">
              {steps.map(step => renderStepRow(step, false, task.id))}
            </div>
          )}
        </div>

        {task.notes && (
          <div>
            <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">{tt('detail.notes', 'Notes')}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-900 rounded-xl p-3">{safeStr(task.notes)}</p>
          </div>
        )}
      </div>
    );
  };

  const renderList = () => {
    const visible = filteredTasks.slice(0, visibleCount);
    const remaining = filteredTasks.length - visible.length;
    const showDetailOnMobile = selectedId || isEditing;

    return (
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className={`w-full md:w-72 shrink-0 flex flex-col border-gray-200 dark:border-gray-700 ${isRTL ? 'border-l' : 'border-r'} bg-white dark:bg-gray-800 ${showDetailOnMobile ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-2 sm:p-3 border-b border-gray-100 dark:border-gray-700 space-y-2">
            <div className="relative">
              <Search size={14} className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500`} />
              <input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={tt('list.searchPlaceholder', 'Search tasks...')}
                className={`w-full border border-gray-200 dark:border-gray-700 rounded-lg py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-600 dark:text-gray-300 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="all">{tt('list.allStatuses', 'All Statuses')}</option>
              {STATUSES_TASKS.map(s => (
                <option key={s.id} value={s.id}>{tt(`status.${s.id}`, s.id)}</option>
              ))}
            </select>
            {labels.length > 0 && (
              <select
                value={labelFilter}
                onChange={e => setLabelFilter(e.target.value)}
                className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-600 dark:text-gray-300 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="all">{tt('list.allLabels', 'All Labels')}</option>
                {labels.map(l => (
                  <option key={l.id} value={l.id}>{l.text}</option>
                ))}
              </select>
            )}
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-600 dark:text-gray-300 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="all">{tt('list.allTypes', 'All Types')}</option>
              <option value="untyped">{tt('type.untyped', 'No type')}</option>
              {TASK_TYPES.map(type => (
                <option key={type} value={type}>{tt(`type.${type}`, type)}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {visible.length === 0 ? (
              <div className="p-4 text-center text-gray-400 dark:text-gray-500 text-sm">
                {tasks.length === 0 ? tt('list.noTasks', 'No tasks yet.') : tt('list.noResults', 'No results found.')}
              </div>
            ) : (
              <>
                {visible.map(task => {
                  const prog = getProgress(task);
                  const statusDef = STATUSES_TASKS.find(s => s.id === task.status);
                  const isSelected = selectedId === task.id;
                  const overdue = isTaskOverdue(task);
                  const priority = scoreTask(task, { tiers: effortTiers });
                  return (
                    <button
                      key={task.id}
                      onClick={() => { setSelectedId(task.id); setIsEditing(false); }}
                      style={task.cardColor ? { backgroundColor: task.cardColor } : undefined}
                      className={`w-full text-left px-3 sm:px-4 py-3 min-h-[52px] border-b border-gray-50 transition-colors ${isRTL ? 'border-r-4' : 'border-l-4'} ${getBandStyle(priority.band).stripe} ${task.cardColor ? '' : 'hover:bg-emerald-50 dark:hover:bg-emerald-900/30 active:bg-emerald-100 dark:active:bg-emerald-900/50'} ${isSelected ? 'ring-2 ring-inset ring-emerald-500' : ''} ${isSelected && !task.cardColor ? 'bg-emerald-50 dark:bg-emerald-900/20' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-gray-800 dark:text-gray-100 text-xs sm:text-sm truncate flex-1">{safeStr(task.name)}</p>
                        <PriorityBadge priority={priority} tt={tt} />
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {statusDef && (
                          <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${statusDef.color}`}>
                            {tt(`status.${task.status}`, task.status)}
                          </span>
                        )}
                        <TypeBadge type={task.type} tt={tt} />
                        {overdue && (
                          <span className="flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded border font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
                            <AlertCircle size={10} />
                            {tt('overdue', 'Overdue')}
                          </span>
                        )}
                        {prog && (
                          <span className="text-xs text-gray-400 dark:text-gray-500">{prog.done}/{prog.total}</span>
                        )}
                      </div>
                      {(() => {
                        const taskLabelIds = [...new Set([
                          ...(task.labelIds || []),
                          ...(task.steps || []).flatMap(s => s.labelIds || []),
                        ])];
                        return taskLabelIds.length > 0 ? (
                          <div className="mt-1.5">
                            <LabelChipsReadOnly labels={labels} labelIds={taskLabelIds} />
                          </div>
                        ) : null;
                      })()}
                    </button>
                  );
                })}
                {remaining > 0 && (
                  <button
                    onClick={() => setVisibleCount(v => v + 25)}
                    className="w-full py-3 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors font-medium"
                  >
                    {tt('list.loadMore', 'Load more')} ({remaining} {tt('list.remaining', 'remaining')})
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <div className={`flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-slate-900 ${!showDetailOnMobile ? 'hidden md:flex' : 'flex'}`}>
          {showDetailOnMobile && (
            <div className="md:hidden sticky top-0 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm p-2.5 border-b border-gray-200 dark:border-gray-700 z-10 shrink-0">
              <button
                type="button"
                onClick={() => { setSelectedId(null); setIsEditing(false); }}
                className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm"
              >
                <BackArrow size={18} /> {tt('list.backToList', 'Back to List')}
              </button>
            </div>
          )}
          {renderDetailPanel()}
        </div>
      </div>
    );
  };

  const renderStats = () => (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-50 dark:bg-slate-900 min-h-0 custom-scrollbar">
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
          <BarChart2 className="text-emerald-600 dark:text-emerald-400" /> {tt('stats.title', 'Statistics')}
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: tt('stats.total', 'Tasks'), value: stats.total, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: tt('stats.active', 'Active'), value: stats.active, color: 'text-blue-600 dark:text-blue-400' },
            { label: tt('stats.completed', 'Completed'), value: stats.completed, color: 'text-green-600 dark:text-green-400' },
            { label: tt('stats.doneSteps', 'Steps Done'), value: `${stats.doneSteps}/${stats.totalSteps}`, color: 'text-purple-600 dark:text-purple-400' },
          ].map(card => (
            <div key={card.label} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-3 sm:p-5 text-center">
              <div className={`text-2xl sm:text-3xl font-black mb-1 ${card.color}`}>{card.value}</div>
              <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium">{card.label}</div>
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-5">
          <h3 className="font-bold text-gray-800 dark:text-gray-100 mb-4">{tt('stats.byStatus', 'By Status')}</h3>
          <div className="space-y-3">
            {STATUSES_TASKS.map(s => {
              const count = stats.byStatus[s.id] || 0;
              const pct = stats.total === 0 ? 0 : Math.round((count / stats.total) * 100);
              return (
                <div key={s.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className={`px-2 py-0.5 rounded-md text-xs font-bold border ${s.color}`}>
                      {tt(`status.${s.id}`, s.id)}
                    </span>
                    <span className="text-gray-600 dark:text-gray-300 font-semibold">{count}</span>
                  </div>
                  <div className="h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-5">
          <h3 className="font-bold text-gray-800 dark:text-gray-100 mb-4">{tt('stats.byLabel', 'By Label')}</h3>
          {labels.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-500 italic">{tt('form.noLabels', 'No labels yet.')}</p>
          ) : (
            <div className="space-y-3">
              {labels.map(l => {
                const count = stats.byLabel[l.id] || 0;
                const pct = stats.total === 0 ? 0 : Math.round((count / stats.total) * 100);
                return (
                  <div key={l.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-semibold"
                        style={{ backgroundColor: l.color, color: readableTextColor(l.color) }}
                      >
                        {l.text}
                      </span>
                      <span className="text-gray-600 dark:text-gray-300 font-semibold">{count}</span>
                    </div>
                    <div className="h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: l.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {stats.total > 0 && stats.totalSteps > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-5">
            <h3 className="font-bold text-gray-800 dark:text-gray-100 mb-3">{tt('stats.doneSteps', 'Steps Done')}</h3>
            <div className="flex items-center gap-4">
              <div className="text-4xl font-black text-emerald-600 dark:text-emerald-400">
                {stats.totalSteps === 0 ? 0 : Math.round((stats.doneSteps / stats.totalSteps) * 100)}%
              </div>
              <div className="flex-1">
                <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${stats.totalSteps === 0 ? 0 : Math.round((stats.doneSteps / stats.totalSteps) * 100)}%` }}
                  />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{stats.doneSteps} / {stats.totalSteps} {tt('form.steps', 'steps')}</p>
              </div>
            </div>
          </div>
        )}

        <AppFooter t={t} />
      </div>
    </div>
  );

  const renderTimeline = () => (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-50 dark:bg-slate-900 min-h-0 custom-scrollbar">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-8 flex items-center gap-2">
          <Activity className="text-emerald-600 dark:text-emerald-400" /> {t('timeline.title')}
        </h2>
        {timelineEvents.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-gray-400 mt-10">{t('timeline.empty')}</div>
        ) : (
          <div className={`relative ${timelineBorder} border-emerald-200 dark:border-emerald-800 space-y-8`}>
            {timelineEvents.map((event, index) => (
              <div key={index} className="relative">
                <div className={`absolute ${timelineDot} top-1 w-4 h-4 rounded-full border-4 border-white shadow-sm ${event.overdue ? 'bg-red-500' : event.isStep ? 'bg-blue-400' : 'bg-emerald-500'}`} />
                <button
                  type="button"
                  onClick={() => navigateTo('list', event.parentId)}
                  className={`w-full text-left bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm border hover:shadow-md transition-shadow ${event.overdue ? 'border-red-200 dark:border-red-800' : 'border-gray-100 dark:border-gray-700'}`}
                >
                  <div className="flex justify-between items-start mb-2 gap-2">
                    <span className={`px-2 py-1 text-xs font-bold rounded-md ${event.isStep ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200' : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200'}`}>
                      {event.isStep ? tt('timeline.step', 'Step') : tt('timeline.dueDate', 'Due date')}
                    </span>
                    <span className="text-sm text-gray-500 dark:text-gray-400 font-medium bg-gray-50 dark:bg-gray-900 px-2 py-1 rounded shrink-0">
                      {formatDate(event.date, lang)}
                    </span>
                  </div>
                  <h3 className="font-bold text-lg text-gray-800 dark:text-gray-100 mb-0.5">{event.taskName}</h3>
                  {event.isStep ? (
                    <p className="text-sm text-gray-600 dark:text-gray-300">{event.stepTitle}</p>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">{tt(`status.${event.status}`, event.status)}</p>
                  )}
                  {event.overdue && (
                    <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-lg">
                      <AlertCircle size={13} />
                      {tt('timeline.stepOverdue', 'Step date is after task due date!')}
                    </div>
                  )}
                  {!event.isStep && event.notes && (
                    <p className="text-gray-600 dark:text-gray-300 text-sm mt-2 whitespace-pre-wrap line-clamp-3">{event.notes}</p>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        <AppFooter t={t} />
      </div>
    </div>
  );

  const TABS = [
    { id: 'board', icon: Layout, label: t('tabs.board', 'Board') },
    { id: 'list', icon: List, label: t('tabs.list', 'List & Edit') },
    { id: 'priority', icon: Zap, label: t('tabs.priority', 'Priority') },
    { id: 'type', icon: Tag, label: t('tabs.type', 'By Type') },
    { id: 'timeline', icon: Activity, label: t('tabs.timeline', 'Timeline') },
    { id: 'calendar', icon: Calendar, label: t('tabs.calendar', 'Calendar') },
    { id: 'stats', icon: BarChart2, label: t('tabs.stats', 'Statistics') },
  ];

  return (
    <div className="flex flex-col h-dvh bg-white dark:bg-gray-800" dir={isRTL ? 'rtl' : 'ltr'}>
      <UpdateBanner />
      {/* Header */}
      <header className={`bg-gradient-to-r ${isRTL ? 'from-emerald-700 to-green-600' : 'from-green-600 to-emerald-700'} text-white shadow-md flex-shrink-0`}>
        <div className="px-3 sm:px-6 py-3 sm:py-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
              <div className="bg-white/20 p-1.5 sm:p-2 rounded-lg backdrop-blur-sm shrink-0">
                <AppBrandMark size={24} className="sm:w-7 sm:h-7" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-xl font-bold tracking-tight leading-tight">
                  {tt('header.title', 'Task Manager')}
                  {tasks.length > 0 && (
                    <span className={`text-xs px-2 py-0.5 rounded-full flex items-center gap-1 transition-all ${isSaved ? 'bg-green-500/20 text-green-100' : 'bg-yellow-500/50 text-yellow-50'}`}>
                      {isSaved ? <CheckCircle size={12} /> : <Clock size={12} />}
                      {isSaved ? tt('header.savedInBrowser', 'Saved') : tt('header.saving', 'Saving...')}
                    </span>
                  )}
                </h1>
                <p className="text-green-100 text-xs sm:text-sm truncate hidden sm:block">{tt('header.subtitle', 'Manage your tasks and track progress')}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
            <button onClick={openNewForm} className="flex items-center gap-1.5 bg-white dark:bg-gray-800 text-emerald-700 dark:text-emerald-300 hover:bg-green-50 dark:hover:bg-green-900/30 active:bg-green-100 dark:active:bg-green-900/50 px-2 sm:px-4 py-2 rounded-lg font-bold shadow-sm transition-colors text-xs sm:text-sm min-h-[44px] touch-manipulation">
              <Plus size={16} className="shrink-0" />
              <span className="shrink-0">{tt('header.addTask', 'Add Task')}</span>
            </button>

            {!cloudConfigured ? null : !authResolved ? (
              // A restorable session was detected but Drive hasn't
              // confirmed it yet — show a neutral placeholder rather than
              // "Connect Drive", which would wrongly invite the user to work
              // as if signed out right before the real session resolves.
              <span
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-bold bg-white/10 border border-white/20 text-green-100/70 min-h-[44px]"
                aria-live="polite"
              >
                <Cloud size={16} className="shrink-0 animate-pulse" />
                <span className="hidden sm:inline shrink-0">{t('header.checkingSession', 'Checking…')}</span>
              </span>
            ) : user ? (
              <>
                <button
                  onClick={handleSignOut}
                  title={user.email}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-bold transition-colors border min-h-[44px] touch-manipulation ${syncing ? 'bg-yellow-500/20 border-yellow-400/30 text-yellow-100' : 'bg-green-500/20 border-green-400/30 text-green-100 hover:bg-red-500/20 hover:border-red-400/30 hover:text-red-100'}`}
                >
                  <Cloud size={16} className={syncing ? 'animate-pulse' : ''} />
                  <span className="hidden sm:inline shrink-0 max-w-[5rem] truncate sm:max-w-none">{syncing ? t('header.driveSyncing') : user.displayName?.split(' ')[0] || t('header.driveOn')}</span>
                </button>
                <button
                  onClick={syncNow}
                  disabled={syncing}
                  title={t('header.syncNow')}
                  className="hidden md:flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-bold bg-white/10 hover:bg-white/20 border border-white/20 text-blue-100 transition-colors min-h-[44px] touch-manipulation disabled:opacity-50"
                >
                  <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
                  <span className="shrink-0">{t('header.syncNow')}</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => signInWithGoogle()
                  .then((u) => { if (!u) return; })
                  .catch((e) => {
                    console.error('Google sign-in failed:', e);
                    alert(formatSignInError(e));
                  })}
                title={t('header.connectDriveTooltip')}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-bold bg-white/10 hover:bg-white/20 border border-white/20 text-green-100 transition-colors min-h-[44px] touch-manipulation"
              >
                <CloudOff size={16} className="shrink-0" /> <span className="hidden sm:inline shrink-0 max-w-[5rem] truncate sm:max-w-none">{t('header.connectDrive')}</span>
              </button>
            )}

            {onModeChange && (
              <div className="hidden md:block">
                <ModeDropdown currentMode={MODE} onModeChange={onModeChange} isRTL={isRTL} />
              </div>
            )}

            {canInstall && (
              <button
                type="button"
                onClick={() => runInstall(t)}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs sm:text-sm font-bold bg-white dark:bg-gray-800 text-emerald-700 dark:text-emerald-300 shadow-sm min-h-[40px] transition-colors hover:bg-green-50 dark:hover:bg-green-900/30 active:bg-green-100 dark:active:bg-green-900/50 shrink-0"
                title={t('header.installApp')}
              >
                <Smartphone size={16} className="shrink-0" />
                <span className="shrink-0 max-w-[5rem] truncate sm:max-w-none">{t('header.installApp')}</span>
              </button>
            )}

            {/* Desktop controls */}
            <LanguageSwitcher accentClassName="text-green-100" />
            <ThemeToggle accentClassName="text-green-100" />

            <div className="hidden md:flex bg-white/10 rounded-lg p-1">
              <button onClick={handleExport} title={t('header.downloadTooltip')} className="p-2 bg-green-500/20 hover:bg-green-500/40 rounded text-white transition-colors border border-green-400/30">
                <Download size={18} />
              </button>
              <button onClick={handleExportCsv} title={t('header.downloadCsvTooltip', 'Download as CSV (for spreadsheets)')} className="p-2 hover:bg-white/20 rounded text-white transition-colors">
                <FileSpreadsheet size={18} />
              </button>
              <label className="p-2 hover:bg-white/20 rounded text-white transition-colors cursor-pointer" title={t('header.uploadTooltip')}>
                <Upload size={18} />
                <input ref={fileInputRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
              </label>
              <button
                type="button"
                data-testid="open-templates"
                aria-label={t('templates.titleTasks', 'Task Planning Prompts')}
                onClick={() => setShowTemplates(true)}
                title={t('templates.titleTasks', 'Task Planning Prompts')}
                className="p-2 hover:bg-white/20 rounded text-white transition-colors"
              >
                📚
              </button>
              <button
                onClick={() => setShowGoalsFinder(true)}
                title={t('ai.goalsAndTasks', 'Goals & Tasks')}
                className="p-2 hover:bg-white/20 rounded text-white transition-colors"
              >
                🎯
              </button>
              <button
                onClick={() => setShowAISettings(true)}
                title={t('header.aiSettings', 'AI Settings')}
                className="p-2 hover:bg-white/20 rounded text-white transition-colors"
              >
                <Settings size={18} />
              </button>
              <button
                type="button"
                onClick={() => setShowTasksWelcome(true)}
                title={tt('board.viewTutorial', 'View welcome')}
                className="p-2 hover:bg-white/20 rounded text-white transition-colors"
              >
                💡
              </button>
            </div>

            {/* Mobile overflow menu */}
            <div className="md:hidden relative">
              <button
                onClick={() => setMobileMenuOpen(o => !o)}
                className="p-2 bg-white/10 hover:bg-white/20 active:bg-white/30 rounded-lg text-white transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <MoreVertical size={20} />
              </button>
              {mobileMenuOpen && (
                <MobileOverflowMenu isRTL={isRTL} onClose={() => setMobileMenuOpen(false)}>
                  <LanguageSwitcher variant="mobile" onSelect={() => setMobileMenuOpen(false)} />
                  <ThemeToggle variant="mobile" />
                  {user && (
                    <button onClick={() => { syncNow(); setMobileMenuOpen(false); }} disabled={syncing} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700 disabled:opacity-50">
                      <RefreshCw size={16} className={`text-blue-500 dark:text-blue-400 ${syncing ? 'animate-spin' : ''}`} /> {t('header.syncNow')}
                    </button>
                  )}
                  <button onClick={() => { handleExport(); setMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700">
                    <Download size={16} className="text-green-600 dark:text-green-400" /> {t('header.downloadTooltip')}
                  </button>
                  <button onClick={() => { handleExportCsv(); setMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700">
                    <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400" /> {t('header.downloadCsvTooltip', 'Download as CSV (for spreadsheets)')}
                  </button>
                  <label className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700 cursor-pointer">
                    <Upload size={16} className="text-blue-600 dark:text-blue-400" /> {t('header.uploadTooltip')}
                    <input type="file" accept=".json" onChange={e => { handleImport(e); setMobileMenuOpen(false); }} className="hidden" />
                  </label>
                  <button type="button" data-testid="open-templates" onClick={() => { setShowTemplates(true); setMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700">
                    <span>📚</span> {t('templates.titleTasks', 'Task Planning Prompts')}
                  </button>
                  <button onClick={() => { setShowGoalsFinder(true); setMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700">
                    <span>🎯</span> {t('ai.goalsAndTasks', 'Goals & Tasks')}
                  </button>
                  <button onClick={() => { setShowAISettings(true); setMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700">
                    <Settings size={16} className="text-gray-500 dark:text-gray-400" /> {t('header.aiSettings', 'AI Settings')}
                  </button>
                  <button onClick={() => { setShowTasksWelcome(true); setMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-700">
                    <span>💡</span> {tt('board.viewTutorial', 'View welcome')}
                  </button>
                  {canInstall && (
                    <button
                      type="button"
                      onClick={() => { runInstall(t); setMobileMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 active:bg-emerald-100 dark:active:bg-emerald-900/50 border-t border-gray-100 dark:border-gray-700"
                    >
                      <Smartphone size={16} className="text-emerald-600 dark:text-emerald-400" /> {t('header.installApp')}
                    </button>
                  )}
                </MobileOverflowMenu>
              )}
            </div>
          </div>
          </div>

          {onModeChange && (
            <div className="md:hidden">
              <ModeDropdown currentMode={MODE} onModeChange={onModeChange} isRTL={isRTL} />
            </div>
          )}
        </div>

        {/* Tab bar */}
        <div className="flex px-2 sm:px-6 gap-0.5 sm:gap-1 mt-2 overflow-x-auto scrollbar-none">
          {TABS.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigateTo(id)}
              className={`px-2 sm:px-4 py-1.5 sm:py-2.5 rounded-t-lg font-medium flex items-center gap-0.5 sm:gap-2 transition-colors whitespace-nowrap flex-shrink-0 text-[10px] sm:text-sm min-h-[34px] sm:min-h-[44px] touch-manipulation ${activeTab === id ? 'bg-gray-50 dark:bg-gray-900 text-emerald-800 dark:text-emerald-200' : 'bg-white/10 text-green-100 hover:bg-white/20 active:bg-white/25'}`}
            >
              <span className="hidden sm:inline-flex shrink-0"><Icon size={15} /></span>
              <span className="shrink-0">{label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeTab === 'board' && renderBoard()}
        {activeTab === 'list' && renderList()}
        {activeTab === 'priority' && (
          <PriorityView
            tasks={tasks}
            labels={labels}
            tiers={effortTiers}
            onTiersChange={handleEffortTiersChange}
            onOpenTask={(id) => navigateTo('list', id)}
            isRTL={isRTL}
          />
        )}
        {activeTab === 'type' && (
          <TypeView
            tasks={tasks}
            labels={labels}
            tiers={effortTiers}
            onOpenTask={(id) => navigateTo('list', id)}
            isRTL={isRTL}
          />
        )}
        {activeTab === 'timeline' && renderTimeline()}
        {activeTab === 'stats' && renderStats()}
        {activeTab === 'calendar' && (
          <div className="flex-1 overflow-auto calendar-page min-h-0">
            <CalendarView
              events={calendarEvents}
              legendTypes={['task', 'step']}
              isRTL={isRTL}
              onEventClick={ev => { navigateTo('list', ev.parentId); }}
            />
            <AppFooter t={t} />
          </div>
        )}
      </div>

      {/* Toast */}
      {toastMessage && (
        <div role="status" aria-live="polite" className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-5 py-2.5 rounded-xl shadow-xl text-sm font-medium z-50 animate-fade-in">
          {toastMessage}
        </div>
      )}

      {reminderPrompt && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[min(100%,24rem)] bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-950 px-4 py-3 rounded-xl shadow-xl z-50">
          <p className="text-sm font-semibold mb-1">{reminderPrompt.name}</p>
          <p className="text-xs text-amber-800 dark:text-amber-200 mb-3">{tt('reminder.prompt', 'Snooze this reminder?')}</p>
          <div className="flex flex-wrap gap-2">
            {SNOOZE_MINUTES.map(minutes => (
              <button
                key={minutes}
                type="button"
                onClick={() => handleSnoozeReminder(reminderPrompt.taskId, minutes)}
                className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50"
              >
                {tt(`reminder.snooze${minutes}`, `${minutes} min`)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setReminderPrompt(null)}
              className="px-2.5 py-1 text-xs font-bold rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
            >
              {tt('reminder.dismiss', 'Dismiss')}
            </button>
          </div>
        </div>
      )}

      {showExitConfirm && (
        <ExitConfirmDialog t={t} onStay={() => setShowExitConfirm(false)} onLeave={leaveApp} />
      )}

      {showTasksWelcome && (
        <Onboarding
          t={t}
          i18n={i18n}
          isRTL={isRTL}
          isTasks={true}
          onClose={() => setShowTasksWelcome(false)}
          openNewForm={() => { setShowTasksWelcome(false); openNewForm(); }}
          openAISettings={() => { setShowTasksWelcome(false); setShowAISettings(true); }}
        />
      )}

      {showAISettings && (
        <APIKeySettings
          t={t}
          language={lang}
          onClose={() => setShowAISettings(false)}
          currentMode={MODE}
          onModeChange={onModeChange}
          onDeleteSyncedData={user ? handleDeleteSyncedData : undefined}
        />
      )}

      {showTemplates && (
        <TemplateLibrary
          t={t}
          libraryMode="tasks"
          onClose={() => setShowTemplates(false)}
          onStartSimulation={handleStartSimulation}
        />
      )}

      {chatOpen && !simulationData && (
        <ChatModal
          key={`task-chat-${selectedTask?.id || 'general'}`}
          t={t}
          variant="tasks"
          task={selectedTask}
          language={lang}
          sessionKey={`task-chat-${selectedTask?.id || 'general'}`}
          onClose={() => setChatOpen(false)}
          onOpenSettings={() => { setChatOpen(false); setShowAISettings(true); }}
          onSaveToTask={selectedTask ? handleSaveToTask : null}
        />
      )}

      {simulationData && (
        <ChatModal
          key={`task-sim-${simulationData.title}`}
          t={t}
          variant="tasks"
          task={selectedTask}
          language={lang}
          sessionKey={simulationData.title}
          systemPromptOverride={simulationData.systemPrompt}
          simulationTitle={simulationData.title}
          autoStart={true}
          onClose={() => setSimulationData(null)}
          onOpenSettings={() => setShowAISettings(true)}
          onSaveToTask={selectedTask ? handleSaveToTask : null}
        />
      )}

      {showGoalsFinder && (
        <ChatModal
          key="goals-tasks-finder"
          t={t}
          variant="tasks"
          language={lang}
          sessionKey="goals-tasks-finder"
          systemPromptOverride={getGoalsTasksSystemPrompt(tasks, lang)}
          simulationTitle={t('ai.goalsAndTasks', 'Goals & Tasks')}
          autoStart={true}
          onClose={() => setShowGoalsFinder(false)}
          onOpenSettings={() => { setShowGoalsFinder(false); setShowAISettings(true); }}
        />
      )}

      {!chatOpen && !simulationData && !showGoalsFinder && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          title={t('chat.titleTasks', 'Task Coach')}
          className={`fixed ${isEditing ? 'bottom-20 sm:bottom-24' : 'bottom-4 sm:bottom-6'} end-4 sm:end-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full shadow-lg flex items-center justify-center bg-gradient-to-br from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white hover:scale-110 transition-all`}
        >
          <Sparkles size={20} />
        </button>
      )}
    </div>
  );
}
