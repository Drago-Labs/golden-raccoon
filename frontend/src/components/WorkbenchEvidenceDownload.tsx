"use client";

import { useState } from "react";
import { downloadEvidence } from "@/lib/workbenchEvidence";

export function WorkbenchEvidenceDownload({ workbench, input, result }: {
  workbench: string;
  input: unknown;
  result: unknown;
}) {
  const [error, setError] = useState("");
  return (
    <div>
      <button type="button" className="rounded border px-3 py-1 text-sm" onClick={() => {
        try {
          setError("");
          downloadEvidence({
            format: "gr-workbench-evidence/v1",
            workbench,
            capturedAt: new Date().toISOString(),
            input,
            result,
          }, `workbench-${workbench}.json`);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Could not download the result.");
        }
      }}>Download workbench result</button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
