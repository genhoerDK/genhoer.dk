// genhoer.dk/afspillere.json: the works that have their own entry in src/player/players.js, by slug, with their
// interface ({ "tvaerveje": "walk", ... }), or, for a work on the timeline too, its interface and the timeline
// ({ "kanon-i-g3": ["quad", "timeline"] }). The dashboard in genhoer-data reads it so it only offers a sound file
// and segments for a work that plays on the timeline. Written once at build time.
import { players, ownInterface } from '@/player/players';
import { DEFAULT_INTERFACE } from '@/player/interfaces/registry';

export const dynamic = 'force-static';

export function GET() {
    return Response.json(Object.fromEntries(Object.entries(players).map(([slug, p]) => {
        const name = p.interface ?? DEFAULT_INTERFACE;
        return [slug, ownInterface(p) && p.timeline ? [name, DEFAULT_INTERFACE] : name];
    })));
}
