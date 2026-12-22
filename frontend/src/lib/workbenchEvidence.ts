import { z } from "zod";

const workbenchEvidenceSchema = z.object({
  format: z.literal("gr-workbench-evidence/v1"),
  workbench: z.string().trim().min(1).max(100),
  capturedAt: z.iso.datetime(),
  input: z.json(),
  result: z.json(),
}).strict();

export type WorkbenchEvidence = z.infer<typeof workbenchEvidenceSchema>;
export const workbenchEvidenceList = z.array(workbenchEvidenceSchema).max(10);
export const maxEvidenceBytes = 5_000_000;

export function parseWorkbenchEvidence(data: unknown) {
  return workbenchEvidenceSchema.parse(data);
}

export function downloadEvidence(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  if (blob.size > maxEvidenceBytes) throw new Error("Evidence file exceeds 5 MB.");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
