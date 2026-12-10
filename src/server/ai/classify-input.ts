/** Shared input shape for AI classification and regeneration (spec section 11). */
export type ClassifyInput = {
  owner: string;
  name: string;
  description: string | null;
  topics: string[];
  readmeExcerpt: string | null;
  features: {
    hasInstaller: boolean;
    hasDocker: boolean;
    hasDemo: boolean;
    imageCount: number;
    gifCount: number;
  };
  taxonomy: {
    categories: { slug: string; name: string }[];
    goals: { slug: string; name: string }[];
  };
};
