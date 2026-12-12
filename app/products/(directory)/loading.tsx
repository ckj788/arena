import PublicSiteHeader from "@/app/components/PublicSiteHeader";

export default function ProductsLoading() {
  return (
    <div className="catalogue">
      <PublicSiteHeader activePage="discover" />
      <main aria-busy="true" className="catalogue-page motion-safe:animate-pulse">
        <span className="sr-only">Loading product directory</span>
        <div className="catalogue-heading">
          <div className="w-full space-y-5">
            <div className="h-3 w-40 rounded bg-stone-200" />
            <div className="h-14 w-3/5 rounded bg-stone-200" />
            <div className="h-4 w-2/5 rounded bg-stone-200" />
          </div>
        </div>
        <div className="directory-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="directory-card min-h-56 gap-5">
              <div className="flex gap-4">
                <div className="size-12 rounded-xl bg-stone-100" />
                <div className="mt-2 h-5 w-1/2 rounded bg-stone-100" />
              </div>
              <div className="h-10 rounded bg-stone-100" />
              <div className="h-4 w-1/3 rounded bg-stone-100" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
