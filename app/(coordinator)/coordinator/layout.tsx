import { RoleShell } from "@/components/layout/role-shell";
import { requireRole } from "@/features/auth/guards";

export const dynamic = "force-dynamic";

export default async function CoordinatorLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["coordinator"]);

  return (
    <RoleShell profile={profile} role="coordinator">
      {children}
    </RoleShell>
  );
}
