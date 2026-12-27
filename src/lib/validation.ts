import { z } from "zod";

export const workloadInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Scenario name cannot be empty")
    .max(80, "Scenario name must be 80 characters or fewer")
    .default("Untitled Workload"),
  users: z.coerce
    .number({ invalid_type_error: "Users must be a valid number" })
    .int("Users must be a whole number")
    .min(1, "Users must be at least 1")
    .max(1_000_000, "Users must be 1,000,000 or fewer"),
  trafficCurve: z
    .array(
      z.coerce
        .number({ invalid_type_error: "Each hourly traffic value must be a number" })
        .finite("Traffic values must be finite numbers")
        .min(0, "Traffic req/s cannot be negative")
        .max(100_000, "Traffic req/s must be 100,000 or fewer")
    )
    .length(24, "Traffic curve must contain exactly 24 hourly values (hour 0 to 23)"),
  storageGb: z.coerce
    .number({ invalid_type_error: "Storage must be a valid number" })
    .finite()
    .min(0, "Storage GB cannot be negative")
    .max(1_000_000, "Storage GB must be 1,000,000 or fewer"),
  dataOutGb: z.coerce
    .number({ invalid_type_error: "Data transfer out must be a valid number" })
    .finite()
    .min(0, "Data-out GB cannot be negative")
    .max(1_000_000, "Data-out GB must be 1,000,000 or fewer"),
  osControlNeeded: z.boolean({
    required_error: "osControlNeeded must be true or false",
  }),
  dataOnCampus: z.boolean({
    required_error: "dataOnCampus must be true or false",
  }),
  sharedCommunity: z.boolean().optional().default(false),
  templateId: z.string().max(40).optional(),
});

export const estimateRequestSchema = workloadInputSchema.extend({
  breakEvenMonths: z.coerce.number().int().min(12).max(120).optional().default(48),
  simulatorTarget: z.enum(["small", "medium", "large", "paas"]).optional(),
});

export const parseWorkloadRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(5, "Please describe your workload in at least 5 characters")
    .max(1000, "Description must be 1,000 characters or fewer"),
});

export function formatZodErrors(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    return `${path}${issue.message}`;
  });
}
