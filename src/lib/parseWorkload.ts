import { WORKLOAD_TEMPLATES } from "@/config/templates";
import type { WorkloadInput } from "@/lib/types";
import { workloadInputSchema } from "@/lib/validation";

export interface ParseWorkloadResult {
  workload: WorkloadInput;
  provider: "huggingface" | "local-parser";
  explanation: string;
}

function buildCurveFromShape(
  peak: number,
  base: number,
  shape: "lunch-dinner" | "academic" | "evening-spike" | "steady"
): number[] {
  const patterns: Record<typeof shape, number[]> = {
    "lunch-dinner": [
      0.1, 0.06, 0.04, 0.03, 0.04, 0.06, 0.1, 0.18, 0.25, 0.22, 0.28, 0.55,
      0.85, 0.72, 0.32, 0.22, 0.28, 0.45, 0.75, 0.95, 1.0, 0.72, 0.35, 0.15,
    ],
    academic: [
      0.04, 0.03, 0.02, 0.02, 0.03, 0.08, 0.2, 0.48, 0.82, 1.0, 0.92, 0.74,
      0.62, 0.82, 0.9, 0.76, 0.5, 0.34, 0.26, 0.22, 0.18, 0.14, 0.1, 0.05,
    ],
    "evening-spike": [
      0.05, 0.04, 0.03, 0.02, 0.03, 0.04, 0.06, 0.1, 0.14, 0.18, 0.22, 0.26,
      0.28, 0.22, 0.2, 0.24, 0.35, 0.55, 0.82, 1.0, 0.94, 0.55, 0.22, 0.08,
    ],
    steady: [
      0.55, 0.5, 0.48, 0.45, 0.48, 0.55, 0.65, 0.75, 0.88, 0.95, 1.0, 0.96,
      0.9, 0.92, 0.98, 0.94, 0.84, 0.74, 0.68, 0.62, 0.6, 0.58, 0.56, 0.55,
    ],
  };

  return patterns[shape].map((weight) =>
    Math.max(1, Math.round(base + (peak - base) * weight))
  );
}

/**
 * Deterministic fallback parser so the plain-English box works out-of-the-box
 * even when no Hugging Face token is configured.
 */
function parseLocally(text: string): ParseWorkloadResult {
  const lower = text.toLowerCase();

  const usersMatch = lower.match(
    /(\d[\d,]*)\s*(k)?\s*(users|students|customers|people|members|employees|devs)/
  );
  let users = 500;
  if (usersMatch) {
    users = Number(usersMatch[1].replaceAll(",", "")) * (usersMatch[2] ? 1000 : 1);
  }

  const rpsMatch = lower.match(
    /(\d[\d,]*)\s*(?:req\/s|rps|requests?\s*(?:per|\/)\s*(?:sec|second|s))/
  );
  const peakRps = rpsMatch ? Number(rpsMatch[1].replaceAll(",", "")) : null;

  const storageMatch = lower.match(
    /(\d[\d,.]*)\s*(tb|gb)\s*(?:of\s*)?(?:storage|disk|db|database|data(?!\s*out|\s*transfer))/
  );
  let storageGb = 250;
  if (storageMatch) {
    storageGb =
      Number(storageMatch[1].replaceAll(",", "")) *
      (storageMatch[2] === "tb" ? 1024 : 1);
  }

  const transferMatch = lower.match(
    /(\d[\d,.]*)\s*(tb|gb)\s*(?:of\s*)?(?:data[\s-]*out|egress|bandwidth|transfer|outbound)/
  );
  let dataOutGb = 400;
  if (transferMatch) {
    dataOutGb =
      Number(transferMatch[1].replaceAll(",", "")) *
      (transferMatch[2] === "tb" ? 1024 : 1);
  }

  const osControlNeeded =
    /\b(os[\s-]*control|root|custom kernel|ssh|docker|linux packages|custom daemon|gpu drivers|full vm|sysadmin)\b/.test(
      lower
    );

  const dataOnCampus =
    /\b(on[\s-]*campus|on[\s-]*prem|on[\s-]*premise|stay local|local server|college server|inside campus|data residency|confidential.*campus|must stay on)\b/.test(
      lower
    );

  const sharedCommunity =
    /\b(community|multiple colleges|shared.*colleges|consortium|universities|inter[\s-]*college)\b/.test(
      lower
    );

  let shape: "lunch-dinner" | "academic" | "evening-spike" | "steady" = "steady";
  let name = "Custom Startup Workload";
  let defaultPeak = 280;

  if (/\b(food|delivery|restaurant|canteen|lunch|dinner|zomato|swiggy)\b/.test(lower)) {
    shape = "lunch-dinner";
    name = "Food Delivery Platform";
    defaultPeak = 700;
  } else if (/\b(erp|college|exam|attendance|result|university|portal|lms)\b/.test(lower)) {
    shape = "academic";
    name = "College Portal Workload";
    defaultPeak = 420;
  } else if (/\b(flash|sale|ecommerce|e-commerce|shop|store|ticket|concert|diwali)\b/.test(lower)) {
    shape = "evening-spike";
    name = "Flash Sale Web App";
    defaultPeak = 950;
  } else if (/\b(research|ml|ai|hpc|lab|analytics)\b/.test(lower)) {
    shape = "steady";
    name = "Research & Analytics Cluster";
    defaultPeak = 300;
  } else if (/\b(spike|bursty|surge|peak)\b/.test(lower)) {
    shape = "evening-spike";
    name = "Bursty Web Service";
    defaultPeak = 550;
  }

  const finalPeak = peakRps ?? defaultPeak;
  const finalBase = Math.max(5, Math.round(finalPeak * (shape === "steady" ? 0.35 : 0.05)));

  const workload: WorkloadInput = {
    name,
    users: Math.max(1, Math.min(1_000_000, Math.round(users))),
    trafficCurve: buildCurveFromShape(finalPeak, finalBase, shape),
    storageGb: Math.max(0, Math.round(storageGb)),
    dataOutGb: Math.max(0, Math.round(dataOutGb)),
    osControlNeeded,
    dataOnCampus,
    sharedCommunity,
  };

  return {
    workload,
    provider: "local-parser",
    explanation: `Parsed locally (${shape.replace("-", " ")} traffic curve peaking at ${finalPeak} req/s, ${workload.users} users, ${workload.storageGb} GB storage, ${workload.dataOutGb} GB egress). Add HF_API_TOKEN to use Hugging Face LLM extraction.`,
  };
}

export async function parseWorkloadDescription(
  description: string
): Promise<ParseWorkloadResult> {
  const token = process.env.HF_API_TOKEN?.trim();
  const modelId = process.env.HF_MODEL_ID?.trim() || "Qwen/Qwen2.5-7B-Instruct";

  if (!token) {
    return parseLocally(description);
  }

  try {
    const prompt = `Convert this cloud workload description into ONLY a valid JSON object matching this exact schema (no markdown, no explanation):
{
  "name": string (short 2-5 word title),
  "users": integer >= 1,
  "trafficCurve": array of exactly 24 non-negative numbers (requests per second for hours 00 to 23),
  "storageGb": number >= 0,
  "dataOutGb": number >= 0,
  "osControlNeeded": boolean,
  "dataOnCampus": boolean,
  "sharedCommunity": boolean
}
Reference templates for style: ${WORKLOAD_TEMPLATES.map((t) => t.label).join(", ")}.
User description: """${description}"""`;

    const response = await fetch(
      `https://router.huggingface.co/hf-inference/models/${modelId}/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelId,
          messages: [
            {
              role: "system",
              content:
                "You extract structured JSON workload specs for a cloud cost calculator. Output strict JSON only.",
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.1,
          max_tokens: 450,
        }),
        signal: AbortSignal.timeout(12_000),
      }
    );

    if (!response.ok) {
      return parseLocally(description);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content ?? "";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return parseLocally(description);
    }

    const parsedJson = JSON.parse(jsonMatch[0]);
    const validated = workloadInputSchema.safeParse(parsedJson);
    if (!validated.success) {
      return parseLocally(description);
    }

    return {
      workload: validated.data,
      provider: "huggingface",
      explanation: `Extracted using free Hugging Face Inference API (${modelId}).`,
    };
  } catch {
    return parseLocally(description);
  }
}
