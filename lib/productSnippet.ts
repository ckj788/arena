import type { Product } from "./mockData";
import { pricingLabel, profileCategoryLabel } from "./productTaxonomy";
import { publicHttpUrl } from "./site";

function clean(text = "") {
  return text.replace(/\s+/g, " ").trim();
}

function shorten(text: string, limit: number) {
  const chars = Array.from(text);
  if (chars.length <= limit) return text;
  const cut = chars.slice(0, limit - 1).join("");
  const sentence = cut.match(/^.*[.!?。！？](?=\s)/u)?.[0];
  if (sentence && sentence.length >= limit * 0.65) return sentence;
  const words = cut.replace(/\s+\S*$/, "");
  return (words.length >= limit * 0.7 ? words : cut).replace(/[\s,;:–-]+$/, "") + "…";
}

export function productSnippet(product: Product, sharedTitle: boolean) {
  const name = clean(product.title);
  const category = profileCategoryLabel(product.category);
  const site = publicHttpUrl(product.url);
  const domain = site && new URL(site).hostname.replace(/^www\./, "");
  const identity = sharedTitle ? domain || product.id : "";
  const maker = clean(product.makerName);
  const tagline = clean(product.tagline);
  const distinct = (s: string) => s.length >= 12 && s.toLowerCase() !== name.toLowerCase();
  const summary = [clean(product.description), tagline].filter(distinct);
  const taglineTitle = tagline.replace(/[.!?]+$/, "");
  const subtitle = identity || (distinct(taglineTitle) && name.length + taglineTitle.length <= 49 &&
    !taglineTitle.toLowerCase().includes(name.toLowerCase()) ? taglineTitle : category || domain);
  const title = subtitle && !name.toLowerCase().includes(subtitle.toLowerCase()) && (identity || name.length + subtitle.length <= 53)
    ? `${name} — ${subtitle}` : name;
  const lead = identity ? `${name} (${identity})` : name;
  let text = summary.find(s => s.length >= 50) || summary[0] || "";
  if (!text) text = `Explore ${lead}${maker ? ` by ${maker}` : ""} on Indie Clash.`;
  else if (identity || !text.toLowerCase().includes(name.toLowerCase())) text = `${lead} — ${text}`;
  if (text.length < 88) {
    const details = [category, pricingLabel(product.pricingModel), maker && !text.toLowerCase().includes(maker.toLowerCase()) && `By ${maker}`]
      .filter(value => value && !text.toLowerCase().includes(value.toLowerCase()));
    if (details.length) text += ` · ${details.join(" · ")}`;
  }
  if (text.length < 72 && domain && !text.includes(domain)) {
    text = `${text.replace(/\.$/, "")}. Visit ${domain} from the product profile.`;
  }
  return { title, description: shorten(text, 158) };
}
