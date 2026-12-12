"use client";

import { useState } from "react";

export default function CopyTemplate({ text }: { text: string }) {
  const [status, setStatus] = useState("");
  return <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
    <button type="button" className="min-h-10 rounded border border-[#d8c6a7] bg-white px-3 font-medium hover:border-[#95652c]"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setStatus("Copied");
        } catch {
          setStatus("Select the text above to copy it manually.");
        }
      }} onBlur={() => setStatus("")}>Copy template</button>
    <span role="status">{status}</span>
  </div>;
}
