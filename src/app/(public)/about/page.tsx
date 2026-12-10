import { brand } from "@/config/brand";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-semibold text-ink">About {brand.name}</h1>
      <div className="space-y-4 text-sm leading-relaxed text-muted">
        <p>{brand.description}</p>
        <p>
          We explain popular open-source AI projects as short vertical videos, so anyone can
          discover, understand and start using the tools that are changing how work gets done.
        </p>
        <p>
          {brand.name} is a catalog, not a directory. Every video is produced by our team and every
          repository is credited and linked back to its authors.
        </p>
        <p className="text-ink">{brand.notAffiliated}</p>
      </div>
    </div>
  );
}
