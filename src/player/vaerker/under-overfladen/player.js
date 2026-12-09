// How under-overfladen is played: its interface and that interface's settings (see src/player/players.js).

import { cdn } from '@/player/vaerker/files';

/* Under overfladen: the installation's Bela patch (main.pd) with one button. A 28-minute loop runs
   in two versions, wet (heard at rest) and dry (track.wav's channels 3–4 and 1–2); the button
   brings up the dry one in half a second, it stays up as long as the button is held and three
   seconds after, and sinks back over five. Every few times it is brought up, the next of six voices
   plays, in dry and wet as well, while the loop ducks away.

   Changed from the patch: dry played at 1.2 and wet at 1; here dry is at 1 and wet 1/1.2 below it,
   the same balance without going over 1. After a voice the dry loop came back to 1.2 instead of 1,
   20 % louder than before the first one: here both come back to 1. The installation plays a voice
   every 7th time; here every 3rd, as one listener rarely presses seven times. Under a voice the
   patch turns the loop down to 0; here to 0.25 (−12 dB), so it is still heard. The voices keep the
   patch's order: 01, 04, 03, 02, 05, 06 */

const file = (name) => cdn('esbjerg-2026', `audio/${name}.mp3`);

export const player = {
    interface: 'loop',
    layers: { below: file('track-wet'), above: file('track-dry') },
    levels: { below: 1 / 1.2, above: 1 },
    surface: { up: 0.5, hold: 3, down: 5 },
    voices: {
        every: 3,
        duck: { level: 0.25, down: 0.5, up: 0.1 },
        files: ['01', '04', '03', '02', '05', '06'].map((n) => ({ below: file(`vo-${n}-wet`), above: file(`vo-${n}-dry`) })),
    },
};
