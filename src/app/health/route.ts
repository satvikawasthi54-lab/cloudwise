import { NextResponse } from "next/server";
import { PROBLEM_META } from "@/config/cloudParams";

export const dynamic = "force-dynamic";

export async function GET() {
  const rollNo = process.env.STUDENT_ROLL_NO?.trim() || "UNSET_ROLL_NO";
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA?.trim().slice(0, 7) ||
    process.env.RENDER_GIT_COMMIT?.trim().slice(0, 7) ||
    process.env.GIT_COMMIT?.trim().slice(0, 7) ||
    process.env.NEXT_PUBLIC_COMMIT_SHA ||
    "dev";

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: PROBLEM_META.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
