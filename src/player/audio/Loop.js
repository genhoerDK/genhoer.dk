/**
 * Engine for a work that runs as a loop under the surface, with a button that brings it up for
 * a while: a Web Audio port of the Pure Data patch behind Under overfladen (main.pd).
 *
 * Two layers of the same loop play in step: `below`, the processed version you hear at rest (wet),
 * and `above`, the clear one (dry). Pressing the button (down) crosses to `above` in `up` seconds and
 * keeps it there while the button is held; letting go (up) starts the countdown: `hold` seconds at
 * the surface, then sinking back over `down` seconds. Every press starts over, also on the way down.
 * All timing runs on the AudioContext clock, so pausing freezes it.
 *
 * Voices: every `every`th time the button brings the loop up (a press while it is already up
 * doesn't count, as in the patch), the next voice plays, in its own two layers, which follow the
 * same crossfade. While a voice plays, the loop ducks (to `duck.level`, 0 if not given, in `duck.down` s)
 * and comes back when it ends (in `duck.up` s). Presses during a voice don't count.
 *
 * The layers are long MP3 files, streamed and cut in step (stream.js). Placeholders are short and
 * made in the browser, so they are looped whole.
 *
 * No React in here; AudioContext.js owns one instance and the interface calls down() and up().
 *
 *   config.layers   { below, above }  file URLs (or placeholders)
 *   config.levels   { below, above }  each layer's gain at the surface it belongs to (default 1)
 *   config.surface  { up, hold, down } seconds
 *   config.voices   { every, files: [{ below, above }, …], duck: { level, down, up } }  (optional)
 */

import { loadBuffer, createContext, ramp } from './load';
import { isPlaceholder } from './placeholder';
import { StreamLoop } from './stream';

const LAYERS = ['below', 'above'];

/** Placeholder layers: decoded whole and looped by the sources themselves */
class BufferLoop {
    constructor(ctx, urls, outputs) {
        this.ctx = ctx;
        this.outputs = outputs;
        this.sources = [];
        this.ready = Promise.all(urls.map((url) => loadBuffer(ctx, url))).then((buffers) => { this.buffers = buffers; });
    }

    get duration() { return this.buffers?.[0].duration ?? 0; }
    get position() { return this.startTime != null && this.duration ? Math.max(0, this.ctx.currentTime - this.startTime) % this.duration : 0; }

    start(at) {
        this.startTime = at;
        this.sources = this.buffers.map((buffer, n) => {
            const source = this.ctx.createBufferSource();
            source.buffer = buffer;
            source.loop = true;
            source.connect(this.outputs[n]);
            source.start(at);
            return source;
        });
    }

    dispose() {
        this.sources.forEach((s) => { try { s.stop(); } catch { /* not started */ } });
    }
}

export default class Loop {
    constructor(config) {
        this.config = config;
        this.levels = { below: 1, above: 1, ...config.levels };
        this.ctx = createContext({ sampleRate: 44100 });   // the files' rate, so the stream is cut without resampling
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);

        // Each layer: the loop through its duck, and the voices beside it, into the crossfade
        this.surface = {
            below: this.gain(this.levels.below, this.master),
            above: this.gain(0, this.master),
        };
        this.duck = Object.fromEntries(LAYERS.map((l) => [l, this.gain(1, this.surface[l])]));

        const urls = LAYERS.map((l) => config.layers[l]);
        const outputs = LAYERS.map((l) => this.duck[l]);
        this.bed = urls.every(isPlaceholder) ? new BufferLoop(this.ctx, urls, outputs) : new StreamLoop(this.ctx, urls, outputs);

        this.started = false;
        this.running = false;
        this.loaded = false;
        this.error = null;
        this.disposed = false;
        this.held = false;
        this.releasedAt = -Infinity;

        // Voices
        this.presses = 0;
        this.nextVoice = 0;
        this.voice = null;        // the one playing: { index, sources }
        this.voiceBuffers = null; // the next one's, loaded ahead

        this.ready = this.load();
    }

    gain(value, into) {
        const node = this.ctx.createGain();
        node.gain.value = value;
        node.connect(into);
        return node;
    }

    async load() {
        try {
            await this.bed.ready;
            this.loaded = true;
        } catch (err) {
            this.error = err;
            console.error('Loop: could not load the sound files', err);
        }
    }

    /* ---------- TRANSPORT ---------- */

    /** Start (or resume) — call from a click so browsers allow sound */
    start() {
        this.ctx.resume();
        if (this.started) return;
        this.started = true;
        this.ready.then(async () => {
            if (!this.loaded || this.disposed) return;
            try {
                await this.bed.start(this.ctx.currentTime + 0.1);
            } catch (err) {
                this.error = err;
                return;
            }
            this.running = true;
            this.loadVoice();
        });
    }

    pause() {
        this.ctx.suspend();
    }

    dispose() {
        this.disposed = true;
        this.bed.dispose();
        this.voice?.sources.forEach((s) => { try { s.stop(); } catch { /* not started */ } });
        this.ctx.close();
    }

    /* ---------- THE BUTTON ---------- */

    /** Pressed: up to the surface (or stay there). Returns false when not running */
    down() {
        if (!this.running) return false;
        const now = this.ctx.currentTime;
        const rising = this.phase !== 'above';
        this.held = true;
        ramp(this.surface.above.gain, this.levels.above, now, this.config.surface.up);
        ramp(this.surface.below.gain, 0, now, this.config.surface.up);
        if (rising) this.count();
        return true;
    }

    /** Let go: the time at the surface starts now, and then the sinking — scheduled, so it happens even if the tab is throttled */
    up() {
        if (!this.held) return;
        const { up, hold, down } = this.config.surface;
        const now = this.ctx.currentTime;
        this.held = false;
        this.releasedAt = now;
        const at = now + Math.max(hold, up);
        const { above, below } = this.surface;
        above.gain.setValueAtTime(this.levels.above, at);
        above.gain.linearRampToValueAtTime(0, at + down);
        below.gain.setValueAtTime(0, at);
        below.gain.linearRampToValueAtTime(this.levels.below, at + down);
    }

    /** below · above · sinking */
    get phase() {
        if (this.held) return 'above';
        const since = this.ctx.currentTime - this.releasedAt;
        const { hold, down } = this.config.surface;
        return since < hold ? 'above' : since < hold + down ? 'sinking' : 'below';
    }

    /* ---------- VOICES ---------- */

    /** A press that brought the loop up: every `every`th starts the next voice */
    count() {
        const voices = this.config.voices;
        if (!voices || this.voice) return;
        this.presses++;
        if (this.presses >= voices.every && this.voiceBuffers) this.playVoice();
    }

    /** Fetch the next voice's two layers, so it is ready when its press comes */
    async loadVoice() {
        const voices = this.config.voices;
        if (!voices) return;
        const index = this.nextVoice;
        const files = voices.files[index];
        try {
            const buffers = await Promise.all(LAYERS.map((l) => loadBuffer(this.ctx, files[l])));
            if (!this.disposed && this.nextVoice === index) this.voiceBuffers = { index, buffers };
        } catch (err) {
            console.error('Loop: could not load a voice', err);
        }
    }

    playVoice() {
        const { duck } = this.config.voices;
        const { index, buffers } = this.voiceBuffers;
        const now = this.ctx.currentTime;
        const at = now + 0.02;
        const sources = buffers.map((buffer, n) => {
            const source = this.ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(this.surface[LAYERS[n]]);
            source.start(at);
            return source;
        });
        LAYERS.forEach((l) => ramp(this.duck[l].gain, duck.level ?? 0, now, duck.down));

        this.voice = { index, sources };
        this.voiceBuffers = null;
        this.presses = 0;
        this.nextVoice = (index + 1) % this.config.voices.files.length;

        // The voice ends: the loop comes back, and the next voice is fetched
        const longest = sources.reduce((a, b) => (b.buffer.duration > a.buffer.duration ? b : a));
        longest.onended = () => {
            if (this.disposed) return;
            const t = this.ctx.currentTime;
            LAYERS.forEach((l) => ramp(this.duck[l].gain, 1, t, duck.up));
            sources.forEach((s) => s.disconnect());
            this.voice = null;
            this.loadVoice();
        };
    }

    /* ---------- STATE ---------- */

    get duration() { return this.bed.duration; }
    get position() { return this.running ? this.bed.position : 0; }

    getState() {
        const { hold, down } = this.config.surface;
        const since = this.ctx.currentTime - this.releasedAt;
        const phase = this.phase;
        return {
            loaded: this.loaded,
            error: this.error,
            running: this.running,
            phase,
            held: this.held,
            // What is left until it is back below (1 → 0), through the time at the surface and the sinking; full while held
            left: this.held ? 1 : phase === 'below' ? 0 : Math.max(0, 1 - since / (hold + down)),
            voice: this.voice?.index ?? null,
            position: this.position,
            duration: this.duration,
        };
    }
}
