import { describe, it, expect } from "vitest";
import {
  stripHtmlComments,
  excerptReadme,
  detectDemoLink,
  countImagesAndGifs,
  detectInstallers,
} from "@/server/github/features";

/** README feature detection (spec §11/16), locked to features.ts. */
describe("README feature detection (spec §11)", () => {
  it("strips HTML comments", () => {
    expect(stripHtmlComments("a <!-- secret --> b")).toBe("a  b");
    expect(stripHtmlComments("<!-- multi\nline -->x")).toBe("x");
  });

  it("excerpts to 6000 chars with comments stripped", () => {
    expect(excerptReadme(null)).toBe("");
    expect(excerptReadme(undefined)).toBe("");
    expect(excerptReadme("x".repeat(7000))).toHaveLength(6000);
    expect(excerptReadme("a <!-- x --> b")).toBe("a  b");
  });

  it("detects labelled and hosted demo links", () => {
    expect(detectDemoLink("[Try it](https://example.com/demo)")).toBe("https://example.com/demo");
    expect(detectDemoLink("See https://huggingface.co/spaces/foo/bar")).toBe("https://huggingface.co/spaces/foo/bar");
    expect(detectDemoLink("no links here")).toBeNull();
    expect(detectDemoLink(null)).toBeNull();
  });

  it("counts markdown images and GIFs", () => {
    expect(countImagesAndGifs("![a](https://x/a.png) ![b](https://x/b.gif)")).toEqual({
      imageCount: 2,
      gifCount: 1,
    });
    expect(countImagesAndGifs(null)).toEqual({ imageCount: 0, gifCount: 0 });
  });

  it("detects installers from release asset names", () => {
    expect(detectInstallers(["App.dmg", "notes.txt"])).toBe(true);
    expect(detectInstallers(["Setup.exe"])).toBe(true);
    expect(detectInstallers(["package.deb"])).toBe(true);
    expect(detectInstallers(["readme.md", "src.tar.gz"])).toBe(false);
  });
});
