/**
 * MP3 files read frame by frame, so a long file can be played a piece at a time (stream.js) instead
 * of being decoded whole: 28 minutes of stereo is close to 600 MB once decoded.
 *
 * An MP3 is a row of frames, each with a 4-byte header that tells its size and holds the same
 * number of samples (1152 in MPEG-1 Layer III). So frame k starts at sample k × 1152, whatever its
 * size in bytes, and two files encoded the same way line up frame for frame, even at a variable
 * bitrate. A run of whole frames is itself a playable MP3, which decodeAudioData takes.
 *
 * The first frame of a file from LAME or ffmpeg is a silent Xing/Info frame with the number of
 * frames and the encoder's delay and padding, which tell where the original sound starts and
 * stops (gapless playback).
 */

const BITRATES = {
    mpeg1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
    mpeg2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const SAMPLE_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/** The Layer III frame header at byte i: { size, samples, sampleRate, mpeg1, sideInfo } or null */
export function frameAt(bytes, i) {
    if (i + 4 > bytes.length || bytes[i] !== 0xff || (bytes[i + 1] & 0xe0) !== 0xe0) return null;
    const version = (bytes[i + 1] >> 3) & 3;           // 3 MPEG-1, 2 MPEG-2, 0 MPEG-2.5
    const layer = (bytes[i + 1] >> 1) & 3;             // 1 = Layer III
    const bitrateIndex = bytes[i + 2] >> 4;
    const rateIndex = (bytes[i + 2] >> 2) & 3;
    if (version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return null;
    const mpeg1 = version === 3;
    const kbps = (mpeg1 ? BITRATES.mpeg1 : BITRATES.mpeg2)[bitrateIndex];
    const sampleRate = SAMPLE_RATES[version][rateIndex];
    const padding = (bytes[i + 2] >> 1) & 1;
    const mono = (bytes[i + 3] >> 6) === 3;
    const crc = !(bytes[i + 1] & 1);
    return {
        size: Math.floor(((mpeg1 ? 144000 : 72000) * kbps) / sampleRate) + padding,
        samples: mpeg1 ? 1152 : 576,
        sampleRate,
        // Where the side info starts (after the header and its CRC), and how long it is
        sideInfo: 4 + (crc ? 2 : 0),
        sideInfoSize: mpeg1 ? (mono ? 17 : 32) : (mono ? 9 : 17),
    };
}

/** Bytes taken by an ID3v2 tag at the start (0 if none) */
function id3Size(bytes) {
    if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return 0;
    const size = (bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9];
    return 10 + size + (bytes[5] & 0x10 ? 10 : 0);
}

/**
 * What the start of a file says about it — give it the first few KB.
 *
 *   start        byte where the first audio frame begins (after the ID3 tag and the Info frame)
 *   frames       audio frames in the file (null if there is no Info frame)
 *   samples      samples per frame, sampleRate
 *   delay        samples before the original sound starts, decoder delay (529) included
 *   length       samples of original sound (null if not known)
 */
export function readHeader(bytes) {
    let i = id3Size(bytes);
    // Find the first frame (two headers in a row, so a stray 0xFF in the tag isn't taken for one)
    while (i < bytes.length - 4) {
        const f = frameAt(bytes, i);
        if (f && frameAt(bytes, i + f.size)) break;
        i++;
    }
    const first = frameAt(bytes, i);
    if (!first) throw new Error('No MP3 frames found');

    const info = { start: i, frames: null, samples: first.samples, sampleRate: first.sampleRate, delay: 576 + 529, length: null };

    // The Xing/Info frame sits right after the side info of the first frame
    const at = i + first.sideInfo + first.sideInfoSize;
    const tag = String.fromCharCode(...bytes.subarray(at, at + 4));
    if (tag !== 'Xing' && tag !== 'Info') return info;

    const word = (k) => ((bytes[k] << 24) | (bytes[k + 1] << 16) | (bytes[k + 2] << 8) | bytes[k + 3]) >>> 0;
    const flags = word(at + 4);
    let k = at + 8;
    if (flags & 1) { info.frames = word(k); k += 4; }
    if (flags & 2) k += 4;      // bytes
    if (flags & 4) k += 100;    // seek table
    if (flags & 8) k += 4;      // quality
    info.start = i + first.size;

    // The LAME tag: encoder delay and padding, 12 bits each, 21 bytes in
    const lame = String.fromCharCode(...bytes.subarray(k, k + 4));
    if ((lame === 'LAME' || lame === 'Lavc' || lame === 'Lavf') && info.frames) {
        const d = bytes.subarray(k + 21, k + 24);
        const delay = (d[0] << 4) | (d[1] >> 4);
        const padding = ((d[1] & 0x0f) << 8) | d[2];
        info.delay = delay + 529;
        info.length = info.frames * info.samples - delay - padding;
    } else if (info.frames) {
        info.length = info.frames * info.samples - info.delay;
    }
    return info;
}
