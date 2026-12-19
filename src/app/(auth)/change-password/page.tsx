import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { PageSkeleton } from "@/components/ui/page-skeleton";

async function ChangePasswordContent() {
  const session = await requireActiveUser({ allowMustChangePassword: true });

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 dark:bg-neutral-950">
      <ChangePasswordForm
        username={session.profile.username}
        mustChangePassword={session.profile.must_change_password}
      />
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChangePasswordContent />
    </Suspense>
  );
}
