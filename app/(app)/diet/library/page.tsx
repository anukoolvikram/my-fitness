import type { Metadata } from "next";
import Link from "next/link";
import { LibraryView } from "@/components/diet/library-view";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getMyFoods, getSavedMeals, getStarterFoods } from "@/lib/data/diet";

export const metadata: Metadata = { title: "Foods & meals" };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab } = await searchParams;
  const [myFoods, starterFoods, savedMeals] = await Promise.all([
    getMyFoods(user.id),
    getStarterFoods(),
    getSavedMeals(user.id),
  ]);
  return (
    <div>
      <PageHeader
        title="Foods & meals"
        description="Your custom foods, saved meals and the shared food database."
        action={
          <Button asChild variant="outline">
            <Link href="/diet">Back to diary</Link>
          </Button>
        }
      />
      <LibraryView
        myFoods={myFoods}
        starterFoods={starterFoods}
        savedMeals={savedMeals}
        initialTab={tab === "meals" || tab === "database" ? tab : "foods"}
      />
    </div>
  );
}
