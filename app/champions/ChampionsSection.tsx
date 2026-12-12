import type { Product } from "@/lib/mockData";
import Link from "@/app/components/NavigationLink";
import { publicHttpUrl } from "@/lib/site";
import { productLinkRel } from "@/lib/productSafety";

interface Props {
  pastChampions: Product[];
  renderLogo: (logo: string, className?: string) => React.ReactNode;
}

export default function ChampionsSection({
  pastChampions,
  renderLogo
}: Props) {
  return (
    <>
    {/* THE HALL OF VALOR — HISTORIC CHAMPIONS */}
    <section id="champions-section" className="scroll-mt-32 py-10 md:py-14">
      <div data-home-reveal="champions-heading" data-route-enter="left" className="exhibition-route-heading exhibition-champions-heading mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="text-left">
          <p className="exhibition-kicker mb-5">Hall of Valor</p>
          <h1 className="text-zinc-950">
            Champions
          </h1>
          <p className="text-sm text-zinc-600 mt-3">
            Meet the products that won their Arena runs.
          </p>
        </div>
        <Link href="/arena" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#89591e] hover:underline">Explore the Arena <span aria-hidden="true">→</span></Link>
      </div>

      {pastChampions && pastChampions.length > 0 ? (
        <div className="exhibition-champions-grid">
          {pastChampions.map((c, idx) => (
            <div
              key={c.id}
              data-home-reveal={`champion-${c.id}`}
              data-route-enter="up"
              style={{ "--route-delay": `${140 + (idx % 4) * 70}ms` } as React.CSSProperties}
              className="exhibition-champion border hover:border-zinc-300 hover:-translate-y-1 transition-[background-color,border-color,box-shadow,translate] duration-300 flex flex-col justify-between"
            >
              {idx === 0 && (
                <svg className="champion-engraving" viewBox="0 0 180 150" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <path d="M57 28h66c0 33-10 60-33 65-23-5-33-32-33-65ZM57 36H36c0 21 12 35 30 37m57-37h21c0 21-12 35-30 37M86 93v15l-14 9h36l-14-9V93M66 123h48" />
                  <path d="m90 40 4 10 11 1-8 8 2 11-9-6-9 6 2-11-8-8 11-1Z" />
                  {[1, -1].map(sign => (
                    <g key={sign} transform={sign < 0 ? "translate(180 0) scale(-1 1)" : undefined}>
                      <path d="M31 64q-9 44 40 70" />
                      <path fill="currentColor" stroke="none" d="M31 78Q16 72 17 56q15 9 14 22m3 17Q16 93 12 78q15 3 22 17m8 16q-19 1-25-11 16-1 25 11m15 14q-17 6-28-4 16-6 28 4M34 93q-3-11 5-17 5 10-5 17m9 16q-8-13 0-24 6 14 0 24m12 14q-10-12-5-23 9 8 5 23" />
                    </g>
                  ))}
                </svg>
              )}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-2xl flex items-center justify-center">
                    {renderLogo(c.logo, "w-8 h-8")}
                  </span>
                  <span className="border border-zinc-200 text-[9px] font-mono px-2 py-0.5 uppercase bg-zinc-100 text-zinc-700 rounded tracking-wider font-semibold">
                    SEASON {String(idx + 1).padStart(2, "0")}
                  </span>
                </div>
                <Link
                  href={`/products/${encodeURIComponent(c.id)}`}
                  className="font-sans text-xs hover:underline uppercase block mb-1 text-zinc-950 font-bold tracking-wide hover:text-[#89591e] transition"
                >
                  {c.title}
                </Link>
                <p className="text-sm leading-relaxed line-clamp-2 mb-4 text-zinc-600 font-sans">{c.tagline}</p>
              </div>

              <div className="flex items-center justify-between border-t border-zinc-200/80 pt-3.5 text-[10px] font-mono text-zinc-500">
                <div className="flex items-center space-x-2">
                  <img src={c.makerAvatar} alt="Maker" className="w-5 h-5 border border-zinc-200 rounded-md shrink-0 object-cover" />
                  <a
                    href={`https://x.com/${c.makerTwitter.replace(/^@/, "")}`}
                    target="_blank"
                    rel="ugc noopener noreferrer"
                    className="hover:underline font-semibold text-zinc-600 hover:text-zinc-950"
                  >
                    {c.makerTwitter}
                  </a>
                </div>
                {publicHttpUrl(c.url) ? (
                  <a
                    href={publicHttpUrl(c.url)}
                    target="_blank"
                    rel={productLinkRel(c)}
                    className="text-xs font-medium underline text-zinc-900 hover:text-[#89591e] font-semibold transition-colors"
                  >
                    Visit website ↗
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div data-home-reveal="champions-empty" data-route-enter="up" style={{ "--route-delay": "140ms" } as React.CSSProperties} className="exhibition-champions-empty border p-10 sm:p-16 text-center text-zinc-500 font-mono text-xs mx-auto flex flex-col items-center justify-center space-y-3">
          <svg className="w-8 h-8 text-zinc-400 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
          </svg>
          <span>No champions yet.</span>
          <span className="text-[10px] text-zinc-600">Winners will appear here after the first Arena run.</span>
        </div>
      )}
    </section>

    {/* HOW IT WORKS SECTION */}
    <section id="how-it-works-section" className="scroll-mt-32 py-12 md:py-16 border-t border-zinc-200/80">
      <div data-home-reveal="how-heading" data-route-enter="left" className="mb-12">
        <h2 className="exhibition-section-title">How it works</h2>
      </div>
      <div data-home-reveal="how-steps" className="grid grid-cols-1 gap-8 md:grid-cols-3">
        {[
          ["Publish your product", "Your first listing is free. Add a profile so people can discover your product and visit your site."],
          ["Join the Arena", "Choose Join Arena in your Dashboard. At midnight in New York, the largest ready group of 16, 8, 4 or 2 products competes."],
          ["Learn from each match", "Voters leave feedback for both products. Winners advance, and every maker keeps their profile and feedback."],
        ].map(([title, body], index) => (
          <div key={title} data-route-enter="up" style={{ "--route-delay": `${140 + index * 70}ms` } as React.CSSProperties}>
            <p className="exhibition-kicker">Step 0{index + 1}</p>
            <h3 className="mt-4 mb-2 text-lg font-semibold tracking-tight">{title}</h3>
            <p className="text-sm text-[#645f55] leading-6">{body}</p>
          </div>
        ))}
      </div>
    </section>
    </>
  );
}
