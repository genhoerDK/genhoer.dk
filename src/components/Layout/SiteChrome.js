'use client';

import { usePathname } from "next/navigation";

// Pages that stand alone, without the header, the toolbar, the map and the player (the layout's chrome).
// /links: the link-in-bio page for Instagram, which only leads on to the works
const BARE_PAGES = ["/links"];

export default function SiteChrome({ children }) {
    const pathname = usePathname();
    return BARE_PAGES.includes(pathname) ? null : children;
}
