import { router } from "expo-router";

import { ShellScreen } from "./shell-screen";

type StructuralShellRouteProps = {
  destinationKey: string;
};

export function StructuralShellRoute({
  destinationKey
}: StructuralShellRouteProps) {
  return (
    <ShellScreen
      destinationKey={destinationKey}
      onBack={() => router.replace("/bootstrap")}
    />
  );
}
