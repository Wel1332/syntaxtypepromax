import {
    CSV_EXPORTS,
    NO_FILTERS,
    PDF_REPORT,
    START_AFTER_END,
    analyticsQuery,
    datesError,
    exportFileName,
    isFiltered,
} from './analyticsFilters';

const SEPT = { classId: '7', from: '2026-09-01', to: '2026-09-30' };
const students = CSV_EXPORTS.find((e) => e.key === 'students');
const sessions = CSV_EXPORTS.find((e) => e.key === 'sessions');

describe('analyticsQuery', () => {
    test('no filters ask for everything, as the exports always have', () => {
        expect(analyticsQuery(NO_FILTERS)).toBe('');
    });

    test('carries the class and both days', () => {
        expect(analyticsQuery(SEPT)).toBe('?classId=7&from=2026-09-01&to=2026-09-30');
    });

    test('leaves an open end out', () => {
        expect(analyticsQuery({ ...NO_FILTERS, from: '2026-09-01' })).toBe('?from=2026-09-01');
        expect(analyticsQuery({ ...NO_FILTERS, to: '2026-09-30' })).toBe('?to=2026-09-30');
    });

    test('an export of all-time figures takes the class only', () => {
        expect(analyticsQuery(SEPT, students)).toBe('?classId=7');
        expect(analyticsQuery({ ...NO_FILTERS, from: '2026-09-01' }, students)).toBe('');
    });
});

describe('datesError', () => {
    test('a start after the end is refused, in the server\'s words', () => {
        expect(datesError({ from: '2026-09-02', to: '2026-09-01' })).toBe(START_AFTER_END);
        expect(START_AFTER_END).toBe('The start date is after the end date.');
    });

    test('one day, an open end, or none, is fine', () => {
        expect(datesError({ from: '2026-09-01', to: '2026-09-01' })).toBeNull();
        expect(datesError({ from: '2026-09-01', to: '' })).toBeNull();
        expect(datesError({ from: '', to: '2026-09-01' })).toBeNull();
        expect(datesError(NO_FILTERS)).toBeNull();
    });

    test('compares across months and years, not as numbers in a row', () => {
        expect(datesError({ from: '2026-10-01', to: '2026-09-30' })).toBe(START_AFTER_END);
        expect(datesError({ from: '2025-12-31', to: '2026-01-01' })).toBeNull();
    });
});

test('isFiltered is true once anything is picked', () => {
    expect(isFiltered(NO_FILTERS)).toBe(false);
    expect(isFiltered({ ...NO_FILTERS, classId: '7' })).toBe(true);
    expect(isFiltered({ ...NO_FILTERS, from: '2026-09-01' })).toBe(true);
    expect(isFiltered({ ...NO_FILTERS, to: '2026-09-01' })).toBe(true);
});

describe('exportFileName', () => {
    test('keeps the old name when nothing is picked', () => {
        expect(exportFileName(sessions, NO_FILTERS)).toBe('sessions.csv');
        expect(exportFileName(PDF_REPORT, NO_FILTERS)).toBe('syntaxtype_report.pdf');
    });

    test('names the class and the days', () => {
        expect(exportFileName(sessions, SEPT, 'Section A — BSIT 2')).toBe('sessions_section-a-bsit-2_2026-09-01_to_2026-09-30.csv');
        expect(exportFileName(PDF_REPORT, SEPT, 'Section A')).toBe('syntaxtype_report_section-a_2026-09-01_to_2026-09-30.pdf');
    });

    test('says which end is open', () => {
        expect(exportFileName(sessions, { ...NO_FILTERS, from: '2026-09-01' })).toBe('sessions_from_2026-09-01.csv');
        expect(exportFileName(sessions, { ...NO_FILTERS, to: '2026-09-30' })).toBe('sessions_to_2026-09-30.csv');
    });

    test('falls back to the class id when the name has no letters it can use', () => {
        expect(exportFileName(sessions, { ...NO_FILTERS, classId: '7' }, '情報')).toBe('sessions_class-7.csv');
        expect(exportFileName(sessions, { ...NO_FILTERS, classId: '7' }, undefined)).toBe('sessions_class-7.csv');
    });

    test('drops accents and shortens a long name without a trailing dash', () => {
        expect(exportFileName(sessions, { ...NO_FILTERS, classId: '7' }, 'Programación Básica')).toBe('sessions_programacion-basica.csv');
        const long = exportFileName(sessions, { ...NO_FILTERS, classId: '7' }, `${'a'.repeat(39)} b`);
        expect(long).toBe(`sessions_${'a'.repeat(39)}.csv`);
    });

    test('an export of all-time figures leaves the days out of its name', () => {
        expect(exportFileName(students, SEPT, 'Section A')).toBe('students_analytics_section-a.csv');
    });
});
