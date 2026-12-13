import type { ProductCategory } from "./productTaxonomy";

export const DIRECTORY_PAGE_SIZE = 24;
export const directoryPath = (page: number) => page === 1 ? "/products" : `/products/page/${page}`;

// Exact profile categories only. The broader search filters can mix unrelated uses.
const topics: { slug: ProductCategory; name: string; intro: string; tip: string }[] = [
  {
    slug: "ai-tools", name: "AI Tools",
    intro: "Explore AI tools from independent teams and compare the tasks they handle, the input they need and the results they produce.",
    tip: "Try the same short task twice and check how much editing each result needs.",
  },
  {
    slug: "developer-tools", name: "Developer Tools",
    intro: "Find tools for building, testing and shipping software. Compare developer workflows and check the setup each project requires.",
    tip: "Run one small project from setup to deployment and note any dependencies you would need to maintain.",
  },
  {
    slug: "productivity", name: "Productivity Apps",
    intro: "Browse apps for organizing work, managing information and cutting repetitive steps from your daily routine.",
    tip: "Pick a task you repeat every week and check how easily you can import your existing work and export the result.",
  },
  {
    slug: "design-tools", name: "Design Tools",
    intro: "Explore design tools for creating visuals, refining layouts and preparing assets for the web. Compare how each fits your creative process.",
    tip: "Export a sample at the sizes you publish and check whether text and layers are still editable.",
  },
  {
    slug: "ai-image-generators", name: "AI Image Generators",
    intro: "Compare AI image generators for creating illustrations, experimenting with styles and editing existing images with a prompt.",
    tip: "Change one detail in a second prompt and see how much of the original composition survives.",
  },
  {
    slug: "ai-video-generators", name: "AI Video Generators",
    intro: "Discover tools for turning prompts or still images into video. Compare motion, clip length and control over individual shots.",
    tip: "Use the same reference frame for two clips and check subject consistency before buying more credits.",
  },
  {
    slug: "audio-music", name: "Audio & Music Tools",
    intro: "Explore independent tools for recording, generating and editing sound, from a first musical idea to a finished audio track.",
    tip: "Listen to an exported sample on headphones and a phone speaker, then check which formats the tool supports.",
  },
  {
    slug: "gaming", name: "Games & Gaming Tools",
    intro: "Browse indie games and tools for players. Check the platform, play style and setup before choosing what to try next.",
    tip: "Check whether you can play in a browser, whether you need an account and how progress is saved.",
  },
  {
    slug: "education", name: "Education & Learning Apps",
    intro: "Find learning apps and study tools for independent practice, lesson preparation and exploring new subjects.",
    tip: "Try one exercise you find difficult and see whether the feedback explains how to correct a mistake.",
  },
  {
    slug: "marketing", name: "Marketing Tools",
    intro: "Compare tools for reaching potential customers, planning campaigns and measuring which channels bring visitors to your site.",
    tip: "Pick one campaign and trace a visitor from the first link to the action you want to measure.",
  },
  {
    slug: "ecommerce", name: "E-commerce Tools",
    intro: "Explore products for running an online shop, from preparing product listings to managing everyday store operations.",
    tip: "Check store compatibility and how pricing changes with your catalogue size and monthly order volume.",
  },
];

export function publicCategories<T extends { category?: string }>(products: T[]) {
  return topics.map(topic => ({
    ...topic, products: products.filter(product => product.category === topic.slug),
  })).filter(topic => topic.products.length >= 8);
}
