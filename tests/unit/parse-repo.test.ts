import { describe, it, expect } from "vitest";
import { parseRepoInput, isValidRepo, repoFullName } from "@/lib/utils";

describe("parseRepoInput — URLs", () => {
  it("parses https and http URLs", () => {
    expect(parseRepoInput("https://github.com/owner/repo")).toEqual({ owner: "owner", name: "repo" });
    expect(parseRepoInput("http://github.com/owner/repo")).toEqual({ owner: "owner", name: "repo" });
  });

  it("parses www and protocol-less URLs", () => {
    expect(parseRepoInput("https://www.github.com/owner/repo")).toEqual({ owner: "owner", name: "repo" });
    expect(parseRepoInput("github.com/owner/repo")).toEqual({ owner: "owner", name: "repo" });
  });

  it("strips the .git suffix", () => {
    expect(parseRepoInput("https://github.com/owner/repo.git")).toEqual({ owner: "owner", name: "repo" });
  });

  it("ignores a trailing path after the repo name", () => {
    expect(parseRepoInput("https://github.com/owner/repo/tree/main")).toEqual({ owner: "owner", name: "repo" });
  });

  it("accepts a trailing slash", () => {
    expect(parseRepoInput("https://github.com/owner/repo/")).toEqual({ owner: "owner", name: "repo" });
  });

  it("trims surrounding angle brackets and whitespace", () => {
    expect(parseRepoInput("  <https://github.com/owner/repo>  ")).toEqual({ owner: "owner", name: "repo" });
  });

  it("rejects non-GitHub hosts", () => {
    expect(parseRepoInput("https://gitlab.com/owner/repo")).toBeNull();
  });
});

describe("parseRepoInput — owner/repo shorthand", () => {
  it("parses a plain owner/repo string", () => {
    expect(parseRepoInput("owner/repo")).toEqual({ owner: "owner", name: "repo" });
  });

  it("parses owner/repo.git", () => {
    expect(parseRepoInput("owner/repo.git")).toEqual({ owner: "owner", name: "repo" });
  });

  it("accepts a trailing slash", () => {
    expect(parseRepoInput("owner/repo/")).toEqual({ owner: "owner", name: "repo" });
  });
});

describe("parseRepoInput — git@ scp form", () => {
  it("parses git@github.com:owner/repo.git", () => {
    expect(parseRepoInput("git@github.com:owner/repo.git")).toEqual({ owner: "owner", name: "repo" });
  });

  it("parses without the .git suffix", () => {
    expect(parseRepoInput("git@github.com:owner/repo")).toEqual({ owner: "owner", name: "repo" });
  });
});

describe("parseRepoInput — invalid input", () => {
  it("rejects empty, whitespace and over-long input", () => {
    expect(parseRepoInput("")).toBeNull();
    expect(parseRepoInput("   ")).toBeNull();
    expect(parseRepoInput("x".repeat(301))).toBeNull();
  });

  it("rejects a bare owner", () => {
    expect(parseRepoInput("owner")).toBeNull();
  });

  it("rejects too many path segments", () => {
    expect(parseRepoInput("owner/repo/extra")).toBeNull();
  });

  it("rejects an owner with an underscore", () => {
    expect(parseRepoInput("bad_owner/repo")).toBeNull();
  });

  it("rejects an owner with a trailing hyphen", () => {
    expect(parseRepoInput("owner-/repo")).toBeNull();
  });

  it("rejects the reserved dot names", () => {
    expect(parseRepoInput("owner/.")).toBeNull();
    expect(parseRepoInput("owner/..")).toBeNull();
  });
});

describe("isValidRepo", () => {
  it("accepts normal owner/repo pairs", () => {
    expect(isValidRepo("octocat", "hello-world")).toBe(true);
    expect(isValidRepo("A1", "a.b_c-d")).toBe(true);
  });

  it("rejects empty or invalid segments", () => {
    expect(isValidRepo("", "repo")).toBe(false);
    expect(isValidRepo("owner", "")).toBe(false);
    expect(isValidRepo("owner", ".")).toBe(false);
    expect(isValidRepo("owner", "..")).toBe(false);
    expect(isValidRepo("own$er", "repo")).toBe(false);
  });
});

describe("repoFullName", () => {
  it("joins owner and name", () => {
    expect(repoFullName("owner", "repo")).toBe("owner/repo");
  });
});
