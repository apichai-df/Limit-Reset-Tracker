import { Suspense } from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { ProfileForm } from "@/components/settings/profile-form";
import { PageSkeleton } from "@/components/ui/page-skeleton";

async function ProfileSettingsContent() {
  const session = await requireActiveUser();

  return (
    <AppShell
      username={session.profile.username}
      displayName={session.profile.display_name}
      role={session.profile.role}
      variant="user"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">โปรไฟล์และรหัสผ่าน</h1>
          <p className="text-sm text-neutral-500">
            แก้ไขชื่อที่แสดงหรือเปลี่ยนรหัสผ่านบัญชีของคุณ
          </p>
        </div>
        <ProfileForm
          username={session.profile.username}
          initialDisplayName={session.profile.display_name}
          role={session.profile.role}
        />
      </div>
    </AppShell>
  );
}

export default function ProfileSettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileSettingsContent />
    </Suspense>
  );
}
