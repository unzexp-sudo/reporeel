import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { isReservedSlug } from "@/config/reserved-slugs";
import {
  RepoPageView,
  repoHref,
  repoPageMetadata,
  resolveRepoPage,
} from "@/components/repo/repo-page-view";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ owner: string; repo: string }>;
}): Promise<Metadata> {
  const { owner, repo } = await params;
  // Reserved first segments never act as a GitHub owner (spec §5); the repo
  // lives at /r/{owner}/{repo} instead.
  if (isReservedSlug(owner)) return {};
  return repoPageMetadata(owner, repo);
}

export default async function RepoRoutePage({
  params,
}: {
  params: Promise<{ owner: string; repo: string }>;
}) {
  const { owner, repo } = await params;
  if (isReservedSlug(owner)) notFound();

  const result = await resolveRepoPage(owner, repo);
  if (result.kind === "redirect") permanentRedirect(repoHref(result.owner, result.name));
  if (result.kind === "not_found") notFound();

  return <RepoPageView result={result} />;
}
