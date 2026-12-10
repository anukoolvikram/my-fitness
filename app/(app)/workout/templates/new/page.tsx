import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { TemplateEditor } from "@/components/workout/template-editor";
import { requireUser } from "@/lib/auth";
import { getKnownExercises } from "@/lib/data/workout";

export const metadata: Metadata = { title: "New template" };

export default async function NewTemplatePage() {
  const user = await requireUser();
  return (
    <div>
      <PageHeader title="New template" description="Build a reusable workout." />
      <TemplateEditor knownExercises={await getKnownExercises(user.id)} />
    </div>
  );
}
