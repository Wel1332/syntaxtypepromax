import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import TeacherClassDashboard from './TeacherClassDashboard';
import { authFetch } from '../../../shared/api/authFetch';

jest.mock('react-router-dom', () => ({ useNavigate: () => () => {} }));
jest.mock('../../../shared/api/authFetch', () => ({ authFetch: jest.fn() }));

const student = (userId, firstName, lastName) => ({
    studentId: userId + 100, firstName, lastName, course: 'BSIT', className: 'IT 2', section: 'A', user: { userId },
});
const ANA = student(11, 'Ana', 'Cruz');
const BEN = student(12, 'Ben', 'Reyes');
const CY = student(13, 'Cy', 'Tan');

const game = (studentsAssessed, avgImprovementPercent) => ({
    game: 'BUG_SMASHER', label: 'Bug Smasher', studentsAssessed, avgImprovementPercent,
    avgPrePercent: 60, avgPostPercent: 60 + avgImprovementPercent, avgPreScore: 100, avgPostScore: 200, rows: [],
});

const reply = (body, status = 200) => ({
    ok: status < 400,
    status,
    json: async () => body,
    blob: async () => new Blob([typeof body === 'string' ? body : JSON.stringify(body)]),
});

let server;
let saved;

const paths = () => authFetch.mock.calls.map(([url]) => url.slice(url.indexOf('/api/')));
const calledWith = (prefix) => paths().filter((p) => p.startsWith(prefix));

beforeEach(() => {
    saved = [];
    server = {
        '/api/analytics/cohorts': () => reply({ timeZone: 'Asia/Manila', cohorts: [{ classroomId: 7, name: 'Section A', studentCount: 2 }] }),
        '/api/students': () => reply([ANA, BEN, CY]),
        '/api/classes/7/students': () => reply([ANA, BEN]),
        '/api/analytics/progress': (q) => reply([game(q.includes('classId=7') ? 1 : 3, q.includes('classId=7') ? 30 : 12)]),
        '/api/user-statistics/user': () => reply({ userId: 1, wordsPerMinute: 40, accuracy: 90, totalTestsTaken: 3 }),
    };
    authFetch.mockImplementation(async (url) => {
        const path = url.slice(url.indexOf('/api/'));
        const [route, query = ''] = path.split('?');
        const handler = server[route];
        if (!handler) return reply('csv,body');
        return handler(query);
    });
    window.URL.createObjectURL = jest.fn(() => 'blob:export');
    window.URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function save() {
        saved.push(this.download);
    });
});

const renderDashboard = async () => {
    render(<TeacherClassDashboard />);
    await screen.findByText('Cy Tan');
    await screen.findByText(/Asia\/Manila/);
};

const pickClass = async (label) => {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
    fireEvent.click(within(await screen.findByRole('listbox')).getByText(label));
};

const setDays = (from, to) => {
    fireEvent.change(screen.getByLabelText('From'), { target: { value: from } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: to } });
};

const download = async (label) => {
    const before = saved.length;
    fireEvent.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(saved).toHaveLength(before + 1));
    return saved[before];
};

test('starts with every student and the overall progress, and says which time zone the dates are in', async () => {
    await renderDashboard();

    expect(screen.getByText('Ana Cruz')).toBeInTheDocument();
    expect(screen.getByText('Ben Reyes')).toBeInTheDocument();
    expect(calledWith('/api/analytics/progress')).toEqual(['/api/analytics/progress']);
    expect(screen.getByText(/Dates are whole days in Asia\/Manila/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
});

test('a class narrows the roster and the progress to its students', async () => {
    await renderDashboard();
    await pickClass('Section A (2)');

    await waitFor(() => expect(screen.queryByText('Cy Tan')).not.toBeInTheDocument());
    expect(await screen.findByText('Ana Cruz')).toBeInTheDocument();
    expect(screen.getByText('Ben Reyes')).toBeInTheDocument();
    expect(calledWith('/api/classes/')).toEqual(['/api/classes/7/students']);
    await waitFor(() => expect(calledWith('/api/analytics/progress')).toContain('/api/analytics/progress?classId=7'));
    expect(await screen.findByText('+30')).toBeInTheDocument();
});

test('dates narrow the progress but leave the roster, whose figures are all-time, alone', async () => {
    await renderDashboard();
    const rosterLoads = calledWith('/api/students').length;

    setDays('2026-09-01', '2026-09-30');

    await waitFor(() => expect(calledWith('/api/analytics/progress'))
        .toContain('/api/analytics/progress?from=2026-09-01&to=2026-09-30'));
    expect(calledWith('/api/students')).toHaveLength(rosterLoads);
    expect(screen.getByText('Cy Tan')).toBeInTheDocument();
});

test('a start after the end is flagged where it was typed, nothing is fetched for it, and the downloads wait', async () => {
    await renderDashboard();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-09-20' } });
    await waitFor(() => expect(calledWith('/api/analytics/progress')).toContain('/api/analytics/progress?from=2026-09-20'));
    const progressLoads = calledWith('/api/analytics/progress').length;

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-09-10' } });

    expect(await screen.findByText('The start date is after the end date.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download PDF Report' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Export Drills CSV' })).toBeDisabled();
    expect(calledWith('/api/analytics/progress')).toHaveLength(progressLoads);

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-09-20' } });
    expect(screen.queryByText('The start date is after the end date.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download PDF Report' })).toBeEnabled();
    await waitFor(() => expect(calledWith('/api/analytics/progress'))
        .toContain('/api/analytics/progress?from=2026-09-20&to=2026-09-20'));
});

test('every download asks for the class and dates picked and is named after them; the Students CSV takes the class only', async () => {
    await renderDashboard();
    await pickClass('Section A (2)');
    await waitFor(() => expect(screen.queryByText('Cy Tan')).not.toBeInTheDocument());
    setDays('2026-09-01', '2026-09-30');
    const range = 'classId=7&from=2026-09-01&to=2026-09-30';
    const suffix = 'section-a_2026-09-01_to_2026-09-30';

    expect(await download('Download PDF Report')).toBe(`syntaxtype_report_${suffix}.pdf`);
    expect(await download('Export Students CSV')).toBe('students_analytics_section-a.csv');
    expect(await download('Export Progress CSV')).toBe(`progress_pre_post_${suffix}.csv`);
    expect(await download('Export Sessions CSV')).toBe(`sessions_${suffix}.csv`);
    expect(await download('Export Drills CSV')).toBe(`drills_${suffix}.csv`);
    expect(await download('Export Translation Answers CSV')).toBe(`translation_answers_${suffix}.csv`);

    expect(calledWith('/api/analytics/report.pdf')).toEqual([`/api/analytics/report.pdf?${range}`]);
    expect(calledWith('/api/analytics/students.csv')).toEqual(['/api/analytics/students.csv?classId=7']);
    expect(calledWith('/api/analytics/progress.csv')).toEqual([`/api/analytics/progress.csv?${range}`]);
    expect(calledWith('/api/analytics/sessions.csv')).toEqual([`/api/analytics/sessions.csv?${range}`]);
    expect(calledWith('/api/analytics/drills.csv')).toEqual([`/api/analytics/drills.csv?${range}`]);
    expect(calledWith('/api/analytics/translation-items.csv')).toEqual([`/api/analytics/translation-items.csv?${range}`]);
});

test('without filters the downloads keep their old names and ask for everything', async () => {
    await renderDashboard();

    expect(await download('Export Sessions CSV')).toBe('sessions.csv');
    expect(await download('Export Students CSV')).toBe('students_analytics.csv');
    expect(calledWith('/api/analytics/sessions.csv')).toEqual(['/api/analytics/sessions.csv']);
    expect(calledWith('/api/analytics/students.csv')).toEqual(['/api/analytics/students.csv']);
});

test('a download in flight holds the others, and a refused one shows the server\'s reason', async () => {
    let refuse;
    server['/api/analytics/report.pdf'] = () => new Promise((resolve) => {
        refuse = () => resolve(reply({ message: 'You do not own this class.' }, 403));
    });
    await renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Download PDF Report' }));
    expect(await screen.findByRole('button', { name: 'Preparing…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Export Sessions CSV' })).toBeDisabled();

    await act(async () => refuse());

    expect(await screen.findByRole('alert')).toHaveTextContent('You do not own this class.');
    expect(screen.getByRole('button', { name: 'Download PDF Report' })).toBeEnabled();
    expect(saved).toEqual([]);

    expect(await download('Export Sessions CSV')).toBe('sessions.csv');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a refusal without a reason, or no answer at all, still says what to do', async () => {
    server['/api/analytics/drills.csv'] = () => reply(null, 500);
    server['/api/analytics/sessions.csv'] = () => Promise.reject(new TypeError('Failed to fetch'));
    await renderDashboard();

    fireEvent.click(screen.getByRole('button', { name: 'Export Drills CSV' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Export failed. Try again.');

    fireEvent.click(screen.getByRole('button', { name: 'Export Sessions CSV' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent("Couldn't reach the server. Try again."));
});

test('Clear puts back every student and every day', async () => {
    await renderDashboard();
    await pickClass('Section A (2)');
    await waitFor(() => expect(screen.queryByText('Cy Tan')).not.toBeInTheDocument());
    setDays('2026-09-01', '2026-09-30');

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(await screen.findByText('Cy Tan')).toBeInTheDocument();
    expect(screen.getByLabelText('From')).toHaveValue('');
    expect(screen.getByLabelText('To')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('All students');
    await waitFor(() => expect(calledWith('/api/analytics/progress').at(-1)).toBe('/api/analytics/progress'));
    expect(calledWith('/api/students').length).toBeGreaterThan(1);
});

test("a class's roster that answers after the next pick doesn't replace it", async () => {
    let late;
    server['/api/classes/7/students'] = () => new Promise((resolve) => { late = () => resolve(reply([ANA])); });
    await renderDashboard();

    await pickClass('Section A (2)');
    await waitFor(() => expect(late).toBeDefined());
    await pickClass('All students');
    expect(await screen.findByText('Cy Tan')).toBeInTheDocument();

    await act(async () => late());

    expect(screen.getByText('Cy Tan')).toBeInTheDocument();
    expect(screen.getByText('Ben Reyes')).toBeInTheDocument();
});

test('a class with nobody in it says so, and the progress says why it is empty', async () => {
    server['/api/classes/7/students'] = () => reply([]);
    server['/api/analytics/progress'] = () => reply([game(0, 0)]);
    await renderDashboard();

    await pickClass('Section A (2)');

    expect(await screen.findByText('No students have joined this class yet.')).toBeInTheDocument();
    expect(screen.getByText(/No student has both a Pre-Test and a Post-Test in a game for the class and dates picked/)).toBeInTheDocument();
});

test('progress that fails to load says so instead of showing the last class\'s figures', async () => {
    await renderDashboard();
    expect(await screen.findByText('+12')).toBeInTheDocument();
    server['/api/analytics/progress'] = () => new Promise((resolve) => { setTimeout(() => resolve(reply(null, 500)), 0); });

    await pickClass('Section A (2)');

    expect(await screen.findByText(/Couldn't load the Pre-Test and Post-Test progress/)).toBeInTheDocument();
    expect(screen.queryByText('+12')).not.toBeInTheDocument();
});

test('a teacher with no classes can still filter by date', async () => {
    server['/api/analytics/cohorts'] = () => reply({ timeZone: 'UTC', cohorts: [] });
    render(<TeacherClassDashboard />);
    expect(await screen.findByText('No classes yet')).toBeInTheDocument();
    expect(await screen.findByText(/Dates are whole days in UTC/)).toBeInTheDocument();
    await screen.findByText('Cy Tan');
});
