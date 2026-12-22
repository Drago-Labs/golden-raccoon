/**
 * Typed failures for token comparison.
 *
 * Only a request that cannot be run at all throws. A side that fails, or one
 * workbench on one side, never throws out of the service: it is recorded on
 * that side and the affected rows become `not_comparable`.
 */
export type TokenComparisonErrorCode =
  | "invalid_request"
  | "identical_inputs"
  | "same_asset"
  | "unsupported_workbench";

const STATUS: Record<TokenComparisonErrorCode, number> = {
  invalid_request: 400,
  identical_inputs: 400,
  unsupported_workbench: 400,
  same_asset: 422,
};

export class TokenComparisonError extends Error {
  readonly code: TokenComparisonErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: TokenComparisonErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "TokenComparisonError";
    this.code = code;
    this.status = STATUS[code];
    this.details = details;
  }
}
