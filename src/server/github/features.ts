/**
 * Heuristic README feature detection (spec section 11): demo links, image and
 * GIF counts, installer flags, and the safe excerpt with HTML comments removed.
 */

export type ReadmeFeatures = {
  readmeExcerpt: string;
  demoUrl: string | null;
  imageCount: number;
  gifCount: number;
};

export function stripHtmlComments(readme: string): string {
  return readme.replace(/<!--[\s\S]*?-->/g, "");
}

/** First 6,000 characters with HTML comments stripped (spec 11). */
export function excerptReadme(readme: string | null | undefined): string {
  if (!readme) return "";
  return stripHtmlComments(readme).slice(0, 6000);
}

function demoCandidates(readme: string): string[] {
  const links: string[] = [];
  const markdown = /\[([^\]]*)\]\(([^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = markdown.exec(readme)) !== null) {
    const label = (match[1] ?? "").toLowerCase();
    const url = match[2] ?? "";
    if (label.includes("demo") || label.includes("try") || label.includes("playground")) {
      links.push(url);
    }
  }
  const urlRe = /https?:\/\/[^\s)\]"'<>]+/g;
  let urlMatch: RegExpExecArray | null;
  while ((urlMatch = urlRe.exec(readme)) !== null) {
    const url = urlMatch[0] ?? "";
    if (/(huggingface\.co\/spaces|colab\.research\.google\.com|gradio\.live|replicate\.com)/i.test(url)) {
      links.push(url);
    }
  }
  return links;
}

/** Detect a hosted demo link in the README (HF Spaces, Colab, or labelled). */
export function detectDemoLink(readme: string | null | undefined): string | null {
  if (!readme) return null;
  const candidates = demoCandidates(readme);
  return candidates.find((url) => /^https?:\/\//i.test(url)) ?? null;
}

/** Count markdown images and GIFs in the README. */
export function countImagesAndGifs(readme: string | null | undefined): { imageCount: number; gifCount: number } {
  if (!readme) return { imageCount: 0, gifCount: 0 };
  let imageCount = 0;
  let gifCount = 0;
  const markdown = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = markdown.exec(readme)) !== null) {
    imageCount += 1;
    const url = (match[2] ?? "").toLowerCase();
    if (url.endsWith(".gif")) gifCount += 1;
  }
  return { imageCount, gifCount };
}

const INSTALLER_EXTENSIONS = [".exe", ".dmg", ".msi", ".appimage", ".deb", ".apk"];

/** Flag installers from latest-release asset names. */
export function detectInstallers(assetNames: string[]): boolean {
  const lower = assetNames.map((name) => name.toLowerCase());
  return lower.some((name) => INSTALLER_EXTENSIONS.some((ext) => name.endsWith(ext)));
}
