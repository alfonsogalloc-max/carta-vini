import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import { BottomNav } from "@/components/ui";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <div className="mx-auto min-h-dvh max-w-xl pb-24">
        {children}
        <Suspense>
          <BottomNav />
        </Suspense>
      </div>
    </AuthGate>
  );
}
