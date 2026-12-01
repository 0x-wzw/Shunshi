import Link from "next/link";
import { ALL_BOOKS, TOTAL_PARAGRAPHS, getBookBySlug, searchClassics } from "@/lib/classics";

export const metadata = { title: "古籍 · Classical Library | Shunshi" };

/**
 * Public-domain Zi Wei classics (《紫微斗数全书》《紫微斗数全集》《骨髓赋》), with full-text search.
 * Server-rendered; ?book=<slug> opens a book, ?q=<text> searches all paragraphs.
 */
export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ book?: string; q?: string }> }) {
    const { book: slug, q } = await searchParams;
    const book = slug ? getBookBySlug(slug) : null;
    const query = (q ?? "").trim().slice(0, 40);
    const hits = query ? searchClassics(query, 40) : [];

    return (
        <div className="min-h-screen">
            <main className="mx-auto max-w-4xl px-4 py-8 text-[var(--fg)]">
                <header className="mb-8 border-b border-[var(--border)] pb-4">
                    <h1 className="font-serif-cn text-4xl font-bold text-[var(--navy)]">古籍</h1>
                    <p className="mt-2 font-display text-sm text-[var(--gold)]">Classical Library</p>
                    <p className="mt-2 text-sm text-[var(--muted)]">
                        {ALL_BOOKS.length} public-domain texts · {TOTAL_PARAGRAPHS} paragraphs · source: ziwei-doushu (public domain)
                    </p>
                </header>

                <form className="mb-6 flex gap-2" action="/library">
                    <input name="q" defaultValue={query} placeholder="搜索原文 · e.g. 七杀朝斗, 化忌, 夫妻"
                        className="shunshi-input flex-1" />
                    <button className="shunshi-btn-primary">Search</button>
                </form>

                {query ? (
                    <section className="space-y-3">
                        <h2 className="text-sm font-semibold text-slate-500">{hits.length} result(s) for 「{query}」</h2>
                        {hits.map((h) => (
                            <Link key={h.paragraphId} href={`/library?book=${h.bookSlug}#${h.paragraphId}`} className="shunshi-panel block transition hover:border-[var(--gold)]">
                                <div className="mb-1 text-xs text-[#C8A75B]">{h.bookTitle} · {h.chapterTitle}</div>
                                {/* snippet is HTML-escaped by searchClassics; only <mark> is injected */}
                                <p className="leading-relaxed [&_mark]:bg-amber-100" dangerouslySetInnerHTML={{ __html: h.snippet }} />
                            </Link>
                        ))}
                    </section>
                ) : book ? (
                    <article>
                        <Link href="/library" className="text-xs text-slate-500">← All books</Link>
                        <h2 className="mt-2 font-display text-2xl font-bold">{book.title}</h2>
                        <p className="mb-6 text-sm text-slate-500">{book.dynasty} · {book.author} — {book.intro}</p>
                        {book.chapters.map((c) => (
                            <section key={c.title} className="mb-6">
                                <h3 className="mb-2 text-[var(--navy)] font-semibold">{c.title}{c.subtitle ? ` · ${c.subtitle}` : ""}</h3>
                                <div className="space-y-2 shunshi-panel">
                                    {c.paragraphs.map((p) => <p key={p.id} id={p.id} className="leading-relaxed">{p.text}</p>)}
                                </div>
                            </section>
                        ))}
                    </article>
                ) : (
                    <section className="grid gap-4 sm:grid-cols-3">
                        {ALL_BOOKS.map((b) => (
                            <Link key={b.slug} href={`/library?book=${b.slug}`} className="shunshi-panel block transition hover:border-[var(--gold)]">
                                <div className="font-display text-lg font-bold">{b.title}</div>
                                <div className="mt-1 text-xs text-slate-500">{b.dynasty} · {b.author}</div>
                                <p className="mt-2 text-sm text-slate-600">{b.intro}</p>
                            </Link>
                        ))}
                    </section>
                )}
            </main>
        </div>
    );
}
