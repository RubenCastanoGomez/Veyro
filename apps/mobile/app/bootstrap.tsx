import { type Href, router } from "expo-router";

import {
  BootstrapScreen,
  type StructuralRoute
} from "@mobile/features/bootstrap";

export default function BootstrapRoute() {
  function navigate(route: StructuralRoute) {
    router.push(route as Href);
  }

  return <BootstrapScreen onNavigate={navigate} />;
}
