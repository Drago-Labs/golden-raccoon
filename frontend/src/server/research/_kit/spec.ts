/**
 * Shared Soroban contract-spec decoding for research workbenches.
 *
 * Normalizes recorded fixtures and RPC `getContractSpec` payloads into a
 * stable function list. Domain-specific reference tables stay in each workbench.
 */

export type SpecParam = {
  name: string;
  type: string;
};

export type ContractFunctionSpec = {
  name: string;
  inputs: SpecParam[];
  outputs: SpecParam[];
};

function asParam(value: unknown, fallbackName: string): SpecParam {
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name : fallbackName;
    const type =
      typeof record.type === "string"
        ? record.type
        : typeof record.type_str === "string"
          ? record.type_str
          : "unknown";
    return { name, type };
  }
  return { name: fallbackName, type: String(value ?? "unknown") };
}

/**
 * Normalizes a recorded or RPC-provided function list into ContractFunctionSpec[].
 */
export function normalizeFunctionSpecs(raw: unknown): ContractFunctionSpec[] {
  if (!Array.isArray(raw)) return [];
  const functions: ContractFunctionSpec[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const name =
      typeof record.name === "string"
        ? record.name
        : typeof record.func === "string"
          ? record.func
          : null;
    if (!name) continue;

    const inputsRaw = Array.isArray(record.inputs)
      ? record.inputs
      : Array.isArray(record.parameters)
        ? record.parameters
        : [];
    const outputsRaw = Array.isArray(record.outputs)
      ? record.outputs
      : Array.isArray(record.results)
        ? record.results
        : [];

    functions.push({
      name,
      inputs: inputsRaw.map((item, index) => asParam(item, `arg${index}`)),
      outputs: outputsRaw.map((item, index) => asParam(item, `ret${index}`)),
    });
  }

  return functions;
}
