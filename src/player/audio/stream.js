/**
 * Long MP3 files that loop in step, played a piece at a time.
 *
 * Under overfladen's two layers are 28 minutes each: decoded whole they would take more than a
 * gigabyte, which a phone won't give a web page. Here each file is fetched in blocks (HTTP Range)
 * and decoded ten seconds at a time, and the pieces are laid end to end on the AudioContext clock.
 * The files are cut at the same samples and each piece is started at the same time, so the layers
 * stay sample-locked, as in the patch where one 4-channel file held both.
 *
 * How a piece is cut (mp3.js): every frame holds 1152 samples, so the samples wanted are found by
 * counting frames. A run of frames is decoded with a few frames before it, which the decoder needs
 * to get the first of them right (an MP3 frame can borrow bytes from the frames before it, and
 * overlaps the one before), and those are thrown away. In Chrome the result is bit for bit what
 * decoding the whole file gives. The encoder's delay and padding (the LAME tag) are cut off, so the
 * loop is exactly as long as the original file and closes without a gap.
 *
 * Files without Range support are fetched whole once and cut up in memory.
 */

import { frameAt, readHeader } from './mp3';

const BLOCK = 256 * 1024;   // bytes per request (about 12 s at 176 kbps)
const PIECE = 10;           // seconds decoded at a time
const AHEAD = 12;           // seconds scheduled ahead of what is heard
const PREFIX = 4;           // frames decoded before a piece and thrown away
const SUFFIX = 2;           // and after it, so a decoder that holds back the last frame still gives enough

/** One MP3 file, read forward frame by frame; reset() goes back to the start */
class Mp3Reader {
    constructor(url, signal) {
        this.url = url;
        this.signal = signal;
        this.whole = null;   // the whole file, if the server ignores Range
    }

    async open() {
        this.header = readHeader(await this.fetchBytes(0, 64 * 1024));
        this.reset();
    }

    reset() {
        this.buf = new Uint8Array(0);
        this.bufStart = this.header.start;     // byte in the file where buf starts
        this.fetchPos = this.header.start;     // next byte to fetch
        this.offsets = [];                     // byte where frame first + k starts
        this.first = 0;
        this.parsePos = this.header.start;     // where the next frame starts
        this.done = false;                     // every frame is parsed
    }

    async fetchBytes(from, size) {
        if (this.whole) return this.whole.subarray(from, from + size);
        const res = await fetch(this.url, { headers: { Range: `bytes=${from}-${from + size - 1}` }, signal: this.signal });
        if (res.status === 416) return new Uint8Array(0);
        if (!res.ok) throw new Error(`${this.url}: ${res.status}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (res.status === 206) return bytes;
        this.whole = bytes;   // 200: the server sent it all
        return bytes.subarray(from, from + size);
    }

    /** Frames read so far run up to (not including) this one */
    get end() { return this.first + this.offsets.length; }

    /** Read until frame `index` (exclusive) is there, or the file ends */
    async readTo(index) {
        const frames = this.header.frames ?? Infinity;
        while (this.end < Math.min(index, frames) && !this.done) {
            // Parse the whole frames in what is there
            let i = this.parsePos - this.bufStart;
            for (;;) {
                const f = frameAt(this.buf, i);
                if (!f || i + f.size > this.buf.length || this.end >= frames) break;
                this.offsets.push(this.bufStart + i);
                i += f.size;
            }
            this.parsePos = this.bufStart + i;
            if (this.end >= Math.min(index, frames)) break;
            // ... and fetch more
            const more = await this.fetchBytes(this.fetchPos, BLOCK);
            if (!more.length) { this.done = true; break; }
            this.fetchPos += more.length;
            const joined = new Uint8Array(this.buf.length + more.length);
            joined.set(this.buf);
            joined.set(more, this.buf.length);
            this.buf = joined;
        }
        if (this.end >= frames) this.done = true;
    }

    /** The bytes of frames [from, to) — a playable MP3 of its own */
    slice(from, to) {
        const start = this.offsets[from - this.first];
        const end = to < this.end ? this.offsets[to - this.first] : this.parsePos;
        return this.buf.slice(start - this.bufStart, end - this.bufStart);
    }

    /** Let go of the frames before `index` */
    forget(index) {
        const k = Math.min(index - this.first, this.offsets.length);
        if (k <= 0) return;
        const byte = k < this.offsets.length ? this.offsets[k] : this.parsePos;
        this.buf = this.buf.slice(byte - this.bufStart);
        this.bufStart = byte;
        this.offsets = this.offsets.slice(k);
        this.first += k;
    }
}

/**
 * Several MP3 files of the same length, looped in step, each into its own node.
 *
 *   const bed = new StreamLoop(ctx, [urlA, urlB], [nodeA, nodeB]);
 *   await bed.ready;   bed.start(ctx.currentTime + 0.1);   …   bed.dispose();
 */
export class StreamLoop {
    constructor(ctx, urls, outputs) {
        this.ctx = ctx;
        this.outputs = outputs;
        this.abort = new AbortController();
        this.readers = urls.map((url) => new Mp3Reader(url, this.abort.signal));
        this.sources = new Set();
        this.timer = null;
        this.busy = false;
        this.error = null;
        this.ready = this.open();
    }

    async open() {
        await Promise.all(this.readers.map((r) => r.open()));
        const [h] = this.readers.map((r) => r.header);
        if (this.readers.some((r) => r.header.frames !== h.frames || r.header.delay !== h.delay)) {
            throw new Error('StreamLoop: the files are not the same length');
        }
        this.header = h;
        this.length = h.length ?? (h.frames * h.samples - h.delay);   // samples of sound in the file
        this.rate = this.ctx.sampleRate / h.sampleRate;                // 1 unless the context won't run at the file's rate
    }

    get duration() { return this.header ? this.length / this.header.sampleRate : 0; }

    /** Seconds into the loop that is heard now */
    get position() {
        if (this.startTime == null || !this.duration) return 0;
        return Math.max(0, this.ctx.currentTime - this.startTime) % this.duration;
    }

    /** Start the loop from the top at `at` (AudioContext time, later if the first piece isn't ready by
     *  then). Resolves when the first piece is scheduled; the rest follow */
    async start(at) {
        this.startTime = at;
        this.cursor = 0;          // the next sample of the file to schedule
        this.scheduled = 0;       // samples scheduled since the start (file rate)
        this.busy = true;
        try { await this.schedulePiece(); } finally { this.busy = false; }
        this.timer = setInterval(() => this.fill(), 1000);
        this.fill();
    }

    /** When the sample `scheduled` samples after the start is heard */
    timeOf(samples) { return this.startTime + samples / this.header.sampleRate; }

    /** Schedule pieces until AHEAD seconds are waiting */
    async fill() {
        if (this.busy || this.disposed) return;
        this.busy = true;
        try {
            while (!this.disposed && this.timeOf(this.scheduled) - this.ctx.currentTime < AHEAD) {
                await this.schedulePiece();
                this.error = null;
            }
        } catch (err) {
            // A dropped connection: tried again on the next tick
            if (!this.disposed) { this.error = err; console.error('StreamLoop:', err); }
        } finally {
            this.busy = false;
        }
    }

    async schedulePiece() {
        const { samples: perFrame, delay, frames, sampleRate } = this.header;
        const from = this.cursor;
        const count = Math.min(Math.round(PIECE * sampleRate), this.length - from);

        // The frames that hold samples [from, from + count) of the sound, with some on either side
        const first = Math.max(0, Math.floor((from + delay) / perFrame) - PREFIX);
        const last = Math.min(frames, Math.ceil((from + count + delay) / perFrame) + SUFFIX);
        await Promise.all(this.readers.map((r) => r.readTo(last)));
        const decoded = await Promise.all(this.readers.map((r) => this.ctx.decodeAudioData(r.slice(first, last).buffer)));
        if (this.disposed) return;

        // Cut out exactly the samples wanted (at the context's rate)
        const skip = Math.round((from + delay - first * perFrame) * this.rate);
        const length = Math.round((this.scheduled + count) * this.rate) - Math.round(this.scheduled * this.rate);
        let at = this.timeOf(this.scheduled);

        // Late (a slow connection): wait a moment rather than start out of place
        const now = this.ctx.currentTime;
        if (at < now + 0.05) {
            this.startTime += now + 0.2 - at;
            at = this.timeOf(this.scheduled);
        }

        decoded.forEach((buffer, n) => {
            const piece = this.ctx.createBuffer(buffer.numberOfChannels, length, this.ctx.sampleRate);
            for (let c = 0; c < buffer.numberOfChannels; c++) {
                const data = buffer.getChannelData(c).subarray(skip, skip + length);
                piece.copyToChannel(data, c);   // a short decode leaves silence at the end
            }
            const source = this.ctx.createBufferSource();
            source.buffer = piece;
            source.connect(this.outputs[n]);
            source.onended = () => { source.disconnect(); this.sources.delete(source); };
            source.start(at);
            this.sources.add(source);
        });

        this.scheduled += count;
        this.cursor = from + count;
        this.readers.forEach((r) => r.forget(Math.max(0, Math.floor((this.cursor + delay) / perFrame) - PREFIX)));
        // The end of the file: on from the top
        if (this.cursor >= this.length) {
            this.cursor = 0;
            this.readers.forEach((r) => r.reset());
        }
    }

    dispose() {
        this.disposed = true;
        clearInterval(this.timer);
        this.abort.abort();
        this.sources.forEach((s) => { try { s.stop(); } catch { /* not started */ } });
        this.sources.clear();
    }
}
