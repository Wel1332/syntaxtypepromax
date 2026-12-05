// The teacher dashboard's filters (SRS T4.1): a class, or every student, and
// a range of days, either end open. Values are kept as the inputs hold them:
// the class id as a string, days as YYYY-MM-DD.

export const NO_FILTERS = Object.freeze({ classId: '', from: '', to: '' });

export const START_AFTER_END = 'The start date is after the end date.';

export const CSV_EXPORTS = [
    {
        key: 'students',
        label: 'Export Students CSV',
        path: '/api/analytics/students.csv',
        base: 'students_analytics',
        extension: 'csv',
        classOnly: true,
        about: "Each student's profile and all-time totals. Follows the class, not the dates.",
    },
    {
        key: 'progress',
        label: 'Export Progress CSV',
        path: '/api/analytics/progress.csv',
        base: 'progress_pre_post',
        extension: 'csv',
        about: "Each student's best Pre-Test and Post-Test in each game",
    },
    {
        key: 'sessions',
        label: 'Export Sessions CSV',
        path: '/api/analytics/sessions.csv',
        base: 'sessions',
        extension: 'csv',
        about: 'Every Pre-Test, Practice round and Post-Test, one row per session',
    },
    {
        key: 'drills',
        label: 'Export Drills CSV',
        path: '/api/analytics/drills.csv',
        base: 'drills',
        extension: 'csv',
        about: 'Every item a session showed: cleared or not, the time, the misses and the kind of error',
    },
    {
        key: 'translation',
        label: 'Export Translation Answers CSV',
        path: '/api/analytics/translation-items.csv',
        base: 'translation_answers',
        extension: 'csv',
        about: 'Every Translation Terminal prompt shown: what the student typed, the result, the time and the first wrong token',
    },
];

export const PDF_REPORT = {
    key: 'report',
    label: 'Download PDF Report',
    path: '/api/analytics/report.pdf',
    base: 'syntaxtype_report',
    extension: 'pdf',
    about: 'Progress, sessions, missed bugs and each student, for the class and dates picked',
};

export function datesError({ from, to }) {
    return from && to && from > to ? START_AFTER_END : null;
}

export function isFiltered({ classId, from, to }) {
    return Boolean(classId || from || to);
}

export function analyticsQuery({ classId, from, to }, { classOnly = false } = {}) {
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (!classOnly && from) params.set('from', from);
    if (!classOnly && to) params.set('to', to);
    const query = params.toString();
    return query ? `?${query}` : '';
}

const slug = (text) =>
    (text || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40)
        .replace(/-+$/, '');

function daysPart({ from, to }) {
    if (from && to) return `${from}_to_${to}`;
    if (from) return `from_${from}`;
    if (to) return `to_${to}`;
    return null;
}

/** sessions_section-a_2026-09-01_to_2026-09-30.csv: what the file holds, from its name. */
export function exportFileName(item, filters, className) {
    const parts = [item.base];
    if (filters.classId) parts.push(slug(className) || `class-${filters.classId}`);
    if (!item.classOnly) parts.push(daysPart(filters));
    return `${parts.filter(Boolean).join('_')}.${item.extension}`;
}
