import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile/profile-form";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth/actions";
import { getProfile } from "@/lib/data/dashboard";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);

  return (
    <div>
      <PageHeader
        title="Profile & settings"
        description={
          <>
            Signed in as <span className="text-foreground">@{user.username}</span> · Timezone {user.timezone}
          </>
        }
        action={
          <form action={logoutAction}>
            <Button type="submit" variant="outline">
              <LogOut /> Log out
            </Button>
          </form>
        }
      />
      <ProfileForm initial={{ displayName: user.displayName, ...profile }} />
    </div>
  );
}
