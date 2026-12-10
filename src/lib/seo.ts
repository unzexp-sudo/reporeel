import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { absoluteUrl } from "@/lib/utils";
import type { Repo } from "@/server/db/schema";
import type { VideoMediaUrls } from "@/server/media/sign";

/**
 * Shared SEO metadata and JSON-LD builders (spec §14.3). Unique titles and
 * descriptions per page, canonical URLs without tracking parameters, and
 * VideoObject + SoftwareApplication JSON-LD on the repo page.
 */

export function pageTitle(title: string): string {
  return title;
}

export type MetadataInput = {
  title?: string;
  description?: string;
  path: string;
  noindex?: boolean;
  image?: string;
  jsonLd?: object[];
};

export function buildMetadata(input: MetadataInput): Metadata {
  const url = absoluteUrl(input.path);
  const title = input.title ?? brand.tagline;
  const description = input.description ?? brand.description;
  const image = input.image
    ? input.image.startsWith("http")
      ? input.image
      : absoluteUrl(input.image)
    : undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: input.noindex
      ? { index: false, follow: true, nocache: true }
      : { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: brand.name,
      title: input.title ?? brand.name,
      description,
      url,
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      site: brand.twitterHandle,
      title: input.title ?? brand.name,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export function repoDisplayTitle(repo: Repo): string {
  return repo.title ?? repo.owner + "/" + repo.name;
}

export function repoDisplayDescription(repo: Repo): string {
  return repo.tagline ?? repo.summary ?? repo.description ?? "";
}

/** VideoObject + SoftwareApplication JSON-LD for the repo page (spec §5). */
export function repoJsonLd(
  repo: Repo,
  media: VideoMediaUrls,
  durationMs: number | null,
): object[] {
  const name = repoDisplayTitle(repo);
  const description = repoDisplayDescription(repo);
  const url = absoluteUrl("/" + repo.owner + "/" + repo.name);

  const videoObject = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name,
    description,
    thumbnailUrl: media.poster ?? undefined,
    uploadDate: repo.publishedAt ? new Date(repo.publishedAt).toISOString() : undefined,
    contentUrl: media.play720 ?? undefined,
    embedUrl: absoluteUrl("/embed/" + repo.owner + "/" + repo.name),
    duration: durationMs ? "PT" + Math.round(durationMs / 1000) + "S" : undefined,
    interactionStatistic: {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/WatchAction",
      userInteractionCount: repo.views7d,
    },
  };

  const softwareApplication = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name,
    description,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    url,
    codeRepository: "https://github.com/" + repo.owner + "/" + repo.name,
    ...(repo.licenseSpdx
      ? { license: "https://spdx.org/licenses/" + repo.licenseSpdx + ".html" }
      : {}),
  };

  return [videoObject, softwareApplication];
}
