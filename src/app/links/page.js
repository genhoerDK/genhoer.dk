import LinkList from "@/components/Links/LinkList";

// Link-in-bio page for Instagram: genhoer.dk/links. Links straight into the player of each work with sound,
// from the same data as the site, so a new work appears here by itself. Not indexed: it repeats the site.
export const metadata = {
    title: "Links",
    description: "Lyt til Genhørs lydværker.",
    alternates: { canonical: "/links" },
    robots: { index: false, follow: true },
};

export default function Links() {
    return <LinkList />;
}
