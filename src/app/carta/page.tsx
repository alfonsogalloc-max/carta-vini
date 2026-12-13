import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import { Loading } from "@/components/ui";
import { WineList } from "./wine-list";

export default function Page() {
  return (
    <AuthGate>
      <Suspense fallback={<Loading />}>
        <WineList />
      </Suspense>
    </AuthGate>
  );
}
