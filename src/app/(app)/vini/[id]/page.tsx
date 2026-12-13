import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { WineDetail } from "./wine-detail";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <WineDetail params={params} />
    </Suspense>
  );
}
