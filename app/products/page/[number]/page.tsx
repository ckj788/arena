import { cache } from "react";
import { notFound } from "next/navigation";
import { CollectionGrid, DirectoryCollection, collectionMetadata, productEntries } from "@/app/components/DirectoryCollection";
import { directoryPath, DIRECTORY_PAGE_SIZE } from "@/lib/directoryPages";
import { getDirectoryProducts } from "@/lib/server/productDirectory";
import DirectoryPagination from "../../DirectoryPagination";

export const revalidate = 3600;
type Props = { params: Promise<{ number: string }> };

export async function generateStaticParams() {
  const pages = Math.ceil((await getDirectoryProducts()).length / DIRECTORY_PAGE_SIZE);
  return Array.from({ length: pages - 1 }, (_, i) => ({ number: String(i + 2) }));
}

const loadPage = cache(async (number: string) => {
  if (number === "1" || !/^[1-9]\d*$/.test(number)) notFound();
  const page = Number(number);
  const products = await getDirectoryProducts();
  const start = (page - 1) * DIRECTORY_PAGE_SIZE;
  if (start >= products.length) notFound();
  const items = products.slice(start, start + DIRECTORY_PAGE_SIZE);
  const collection = {
    name: `Indie Product Directory — Page ${page}`, path: directoryPath(page),
    description: `Browse launches ${start + 1}–${start + items.length} in the Indie Clash directory. Explore product profiles, meet the makers and visit their websites.`,
  };
  return { collection, items, page, total: products.length };
});

export async function generateMetadata({ params }: Props) {
  return collectionMetadata((await loadPage((await params).number)).collection);
}

export default async function DirectoryPage({ params }: Props) {
  const { collection, items, page, total } = await loadPage((await params).number);
  return <DirectoryCollection collection={collection} entries={productEntries(items)} parents={[]}
    heading={<>Indie product <em>directory.</em></>}>
    <div className="directory-tools">
      <h2>Page {page}</h2><span className="directory-count">{total} products</span>
    </div>
    <CollectionGrid products={items} />
    <DirectoryPagination current={page} total={total} />
  </DirectoryCollection>;
}
