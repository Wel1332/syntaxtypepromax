import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import FallingTypingTest from './FallingTypingTest';
import { authFetch } from '../../../shared/api/authFetch';
import { buildChallengeForMode } from '../data/fallingBanks';
import { buildFixedTestSchedule, fallingTestSetId } from '../data/fallingTestSchedule';

jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../../../shared/api/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../../shared/api/useGameBanks', () => ({
    useGameBanks: (_game, _kind, practice, test) => ({ practice, test, loading: false }),
}));
const mockSubmitScore = jest.fn();
jest.mock('../../../shared/hooks/useScoreSubmission', () => ({
    useScoreSubmission: () => ({
        submitScore: mockSubmitScore,
        submitSeverity: 'success',
        submitMessage: '',
        snackbarOpen: false,
        setSnackbarOpen: () => {},
    }),
}));
jest.mock('../../../shared/assessment/modes', () => ({
    ...jest.requireActual('../../../shared/assessment/modes'),
    canStartMode: () => true,
    recordAttempt: () => {},
}));
jest.mock('../../../shared/assessment/ModePickerCard', () => {
    const mockReact = require('react');
    return {
        __esModule: true,
        default: ({ onPick }) => mockReact.createElement(mockReact.Fragment, null,
            mockReact.createElement('button', { onClick: () => onPick('PRACTICE') }, 'Start Practice'),
            mockReact.createElement('button', { onClick: () => onPick('PRE_TEST') }, 'Start Pre-Test')),
    };
});

// Nothing falls: the game loop's frames are held, and run only on request,
// so the typed text below matches nothing and stays in the box. No C token
// starts with "q".
let frames;
const runFrames = () => {
    const due = frames;
    frames = [];
    act(() => due.forEach((callback) => callback(performance.now())));
};
let clockSkew;
const ROUND_OVER = 10 * 60_000;

beforeEach(() => {
    localStorage.clear();
    frames = [];
    clockSkew = 0;
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    const now = performance.now.bind(performance);
    jest.spyOn(performance, 'now').mockImplementation(() => now() + clockSkew);
    mockSubmitScore.mockReset().mockResolvedValue({ success: true });
    authFetch.mockReset().mockResolvedValue({ ok: true, json: async () => [] });
});

afterEach(() => jest.restoreAllMocks());

const startRound = () => {
    render(<FallingTypingTest />);
    fireEvent.click(screen.getByText('Start Practice'));
    const input = screen.getByLabelText('Typing input');
    expect(input).toHaveFocus();
    return input;
};
const typeInto = (input, text) => text.split('').forEach((ch) =>
    fireEvent.change(input, { target: { value: input.value + ch } }));
// The textarea mirrors its value as text, so only the box is looked at.
const shown = (text) => expect(screen.getByText(text, { ignore: 'textarea' })).toBeInTheDocument();

test('no keystroke is lost, Backspace included, when focus leaves the input mid-round', () => {
    const input = startRound();

    typeInto(input, 'qu');
    input.blur();
    fireEvent.keyDown(document.body, { key: 'e' });
    fireEvent.keyDown(document.body, { key: 'u' });
    shown('queu');
    expect(input).toHaveFocus();

    const restart = screen.getByRole('button', { name: 'Restart' });
    restart.focus();
    fireEvent.keyDown(restart, { key: 'Backspace' });
    shown('que');
    runFrames();
    expect(input).toHaveFocus();

    fireEvent.keyDown(input, { key: 'Backspace' });
    fireEvent.keyDown(input, { key: 'Backspace', ctrlKey: true });
    expect(screen.getByText('Start typing…')).toBeInTheDocument();
});

test('Enter and the caret keys never reach the input', () => {
    const input = startRound();

    ['Enter', 'ArrowLeft', 'Home', 'Delete', 'Tab'].forEach((key) =>
        expect(fireEvent.keyDown(input, { key })).toBe(false));
});

test('a click in the round leaves focus on the input', () => {
    const input = startRound();

    expect(fireEvent.mouseDown(screen.getByText('Start typing…'))).toBe(false);
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Restart' }))).toBe(false);
    expect(input).toHaveFocus();
});

test('the focus losses of the round are sent with its score', async () => {
    const input = startRound();

    input.blur();
    runFrames();
    expect(input).toHaveFocus();
    input.blur();
    fireEvent.keyDown(document.body, { key: 'q' });

    clockSkew = ROUND_OVER;
    await waitFor(() => expect(mockSubmitScore).toHaveBeenCalledTimes(1));
    expect(mockSubmitScore).toHaveBeenCalledWith('BUG_SMASHER', expect.objectContaining({
        modeType: 'PRACTICE',
        focusLosses: 2,
    }));
});

test('each round counts its own focus losses', async () => {
    const input = startRound();
    input.blur();
    clockSkew = ROUND_OVER;
    await waitFor(() => expect(mockSubmitScore).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Play Again' }));
    expect(screen.getByLabelText('Typing input')).toHaveFocus();
    clockSkew = 2 * ROUND_OVER;
    await waitFor(() => expect(mockSubmitScore).toHaveBeenCalledTimes(2));

    expect(mockSubmitScore.mock.calls.map(([, payload]) => payload.focusLosses)).toEqual([1, 0]);
});

test('a paused round does not count the input losing focus', async () => {
    const input = startRound();

    fireEvent.keyDown(input, { key: 'Escape' });
    input.blur();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(input).toHaveFocus();

    clockSkew = ROUND_OVER;
    await waitFor(() => expect(mockSubmitScore).toHaveBeenCalledTimes(1));
    expect(mockSubmitScore.mock.calls[0][1].focusLosses).toBe(0);
});

test('keys pressed with nothing on screen do not raise the WPM', async () => {
    const input = startRound();
    typeInto(input, 'q'.repeat(50));

    clockSkew = ROUND_OVER;
    await waitFor(() => expect(mockSubmitScore).toHaveBeenCalledTimes(1));
    expect(mockSubmitScore.mock.calls[0][1].wpm).toBe(0);
});

// SRS 3.4 / SDD 10.3: a scripted typist plays the Pre-Test, pressing a key
// every `gap` ms whenever something is on screen and starting an item one gap
// after it appears. Its speed is 60 000 / (5 x gap) WPM by construction.
describe('a scripted typist playing the Pre-Test', () => {
    // The game moves a word at most 100 ms a frame, so 100 ms frames fall exactly.
    const FRAME_MS = 100;
    const TOLERANCE_WPM = 1;

    // What the Pre-Test drops and when: the page's own schedule, built from
    // the same bank (each round checks the test set matches).
    const preTest = () => {
        const c = buildChallengeForMode('PRE_TEST');
        const pair = (w) => (typeof w === 'string'
            ? { buggy: w.trim(), correct: w.trim() }
            : { buggy: w.buggy.trim(), correct: w.correct.trim() });
        const schedule = buildFixedTestSchedule({
            correct: c.words.map((w) => w.trim()),
            wrong: c.wrongWords.map(pair),
            lines: c.codeLines.map((l) => l.trim()),
            buggyLines: c.buggyLines.map(pair),
            sequenceBlocks: c.sequenceBlocks,
        }, { duration: c.testTimer, speed: c.speed });
        const items = schedule.flatMap((e) => (e.kind === 'sequence' ? e.lines : [e])
            .map((line) => ({ appears: Math.ceil((e.at * 1000) / FRAME_MS) * FRAME_MS, expected: line.expected })));
        return { setId: fallingTestSetId(schedule), items, roundMs: c.testTimer * 1000 };
    };

    let clock;
    let pending;
    let lastId;
    beforeEach(() => {
        clock = 1_000;
        pending = new Map();
        lastId = 0;
        performance.now.mockImplementation(() => clock);
        window.requestAnimationFrame.mockImplementation((callback) => {
            pending.set(++lastId, callback);
            return lastId;
        });
        window.cancelAnimationFrame.mockImplementation((id) => pending.delete(id));
    });

    const runFrame = () => {
        const due = [...pending.values()];
        pending.clear();
        act(() => due.forEach((callback) => callback(clock)));
    };

    // Types `items` in order from the round's start until they are all typed
    // or the timer runs out, lets the round end, and returns what it sent.
    const playRound = async (items, wpm) => {
        const { setId, roundMs } = preTest();
        const input = screen.getByLabelText('Typing input');
        const start = clock;
        const gap = 60_000 / (wpm * 5);
        const queue = [...items];
        let target = null;
        let typed = 0;
        let nextKey = 0;
        let nextFrame = 0;
        let lastFrame = -1;
        for (;;) {
            if (!target && queue.length && queue[0].appears <= lastFrame) {
                target = queue.shift();
                typed = 0;
                nextKey = Math.max(nextKey, target.appears + gap);
            }
            if (!target && !queue.length) break;
            const t = Math.min(nextFrame, target ? nextKey : Infinity);
            if (t >= roundMs) break;
            clock = start + t;
            if (t === nextFrame) {
                runFrame();
                lastFrame = t;
                nextFrame += FRAME_MS;
                continue;
            }
            fireEvent.change(input, { target: { value: input.value + target.expected[typed] } });
            typed += 1;
            nextKey = t + gap;
            if (typed === target.expected.length) {
                // An item that fell before it was finished leaves its text behind.
                if (input.value) fireEvent.change(input, { target: { value: '' } });
                target = null;
            }
        }
        const sent = mockSubmitScore.mock.calls.length;
        clock = start + roundMs + 1;
        await waitFor(() => expect(mockSubmitScore).toHaveBeenCalledTimes(sent + 1));
        const payload = mockSubmitScore.mock.calls[sent][1];
        expect(payload.testSet).toBe(setId);
        return payload;
    };

    const startPreTest = () => {
        render(<FallingTypingTest />);
        fireEvent.click(screen.getByText('Start Pre-Test'));
    };
    const expectNear = (recorded, wpm) => expect(Math.abs(recorded - wpm)).toBeLessThanOrEqual(TOLERANCE_WPM);

    // 30 WPM is slower than the test drops characters; 100 WPM is faster, and
    // was recorded as 41 when the whole round counted.
    test.each([30, 100])('at %i WPM is recorded at its speed', async (wpm) => {
        startPreTest();
        const { wpm: recorded } = await playRound(preTest().items, wpm);
        expectNear(recorded, wpm);
    }, 30_000);

    test('each round measures its own typing', async () => {
        const firstFive = preTest().items.slice(0, 5);
        startPreTest();
        const one = await playRound(firstFive, 100);
        fireEvent.click(screen.getByRole('button', { name: 'Play Again' }));
        const two = await playRound(firstFive, 50);
        expectNear(one.wpm, 100);
        expectNear(two.wpm, 50);
    });
});
