'use client';

import Link from "next/link";
import { format } from "date-fns";
import { projects } from "@/data/projects";
import { useToday } from "@/hooks/useToday";
import Logo from "@/components/UI/Logo";
import Text from "@/components/UI/Text";

// The works that can be listened to (a player, src/player/players.js), each linking straight into its player:
// /<slug>?lyt. Opened works only, by the visitor's date (useToday), so the list stays right between deploys:
// those that can be experienced now first, then the rest, newest first (data order)
function listenable(today) {
    const day = format(today, "yyyy-MM-dd"); // local date, not UTC
    const isOpen = (p) => !p.endDate || p.endDate >= day;
    const works = projects.filter((p) => p.player && p.startDate <= day);
    return [...works.filter(isOpen), ...works.filter((p) => !isOpen(p))];
}

export default function LinkList() {
    const works = listenable(useToday());

    return (
        <article className="mx-auto max-w-sm px-4 py-10 animate-fade-in">
            <header className="flex flex-col items-center gap-3 mb-8">
                <Link href="/" aria-label="Genhør"><Logo /></Link>
                <Text as="h1" className="text-hard">Lyt til værkerne</Text>
            </header>

            <ul className="grid grid-cols-2 gap-x-2 gap-y-5">
                {works.map(({ slug, title, name, coverImageSmall }) => (
                    <li key={slug}>
                        <Link href={`/${slug}?lyt`} className="block active:opacity-70 md:hover:opacity-70">
                            <img src={coverImageSmall} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover bg-soft" />
                            <Text as="h2" className="mt-2 leading-tight">{title}</Text>
                            <Text size="small" className="text-hard">{name}</Text>
                        </Link>
                    </li>
                ))}
            </ul>
        </article>
    );
}
