'use client';

/**
 * A work's 3D scene behind the timeline (player.scene, Kanon i G3), in place of the photo. The sound is
 * the work's one file in the audio element; the scene reads where it is (audioTime) to show the sound,
 * and nothing sounds in it while it is paused.
 *
 * The scene is moved in with the pointer, a finger or the wheel (its own); the keys here: ←/→ turn,
 * ↑/↓ go down into it and back up. Not on the timeline's line, where ←/→ spool. Space and 1–9 are the
 * timeline's.
 *
 * @param {object} track  The work: its scene is scenes[track.slug] (src/player/vaerker/scenes.js), given its player
 */

import { useEffect, useMemo, useRef } from 'react';
import { scenes } from '@/player/vaerker/scenes';
import { useAudio } from '@/player/AudioContext';
import { keyIsTaken } from '@/player/frame/keys';

export default function SceneBehind({ track }) {
    const { audioTime, isPlaying } = useAudio();
    const Scene = scenes[track.slug];

    /** The sound as the scene reads it each frame: where the file is, and whether it plays */
    const playingRef = useRef(isPlaying);
    useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);
    const sound = useMemo(() => ({ time: audioTime, playing: () => playingRef.current }), [audioTime]);

    /* ---------- THE KEYS: turning and going down ---------- */

    const turnRef = useRef(0);
    const zoomRef = useRef(0);
    useEffect(() => {
        const onKey = (e) => {
            if (keyIsTaken(e) || e.target?.closest?.('[role="slider"]')) return;
            if (e.key === 'ArrowLeft') turnRef.current -= Math.PI / 12;
            if (e.key === 'ArrowRight') turnRef.current += Math.PI / 12;
            if (e.key === 'ArrowUp') { e.preventDefault(); zoomRef.current = Math.min(1, zoomRef.current + 0.25); }
            if (e.key === 'ArrowDown') { e.preventDefault(); zoomRef.current = Math.max(0, zoomRef.current - 0.25); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    if (!Scene) return null;
    return <Scene player={track.player} sound={sound} turnRef={turnRef} zoomRef={zoomRef} />;
}
