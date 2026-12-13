import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { WineList } from "./wine-list";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <WineList />
    </Suspense>
  );
}
