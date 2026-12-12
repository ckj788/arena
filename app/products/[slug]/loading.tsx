import PublicSiteHeader from "@/app/components/PublicSiteHeader";

export default function ProductProfileLoading() {
  return (
    <div className="catalogue">
      <PublicSiteHeader activePage="discover" actionHref="/products" actionLabel="All products" />
      <main aria-busy="true" className="catalogue-page product-profile motion-safe:animate-pulse">
        <span className="sr-only">Loading product profile</span>
        <div className="profile-path"><div className="h-4 w-52 rounded bg-stone-200" /></div>
        <div className="profile-heading">
          <div className="product-mark product-mark--large bg-stone-200" />
          <div className="mt-3 h-14 w-3/4 rounded bg-stone-200" />
          <div className="profile-intro h-6 w-4/5 rounded bg-stone-100" />
          <div className="profile-actions h-12 w-40 rounded bg-stone-200" />
        </div>
        <div className="grid gap-9 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="aspect-video rounded-xl bg-stone-200/60" />
          <div className="h-64 rounded-xl bg-stone-100" />
        </div>
      </main>
    </div>
  );
}
