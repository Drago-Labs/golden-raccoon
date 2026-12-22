export type RegistryEvidenceErrorCode = "invalid_request";

export class RegistryEvidenceError extends Error {
  constructor(
    public readonly code: RegistryEvidenceErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "RegistryEvidenceError";
  }
}
