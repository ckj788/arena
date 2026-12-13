import Link from "@/app/components/NavigationLink";
import { notFound } from "next/navigation";
import { DirectoryCollection, collectionMetadata } from "@/app/components/DirectoryCollection";
import { getDirectoryProducts } from "@/lib/server/productDirectory";
import { publicCategories } from "@/lib/directoryPages";

export const revalidate = 3600;
const collection = {
  name: "Indie Product Categories", path: "/categories",
  description: "Browse independent software by category. Explore recent launches and compare tools for design, development, marketing and more.",
};
export const metadata = collectionMetadata(collection);

export default async function CategoriesPage() {
  const categories = publicCategories(await getDirectoryProducts());
  if (!categories.length) notFound();
  const entries = categories.map(({ slug, name }) => ({ name, path: `/categories/${slug}` }));
  return <DirectoryCollection collection={collection} parents={[]} entries={entries}
    heading={<>Explore by <em>category.</em></>}>
    <div className="directory-grid">
      {categories.map(({ slug, name, products, intro }) => (
        <Link key={slug} href={`/categories/${slug}`} prefetch={false}
          className="group flex flex-col rounded-xl border border-[#ded9cf] bg-[#fffefa] p-6 transition-colors hover:border-[#ae804b]">
          <div className="flex items-center justify-between">
            <span className="exhibition-kicker">{products.length} products</span>
            <span aria-hidden="true" className="text-[#89591e] motion-safe:transition-transform group-hover:translate-x-1">→</span>
          </div>
          <h2 className="mt-5 text-2xl">{name}</h2>
          <p className="mt-2 text-sm leading-6 text-[#69645c]">{intro}</p>
        </Link>
      ))}
    </div>
  </DirectoryCollection>;
}
