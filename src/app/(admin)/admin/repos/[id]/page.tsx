import { RepoEditor } from "@/components/admin/repo-editor";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RepoEditor id={id} />;
}