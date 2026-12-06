import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/page-view";
import { findPage, pages } from "@/content/site";

// Only the pages in content/site.ts exist; any other path, such as the old spam posts, is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return pages.map((page) => ({ slug: [...page.path] }));
}

export async function generateMetadata(props: PageProps<"/[[...slug]]">): Promise<Metadata> {
  const page = findPage((await props.params).slug ?? []);
  if (!page) return {};
  return {
    // The start page's title is the club name itself, without the "| Floda Forsfarare" suffix.
    title: page.path.length === 0 ? { absolute: page.title } : page.title,
    description: page.description,
  };
}

export default async function Page(props: PageProps<"/[[...slug]]">) {
  const page = findPage((await props.params).slug ?? []);
  if (!page) notFound();
  // Keyed by path, so a navigation mounts the new page afresh and its entrance (globals.css) plays.
  return <PageView key={page.path.join("/")} page={page} />;
}
