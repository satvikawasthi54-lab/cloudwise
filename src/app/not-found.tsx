import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="max-w-lg mx-auto my-16 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
        <SearchX className="w-6 h-6 text-slate-500" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">Scenario not found</h1>
      <p className="text-sm text-slate-600">
        That page or saved scenario ID does not exist (or may have been deleted).
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to CloudWise Advisor
      </Link>
    </div>
  );
}
