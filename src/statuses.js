import enLocale from './locales/en.json';
import heLocale from './locales/he.json';
import frLocale from './locales/fr.json';

export const STATUSES_JOBSEEKER = [
  { id: 'applied', color: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800' },
  { id: 'hr_call', color: 'bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800' },
  { id: 'initial_manager_interview', color: 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-800 dark:text-cyan-200 border-cyan-200 dark:border-cyan-800' },
  { id: 'tech_interview', color: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800' },
  { id: 'manager_interview', color: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800' },
  { id: 'vp_ceo_interview', color: 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800' },
  { id: 'hr_interview', color: 'bg-pink-100 dark:bg-pink-900/40 text-pink-800 dark:text-pink-200 border-pink-200 dark:border-pink-800' },
  { id: 'home_assignment', color: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800' },
  { id: 'references', color: 'bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-800' },
  { id: 'offer', color: 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800' },
  { id: 'frozen', color: 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 border-gray-200 dark:border-gray-700' },
  { id: 'rejected', color: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800' },
  { id: 'ghosted', color: 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
  { id: 'withdrawn', color: 'bg-stone-100 dark:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-600' },
];

export const STATUSES_RECRUITER = [
  { id: 'applied', color: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800' },
  { id: 'screening', color: 'bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800' },
  { id: 'phone_screen', color: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800' },
  { id: 'technical', color: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800' },
  { id: 'final_interview', color: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800' },
  { id: 'offer_extended', color: 'bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-800' },
  { id: 'offer_accepted', color: 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800' },
  { id: 'rejected', color: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800' },
  { id: 'withdrawn', color: 'bg-stone-100 dark:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-600' },
];

export const getStatuses = (mode) =>
  mode === 'recruiter' ? STATUSES_RECRUITER : STATUSES_JOBSEEKER;

export const JOBSEEKER_TERMINAL_STATUSES = ['rejected', 'ghosted', 'withdrawn', 'offer'];
export const RECRUITER_TERMINAL_STATUSES = ['rejected', 'withdrawn', 'offer_accepted'];

export const getTerminalStatuses = (mode) =>
  mode === 'recruiter' ? RECRUITER_TERMINAL_STATUSES : JOBSEEKER_TERMINAL_STATUSES;

export const getRejectedStatuses = (mode) =>
  mode === 'recruiter' ? ['rejected'] : ['rejected', 'ghosted'];

export const INTERVIEW_TYPE_KEYS = [
  'Intro Call / HR',
  'Initial Manager Interview',
  'Technical Interview',
  'Manager Interview',
  'Home Assignment / Task',
  'VP / CEO Interview',
  'HR Interview',
  'References Check',
  'Salary Offer',
  'Other',
];

/**
 * Map any previously-stored interview type — whether a canonical English key or
 * a translated label saved in an earlier version (he/fr/recruiter wording) —
 * back to the canonical English key so it can be translated and funnel-matched.
 */
const INTERVIEW_TYPE_ALIAS_TO_KEY = (() => {
  const map = {};
  const add = (value, key) => {
    if (typeof value === 'string' && value.trim()) map[value.trim().toLowerCase()] = key;
  };
  for (const key of INTERVIEW_TYPE_KEYS) {
    add(key, key); // canonical key maps to itself
    for (const locale of [enLocale, heLocale, frLocale]) {
      add(locale?.interviewType?.[key], key);
      add(locale?.recruiter?.interviewType?.[key], key);
    }
  }
  return map;
})();

export function normalizeInterviewType(type) {
  if (typeof type !== 'string' || !type.trim()) return type || '';
  return INTERVIEW_TYPE_ALIAS_TO_KEY[type.trim().toLowerCase()] || type;
}

export const RECRUITER_FUNNEL_ORDER = [
  'applied', 'screening', 'phone_screen', 'technical', 'offer_extended',
];

export const JOBSEEKER_FUNNEL_ORDER = [
  'applied', 'hr_call', 'initial_manager_interview', 'tech_interview', 'manager_interview', 'home_assignment', 'vp_ceo_interview', 'hr_interview', 'references', 'offer',
];

/**
 * Funnel stages use the status colour with a slightly stronger border. Only the
 * light-theme border token is touched: a plain replace of "200" would hit the
 * first 200 in the string, which is the dark text colour.
 */
export const toFunnelColor = (color) => color.replace(/\bborder-([a-z]+)-200\b/, 'border-$1-300');

export const getFunnelOrder = (mode) =>
  mode === 'recruiter' ? RECRUITER_FUNNEL_ORDER : JOBSEEKER_FUNNEL_ORDER;

/** Funnel stages that move/show together as one visual group (shared arrows in/out, each keeps its own count). */
export const RECRUITER_FUNNEL_GROUPS = [
  ['applied'], ['screening'], ['phone_screen'], ['technical'], ['offer_extended'],
];

export const JOBSEEKER_FUNNEL_GROUPS = [
  ['applied'],
  ['hr_call', 'initial_manager_interview'],
  ['tech_interview', 'manager_interview', 'home_assignment'],
  ['vp_ceo_interview'],
  ['hr_interview'],
  ['references'],
  ['offer'],
];

export const getFunnelGroups = (mode) =>
  mode === 'recruiter' ? RECRUITER_FUNNEL_GROUPS : JOBSEEKER_FUNNEL_GROUPS;

export const STATUSES_TASKS = [
  { id: 'active', color: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800' },
  { id: 'on_hold', color: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800' },
  { id: 'completed', color: 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800' },
  { id: 'cancelled', color: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700' },
];

export const STEP_STATUSES = ['todo', 'in_progress', 'done', 'blocked'];

export const TASKS_TERMINAL_STATUSES = ['completed', 'cancelled'];

export const getCollectionName = (mode) => {
  if (mode === 'recruiter') return 'candidates';
  if (mode === 'tasks') return 'tasks';
  return 'companies';
};

export const getStorageKey = (mode) =>
  `jobTrackerAppV2Data_${mode}`;

const JOBSEEKER_ONLY_STATUSES = new Set([
  'hr_call', 'initial_manager_interview', 'tech_interview', 'manager_interview', 'vp_ceo_interview',
  'hr_interview', 'home_assignment', 'references', 'frozen', 'ghosted', 'offer',
]);

const RECRUITER_ONLY_STATUSES = new Set([
  'screening', 'phone_screen', 'technical', 'final_interview',
  'offer_extended', 'offer_accepted',
]);

const TASK_ONLY_STATUSES = new Set(['active', 'on_hold', 'completed', 'cancelled']);

const SHARED_PIPELINE_STATUSES = new Set(['applied', 'rejected', 'withdrawn']);

const looksLikeRecruiterRecord = (item) => Boolean(
  item.linkedinCandidate || item.source || item.expectedSalary || item.currentRole,
);

const looksLikeJobseekerRecord = (item) => Boolean(
  item.linkedinCompany || item.website || item.description || item.products ||
  item.linkedinHR || (Array.isArray(item.homeworks) && item.homeworks.length > 0),
);

/** Hide job-search rows that bled into recruiter storage (e.g. shared "applied" status). */
export function filterItemsForMode(items, mode) {
  if (!Array.isArray(items)) return [];

  if (mode === 'tasks') {
    return items.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      if (Array.isArray(item.steps)) return true;
      if (Array.isArray(item.interviews) || item.linkedinCompany || item.linkedinCandidate) {
        return false;
      }
      return !item.status || TASK_ONLY_STATUSES.has(item.status);
    });
  }

  return items.filter((item) => {
    if (!item || typeof item !== 'object') return false;
    const status = item.status;
    const jobseekerShape = looksLikeJobseekerRecord(item);
    const recruiterShape = looksLikeRecruiterRecord(item);

    // An explicit mode stamp (added when the record was saved or loaded from a
    // mode-scoped source) is authoritative — no need to guess from field shape.
    // Un-stamped records (legacy data, or a JSON import from the other mode)
    // fall back to the shape heuristic below.
    if (item.mode === 'jobseeker' || item.mode === 'recruiter') {
      return item.mode === mode;
    }

    if (mode === 'recruiter') {
      if (JOBSEEKER_ONLY_STATUSES.has(status)) return false;
      if (jobseekerShape && !recruiterShape) return false;
      if (RECRUITER_ONLY_STATUSES.has(status)) return true;
      // applied / rejected / withdrawn exist in both modes — require recruiter fields
      if (SHARED_PIPELINE_STATUSES.has(status)) return recruiterShape;
      return recruiterShape;
    }

    if (RECRUITER_ONLY_STATUSES.has(status)) return false;
    if (recruiterShape && !jobseekerShape) return false;
    if (JOBSEEKER_ONLY_STATUSES.has(status)) return true;
    if (SHARED_PIPELINE_STATUSES.has(status)) return jobseekerShape || !recruiterShape;
    return jobseekerShape || !recruiterShape;
  });
}

export function resolveInitialAppMode() {
  const stored = localStorage.getItem('appMode');
  if (stored === 'jobseeker' || stored === 'recruiter' || stored === 'tasks') return stored;

  const legacyKeys = ['jobTrackerAppV2Data', 'jobTrackerV3Data', 'jobTrackerData'];
  for (const key of legacyKeys) {
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          localStorage.setItem('appMode', 'jobseeker');
          if (!localStorage.getItem(getStorageKey('jobseeker'))) {
            localStorage.setItem(getStorageKey('jobseeker'), saved);
          }
          return 'jobseeker';
        }
      } catch { /* ignore */ }
    }
  }
  return null;
}
