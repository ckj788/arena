import Link from "@/app/components/NavigationLink";
import { directoryPath, DIRECTORY_PAGE_SIZE } from "@/lib/directoryPages";

export default function DirectoryPagination({ current, total }: { current: number; total: number }) {
  const pages = Math.ceil(total / DIRECTORY_PAGE_SIZE);
  if (pages <= 1) return null;
  const numbers = new Set([1, current - 2, current - 1, current, current + 1, current + 2, pages]);
  const visible = [...numbers].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  return <nav aria-label="Product directory pages" className="mt-9 flex flex-wrap items-center gap-2 border-t border-[#ded9cf] pt-6 text-sm">
    <span className="mr-3 text-[#69645c]">Browse by page</span>
    {visible.map((page, i) => <span key={page} className="flex items-center gap-2">
      {i > 0 && page - visible[i - 1] > 1 && <span aria-hidden="true">…</span>}
      {page === current
        ? <span className="grid size-10 place-items-center rounded-md bg-[#292621] text-white" aria-current="page">{page}</span>
        : <Link href={directoryPath(page)} prefetch={false} aria-label={`Page ${page}`}
            rel={page === current + 1 ? "next" : page === current - 1 ? "prev" : undefined}
            className="grid size-10 place-items-center rounded-md border border-[#ded9cf] hover:border-[#ae804b]">{page}</Link>}
    </span>)}
  </nav>;
}
