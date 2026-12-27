import Link from "next/link";
import { notFound } from "next/navigation";
import { Database } from "lucide-react";
import {
  DatabaseNotConfiguredError,
  getScenarioById,
} from "@/lib/db";
import { SavedScenarioView } from "@/components/SavedScenarioView";

export const dynamic = "force-dynamic";

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      notFound();
    }
    return <SavedScenarioView scenario={scenario} />;
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return (
        <div className="max-w-xl mx-auto my-12 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
          <Database className="w-8 h-8 text-amber-600 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">
            Cloud database not connected yet
          </h1>
          <p className="text-sm text-slate-600">
            Set <code className="font-mono bg-white px-1 rounded">DATABASE_URL</code>{" "}
            to a free Neon or Supabase Postgres instance to load saved scenarios.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 text-white text-sm font-semibold px-4 py-2"
          >
            Go to Advisor
          </Link>
        </div>
      );
    }
    throw err;
  }
}
