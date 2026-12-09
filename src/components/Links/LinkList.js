'use client';

import Link from "next/link";
import { format } from "date-fns";
import { projects } from "@/data/projects";
import { useToday } from "@/hooks/useToday";
import { formatDates } from "@/utilities/formatDates";
import Label from "@/components/UI/Label";
import Text from "@/components/UI/Text";

// Only the works that can be listened to (a player, src/player/players.js), each linking straight into its
// player: /<slug>?lyt. Opened works only, by the visitor's date (useToday), so the page stays right between
// deploys: those that can be experienced now (open or permanent) first, then the rest, newest first (data order)
function listenable(today) {
    const day = format(today, "yyyy-MM-dd"); // local date, not UTC
    const works = projects.filter((p) => p.player && p.startDate <= day);
    const isOpen = (p) => !p.endDate || p.endDate >= day;

    return {
        now: works.filter(isOpen),
        earlier: works.filter((p) => !isOpen(p)),
    };
}

export default function LinkList() {
    const today = useToday();
    const { now, earlier } = listenable(today);

    return (
        <article className="mx-auto max-w-md px-gutter pt-16 pb-24 md:pb-16 animate-fade-in">
            <Text size="lead" as="h1" className="mb-10">Lyt til værkerne</Text>

            {now.length > 0 && (
                <Group label="Kan opleves nu">
                    {now.map((p) => <WorkRow key={p.slug} project={p} />)}
                </Group>
            )}

            {earlier.length > 0 && (
                <Group label="Tidligere værker">
                    {earlier.map((p) => <WorkRow key={p.slug} project={p} />)}
                </Group>
            )}
        </article>
    );
}

function Group({ label, children }) {
    return (
        <section className="mb-10">
            <Label as="h2" className="mb-3">{label}</Label>
            <ul className="flex flex-col gap-2">{children}</ul>
        </section>
    );
}

// The group says whether it can be experienced now, so each row shows its dates
function WorkRow({ project }) {
    const { slug, title, location, kommune, coverImageSmall, startDate, endDate } = project;

    return (
        <li>
            <Link href={`/${slug}?lyt`} className="flex items-center gap-3 p-2 bg-soft md:hover:bg-ink md:hover:text-paper">
                <div className="relative shrink-0 w-24 aspect-video overflow-hidden bg-muted">
                    {coverImageSmall && <img src={coverImageSmall} alt="" loading="lazy" className="absolute size-full object-cover" />}
                </div>
                <div className="min-w-0 flex flex-col gap-1">
                    <Text as="h3" className="truncate">{title}</Text>
                    <Text size="small" className="truncate text-hard">{`${location}, ${kommune}`}</Text>
                    <Label>{formatDates(startDate, endDate)}</Label>
                </div>
            </Link>
        </li>
    );
}
