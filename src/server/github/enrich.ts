import { graphqlWithBackoff } from "@/server/github/client";

/**
 * GraphQL enrichment (spec section 11): metadata, README, release assets, and
 * Dockerfile/docker-compose existence, batched up to 25 repos per request with
 * aliases.
 */

const REPO_FIELDS = [
  "databaseId",
  "owner { login }",
  "name",
  "description",
  "homepageUrl",
  "stargazerCount",
  "forkCount",
  "openIssues: issues(states: OPEN) { totalCount }",
  "isArchived",
  "isFork",
  "createdAt",
  "pushedAt",
  "primaryLanguage { name }",
  "licenseInfo { spdxId }",
  "repositoryTopics(first: 20) { nodes { topic { name } } }",
  'readme: object(expression: "HEAD:README.md") { ... on Blob { text } }',
  "latestRelease { releaseAssets(first: 10) { nodes { name } } }",
  'dockerfile: object(expression: "HEAD:Dockerfile") { id }',
  'dockerCompose: object(expression: "HEAD:docker-compose.yml") { id }',
].join("\n");

export type EnrichedRepo = {
  githubId: number;
  owner: string;
  name: string;
  description: string | null;
  homepageUrl: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  isArchived: boolean;
  isFork: boolean;
  createdAt: string | null;
  pushedAt: string | null;
  language: string | null;
  licenseSpdx: string | null;
  topics: string[];
  readme: string | null;
  releaseAssets: string[];
  hasDockerfile: boolean;
  hasDockerCompose: boolean;
};

type GqlNode = {
  databaseId?: number;
  owner?: { login?: string } | null;
  name?: string;
  description?: string | null;
  homepageUrl?: string | null;
  stargazerCount?: number;
  forkCount?: number;
  openIssues?: { totalCount?: number } | null;
  isArchived?: boolean;
  isFork?: boolean;
  createdAt?: string | null;
  pushedAt?: string | null;
  primaryLanguage?: { name?: string } | null;
  licenseInfo?: { spdxId?: string } | null;
  repositoryTopics?: { nodes?: { topic?: { name?: string } | null }[] } | null;
  readme?: { text?: string } | null;
  latestRelease?: { releaseAssets?: { nodes?: { name?: string }[] } } | null;
  dockerfile?: { id?: string } | null;
  dockerCompose?: { id?: string } | null;
};

function escapeGql(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function toEnriched(node: GqlNode): EnrichedRepo | null {
  if (!node.databaseId || !node.owner?.login || !node.name) return null;
  return {
    githubId: node.databaseId,
    owner: node.owner.login,
    name: node.name,
    description: node.description ?? null,
    homepageUrl: node.homepageUrl ?? null,
    stars: node.stargazerCount ?? 0,
    forks: node.forkCount ?? 0,
    openIssues: node.openIssues?.totalCount ?? 0,
    isArchived: node.isArchived ?? false,
    isFork: node.isFork ?? false,
    createdAt: node.createdAt ?? null,
    pushedAt: node.pushedAt ?? null,
    language: node.primaryLanguage?.name ?? null,
    licenseSpdx: node.licenseInfo?.spdxId ?? null,
    topics: (node.repositoryTopics?.nodes ?? [])
      .map((entry) => entry?.topic?.name ?? "")
      .filter(Boolean),
    readme: node.readme?.text ?? null,
    releaseAssets: (node.latestRelease?.releaseAssets?.nodes ?? []).map((a) => a?.name ?? "").filter(Boolean),
    hasDockerfile: Boolean(node.dockerfile),
    hasDockerCompose: Boolean(node.dockerCompose),
  };
}

export async function enrichRepos(repos: { owner: string; name: string }[]): Promise<EnrichedRepo[]> {
  const out: EnrichedRepo[] = [];
  for (let offset = 0; offset < repos.length; offset += 25) {
    const batch = repos.slice(offset, offset + 25);
    const aliases = batch
      .map((repo, index) => {
        return (
          "r" + index + ': repository(owner: "' + escapeGql(repo.owner) + '", name: "' + escapeGql(repo.name) + '") {' +
          REPO_FIELDS +
          "}"
        );
      })
      .join("\n");
    const query = "query { " + aliases + " }";
    const result = await graphqlWithBackoff<Record<string, GqlNode>>(query);
    for (let index = 0; index < batch.length; index += 1) {
      const node = result["r" + index];
      const enriched = node ? toEnriched(node) : null;
      if (enriched) out.push(enriched);
    }
  }
  return out;
}
