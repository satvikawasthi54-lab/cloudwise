import { NextResponse } from "next/server";
import { parseWorkloadDescription } from "@/lib/parseWorkload";
import { formatZodErrors, parseWorkloadRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = parseWorkloadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: formatZodErrors(parsed.error),
      },
      { status: 400 }
    );
  }

  const result = await parseWorkloadDescription(parsed.data.description);
  return NextResponse.json(result, { status: 200 });
}
