import { NextResponse } from "next/server";
import { estimateWorkload } from "@/lib/calculator";
import { estimateRequestSchema, formatZodErrors } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Send a valid JSON workload object." },
      { status: 400 }
    );
  }

  const parsed = estimateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: formatZodErrors(parsed.error),
      },
      { status: 400 }
    );
  }

  const { breakEvenMonths, simulatorTarget, ...workload } = parsed.data;
  const estimate = estimateWorkload(workload, {
    breakEvenMonths,
    simulatorTarget,
  });

  return NextResponse.json(estimate, { status: 200 });
}
