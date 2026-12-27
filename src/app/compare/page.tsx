import { Suspense } from "react";
import { CompareView } from "@/components/CompareView";

export const dynamic = "force-dynamic";

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-sm text-slate-500">
          Loading comparison view...
        </div>
      }
    >
      <CompareView />
    </Suspense>
  );
}
