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
        <div className="min-h-screen bg-[#F8FAFC]">
            <main className="mx-auto max-w-4xl px-4 py-8 text-[#111827]">
                <header className="mb-6 border-b-2 border-[#C8A75B] pb-4">
                    <h1 className="font-display text-3xl font-bold">古籍 · Classical Library</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {ALL_BOOKS.length} public-domain texts · {TOTAL_PARAGRAPHS} paragraphs · source: ziwei-doushu (public domain)
                    </p>
                </header>

                <form className="mb-6 flex gap-2" action="/library">
                    <input name="q" defaultValue={query} placeholder="搜索原文 · e.g. 七杀朝斗, 化忌, 夫妻"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#C8A75B] focus:outline-none" />
                    <button className="rounded-lg bg-[#111827] px-4 py-2 text-sm font-semibold text-[#C8A75B]">Search</button>
                </form>

                {query ? (
                    <section className="space-y-3">
                        <h2 className="text-sm font-semibold text-slate-500">{hits.length} result(s) for 「{query}」</h2>
                        {hits.map((h) => (
                            <Link key={h.paragraphId} href={`/library?book=${h.bookSlug}#${h.paragraphId}`} className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-[#C8A75B]">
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
                                <h3 className="mb-2 border-l-4 border-[#C8A75B] pl-2 font-semibold">{c.title}{c.subtitle ? ` · ${c.subtitle}` : ""}</h3>
                                <div className="space-y-2 rounded-xl bg-white p-4">
                                    {c.paragraphs.map((p) => <p key={p.id} id={p.id} className="leading-relaxed">{p.text}</p>)}
                                </div>
                            </section>
                        ))}
                    </article>
                ) : (
                    <section className="grid gap-4 sm:grid-cols-3">
                        {ALL_BOOKS.map((b) => (
                            <Link key={b.slug} href={`/library?book=${b.slug}`} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-[#C8A75B]">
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
