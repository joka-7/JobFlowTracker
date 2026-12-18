import {
  Wrench, ShoppingCart, Package, CalendarClock, Trash,
  Phone, Mail, Brush, BookOpen, HelpCircle,
} from 'lucide-react';

/**
 * Fixed action-verb taxonomy for "what kind of task is this" — deliberately
 * distinct from labels (freeform, user-named tags with their own colors).
 * A small closed set means every task is groupable/sortable by kind without
 * everyone having to agree on their own label names for the same handful of
 * everyday actions.
 *
 * `type: ''` means "no type set" — kept apart from `'other'`, which is a
 * deliberate "I looked, and it's something else" choice.
 */
export const TASK_TYPES = [
  'fix', 'buy', 'order', 'arrange', 'throw',
  'call', 'email', 'clean', 'research', 'other',
];

/** Icon per type. Kept here (not in a component file) so every consumer —
 * form picker, board/list badges, the dedicated Type tab — draws from one
 * map without tripping react-refresh's "component files export only
 * components" rule. */
export const TYPE_ICONS = {
  fix: Wrench,
  buy: ShoppingCart,
  order: Package,
  arrange: CalendarClock,
  throw: Trash,
  call: Phone,
  email: Mail,
  clean: Brush,
  research: BookOpen,
  other: HelpCircle,
};

const TYPE_STYLES = {
  fix: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  buy: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  order: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  arrange: 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800',
  throw: 'bg-stone-100 dark:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700',
  call: 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
  email: 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  clean: 'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  research: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  other: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700',
};

export const getTypeStyle = (type) => TYPE_STYLES[type] || TYPE_STYLES.other;

/** The bucket id used for tasks with no type set — sorts/groups last. */
export const UNTYPED = 'untyped';

/** All group ids in display order: every real type, then the untyped bucket. */
export const TYPE_GROUPS = [...TASK_TYPES, UNTYPED];

/** The type a task actually belongs to, defaulting unknown/missing to UNTYPED. */
export function resolveTaskType(task) {
  return TASK_TYPES.includes(task?.type) ? task.type : UNTYPED;
}

/** Bucket tasks by type; every id in TYPE_GROUPS is present, empty arrays included. */
export function groupTasksByType(tasks) {
  const groups = Object.fromEntries(TYPE_GROUPS.map((id) => [id, []]));
  (Array.isArray(tasks) ? tasks : []).forEach((task) => {
    groups[resolveTaskType(task)].push(task);
  });
  return groups;
}

/** Sort tasks so same-type tasks cluster together, in TYPE_GROUPS order. */
export function sortByType(tasks) {
  const rank = (task) => TYPE_GROUPS.indexOf(resolveTaskType(task));
  return [...(tasks || [])].sort((a, b) => {
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return String(a?.id ?? '').localeCompare(String(b?.id ?? ''));
  });
}
