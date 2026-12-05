// Falling Code's WPM (SRS 3.4, SDD 10.3):
//   WPM = (keystrokes / 5) / (typing seconds / 60), rounded to a whole number.
// Typing seconds are the round's played seconds (pauses left out, never more
// than its timer) less the time nothing was on screen to type, and never less
// than 1. A keystroke is a key that adds a character, right or wrong, pressed
// while something was on screen; Backspace is not one.
//
// Until December 2026 the whole round counted, so a round could not record
// more than the characters it dropped: about 41 WPM in the Pre-Test and
// Post-Test, however fast the student typed.
export const CHARS_PER_WORD = 5;

export const wordsPerMinute = (keystrokes, typingMs) =>
    Math.round((keystrokes / CHARS_PER_WORD) / (Math.max(1, typingMs / 1000) / 60));

// Played time with nothing on screen to type. `tick` is told the played ms
// each time what is on screen may have changed; time past `limitMs`, the
// round's timer, is not counted. The screen starts empty. `total` takes the
// round's played ms, which is never past the timer.
export const idleClock = (limitMs) => {
    let idleMs = 0;
    let since = 0;
    const clip = (ms) => Math.min(ms, limitMs);
    return {
        tick(playedMs, somethingToType) {
            if (!somethingToType && since === null) {
                since = clip(playedMs);
            } else if (somethingToType && since !== null) {
                idleMs += clip(playedMs) - since;
                since = null;
            }
        },
        total(roundMs) {
            return idleMs + (since === null ? 0 : roundMs - since);
        },
    };
};
