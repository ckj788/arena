import { notFound } from "next/navigation";
import { cache } from "react";
import Link from "@/app/components/NavigationLink";
import { CollectionGrid, DirectoryCollection, collectionMetadata, productEntries } from "@/app/components/DirectoryCollection";
import { getDirectoryProducts } from "@/lib/server/productDirectory";
import { publicCategories } from "@/lib/directoryPages";

export const revalidate = 3600;
type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return publicCategories(await getDirectoryProducts()).map(({ slug }) => ({ slug }));
}

const loadCategory = cache(async (slug: string) => {
  const categories = publicCategories(await getDirectoryProducts());
  const topic = categories.find(item => item.slug === slug);
  if (!topic) notFound();
  const collection = { name: topic.name, path: `/categories/${slug}`, description: topic.intro };
  return { topic, collection };
});

export async function generateMetadata({ params }: Props) {
  return collectionMetadata((await loadCategory((await params).slug)).collection);
}

export default async function CategoryPage({ params }: Props) {
  const { topic, collection } = await loadCategory((await params).slug);
  return <DirectoryCollection collection={collection} entries={productEntries(topic.products)}
    parents={[{ name: "Categories", path: "/categories" }]} heading={<>{topic.name}<em>.</em></>}>
    <div className="mb-7 border-l-2 border-[#b88a4d] pl-4 text-sm leading-6 text-[#69645c]">
      <strong className="mr-2 font-medium text-[#28251f]">How to compare</strong>{topic.tip}
    </div>
    <div className="directory-tools">
      <h2>Latest launches</h2><span className="directory-count">{topic.products.length} products</span>
    </div>
    <CollectionGrid products={topic.products} />
    <div className="mt-10 flex flex-wrap gap-6">
      <Link href="/categories" className="catalogue-link">Browse all categories →</Link>
      <Link href="/resources/tools-for-solopreneurs" className="catalogue-link">How to evaluate a new tool →</Link>
    </div>
  </DirectoryCollection>;
}
