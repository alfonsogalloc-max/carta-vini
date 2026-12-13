import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { PublicList } from "./public-list";

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <PublicList params={params} />
    </Suspense>
  );
}
