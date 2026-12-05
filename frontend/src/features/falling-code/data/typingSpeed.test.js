import { idleClock, wordsPerMinute } from './typingSpeed';

describe('wordsPerMinute', () => {
    test.each([
        ['500 keystrokes in a minute', 500, 60_000, 100],
        ['the same over a 90 s Practice round', 750, 90_000, 100],
        ['203 keystrokes in 24.36 s of typing', 203, 24_360, 100],
        ['100 keystrokes in 30 s', 100, 30_000, 40],
        ['nothing typed', 0, 60_000, 0],
    ])('%s', (_, keystrokes, typingMs, wpm) => {
        expect(wordsPerMinute(keystrokes, typingMs)).toBe(wpm);
    });

    test('less than a second of typing counts as one second', () => {
        expect(wordsPerMinute(5, 200)).toBe(60);
        expect(wordsPerMinute(5, 0)).toBe(60);
    });

    test('five characters make a word, rounded to a whole one', () => {
        expect(wordsPerMinute(5, 60_000)).toBe(1);
        expect(wordsPerMinute(4, 60_000)).toBe(1);
        expect(wordsPerMinute(2, 60_000)).toBe(0);
    });
});

describe('idleClock', () => {
    test('the empty screen before the first item is idle', () => {
        const idle = idleClock(60_000);
        idle.tick(1_800, true);
        expect(idle.total(60_000)).toBe(1_800);
    });

    test('adds up each stretch with nothing on screen, and ignores repeats', () => {
        const idle = idleClock(60_000);
        idle.tick(1_000, true);
        idle.tick(2_000, true);
        idle.tick(3_000, false);
        idle.tick(3_500, false);
        idle.tick(4_500, true);
        idle.tick(10_000, false);
        idle.tick(12_000, true);
        expect(idle.total(60_000)).toBe(1_000 + 1_500 + 2_000);
    });

    test('a stretch still open when the round ends runs to the end', () => {
        const idle = idleClock(60_000);
        idle.tick(0, true);
        idle.tick(50_000, false);
        expect(idle.total(60_000)).toBe(10_000);
        expect(idle.total(55_000)).toBe(5_000);
    });

    test('time past the timer is not counted', () => {
        const idle = idleClock(60_000);
        idle.tick(0, true);
        idle.tick(59_000, false);
        idle.tick(60_150, true);
        expect(idle.total(60_000)).toBe(1_000);

        const late = idleClock(60_000);
        late.tick(0, true);
        late.tick(60_100, false);
        expect(late.total(60_000)).toBe(0);
    });
});
