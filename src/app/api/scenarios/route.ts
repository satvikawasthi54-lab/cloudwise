import { NextResponse } from "next/server";
import { estimateWorkload } from "@/lib/calculator";
import {
  createScenario,
  DatabaseNotConfiguredError,
  isDatabaseConfigured,
  listScenarios,
} from "@/lib/db";
import { formatZodErrors, workloadInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        scenarios: [],
        databaseConfigured: false,
        message:
          "DATABASE_URL is not set. Add a free Neon or Supabase Postgres connection string to enable cloud-saved scenarios.",
      },
      { status: 200 }
    );
  }

  try {
    const scenarios = await listScenarios(50);
    return NextResponse.json(
      { scenarios, databaseConfigured: true },
      { status: 200 }
    );
  } catch (err) {
    console.error("Failed to list scenarios:", err);
    return NextResponse.json(
      { error: "Could not read saved scenarios from the cloud database." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = workloadInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: formatZodErrors(parsed.error),
      },
      { status: 400 }
    );
  }

  try {
    const estimate = estimateWorkload(parsed.data);
    const saved = await createScenario(parsed.data, estimate);
    return NextResponse.json(
      {
        id: saved.id,
        url: `/scenario/${saved.id}`,
        scenario: saved,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("Failed to save scenario:", err);
    return NextResponse.json(
      { error: "Failed to save scenario to Postgres. Check DATABASE_URL and network access." },
      { status: 503 }
    );
  }
}
