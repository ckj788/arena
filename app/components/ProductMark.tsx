"use client";

import { trustedProductImageUrl } from "@/lib/site";

const themes = [
  "bg-[#f7e9d3] text-[#85521b]", "bg-[#e2efeb] text-[#265b56]",
  "bg-[#eee8f5] text-[#60477c]", "bg-[#e6edf7] text-[#304e75]",
  "bg-[#f8e5de] text-[#904d3b]", "bg-[#ebedda] text-[#545e2b]",
];

export default function ProductMark({ logo, title, size = "normal", eager = false }: {
  logo?: string;
  title: string;
  size?: "small" | "normal" | "large";
  eager?: boolean;
}) {
  const image = trustedProductImageUrl(logo);
  const symbol = logo && logo.length <= 8 && !/[:/]/.test(logo) && logo !== "🚀" ? logo : null;
  const initial = Array.from(title.trim())[0]?.toUpperCase() || "I";
  const hash = Array.from(title).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <span className={`product-mark product-mark--${size} ${themes[hash % themes.length]}`}>
      <span aria-hidden="true">{symbol || initial}</span>
      {image && <img key={image} src={image} alt={`${title} logo`} loading={eager ? "eager" : "lazy"}
        decoding="async" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}
