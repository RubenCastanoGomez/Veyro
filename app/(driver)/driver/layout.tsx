import { RoleShell } from "@/components/layout/role-shell";
import { requireRole } from "@/features/auth/guards";

export const dynamic = "force-dynamic";

export default async function DriverLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["driver"]);

  return (
    <RoleShell profile={profile} role="driver">
      {children}
    </RoleShell>
  );
}
