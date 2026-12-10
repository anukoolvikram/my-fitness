import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { TemplateEditor } from "@/components/workout/template-editor";
import { requireUser } from "@/lib/auth";
import { getKnownExercises, getTemplate } from "@/lib/data/workout";

export const metadata: Metadata = { title: "Edit template" };

export default async function EditTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const templateId = Number(id);
  if (!Number.isInteger(templateId)) notFound();
  const [template, known] = await Promise.all([getTemplate(user.id, templateId), getKnownExercises(user.id)]);
  if (!template) notFound();

  return (
    <div>
      <PageHeader title={`Edit ${template.name}`} description="Changes apply to future workouts." />
      <TemplateEditor template={template} knownExercises={known} />
    </div>
  );
}
