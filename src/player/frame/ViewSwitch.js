'use client';

/**
 * The switch between a work's views (player.views: its own interface and the timeline, Kanon i G3),
 * at the top right of the player, in every view (PlayerShell puts it there). The sound goes on from
 * where it was, playing if it was (switchView in AudioContext.js).
 */

import { useAudio } from '@/player/AudioContext';
import Label from '@/components/UI/Label';

const NAMES = { timeline: 'Tidslinje', quad: '3D' };

export default function ViewSwitch() {
    const { currentTrack, switchView } = useAudio();
    const views = currentTrack?.player?.views;
    if (!views) return null;
    const current = currentTrack.player.interface;

    return (
        <div role='group' aria-label='Visning' className='absolute z-20 top-14 right-gutter flex'>
            {views.map((view) => {
                const on = view === current;
                return (
                    <button
                        key={view}
                        aria-pressed={on}
                        onClick={() => switchView(view)}
                        className={`flex items-center px-2 py-1.5 transition-colors ${on ? 'bg-paper text-ink cursor-default' : 'bg-ink/70 backdrop-blur-sm text-paper cursor-pointer md:hover:bg-shade'}`}
                    >
                        <Label size='lg'>{NAMES[view] ?? view}</Label>
                    </button>
                );
            })}
        </div>
    );
}
