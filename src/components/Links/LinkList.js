'use client';

import Link from "next/link";
import { format } from "date-fns";
import { projects } from "@/data/projects";
import { useToday } from "@/hooks/useToday";
import Logo from "@/components/UI/Logo";
import Label from "@/components/UI/Label";
import Text from "@/components/UI/Text";

// The works that can be listened to (a player, src/player/players.js), each linking straight into its player:
// /<slug>?lyt. Opened works only, by the visitor's date (useToday), so the list stays right between deploys:
// those that can be experienced now first (marked), then the rest, newest first (data order)
function listenable(today) {
    const day = format(today, "yyyy-MM-dd"); // local date, not UTC
    const isOpen = (p) => !p.endDate || p.endDate >= day;
    const works = projects
        .filter((p) => p.player && p.startDate <= day)
        .map((p) => ({ ...p, open: isOpen(p) }));
    return [...works.filter((p) => p.open), ...works.filter((p) => !p.open)];
}

export default function LinkList() {
    const works = listenable(useToday());

    return (
        <article className="mx-auto max-w-sm px-4 py-10 animate-fade-in">
            <header className="flex flex-col items-center gap-3 mb-8">
                <Link href="/" aria-label="Genhør"><Logo /></Link>
                <Text as="h1" className="text-hard">Lyt til værkerne</Text>
            </header>

            <ul className="flex flex-col gap-2">
                {works.map(({ slug, title, name, coverImageSmall, open }) => (
                    <li key={slug}>
                        <Link href={`/${slug}?lyt`} className="flex items-center gap-3 p-1.5 pr-4 rounded-xl bg-soft active:bg-muted md:hover:bg-muted">
                            <img src={coverImageSmall} alt="" loading="lazy" className="shrink-0 size-14 rounded-lg object-cover bg-muted" />
                            <div className="min-w-0 flex-1">
                                <Text as="h2" className="truncate">{title}</Text>
                                <Text size="small" className="truncate text-hard">{name}</Text>
                            </div>
                            {open && <Label className="shrink-0 px-2 py-1 rounded-full bg-ink text-paper">Nu</Label>}
                        </Link>
                    </li>
                ))}
            </ul>
        </article>
    );
}
