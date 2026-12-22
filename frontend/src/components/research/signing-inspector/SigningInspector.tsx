"use client";

import { useCallback, useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { StatusBadge } from "@/components/a11y/StatusBadge";
import { useResearchMessages } from "@/i18n/research/client";
import { signingInspectorMessages } from "@/i18n/research/catalogues/signing-inspector";
import { OperationList } from "./OperationList";
import { PayloadInput, type PayloadSubmission } from "./PayloadInput";
import { PermissionSummary } from "./PermissionSummary";
import { UnknownFieldsPanel } from "./UnknownFieldsPanel";
import type { ContextBinding, SigningReport } from "@/server/research/signing-inspector/schema";

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; report: SigningReport }
  | { status: "error"; code: string; message: string };

const BINDING_TONES: Record<ContextBinding["state"], "success" | "warning" | "danger" | "neutral"> = {
  match: "success",
  mismatch: "danger",
  not_bound: "warning",
  not_checked: "neutral",
};

/**
 * Offline signing payload and permission workspace.
 *
 * The session is keyed by account and network, so switching either remounts
 * this component and drops the decoded payload with it. Nothing is persisted:
 * a payload lives in this component's state and in the request that decoded
 * it, and nowhere else.
 */
export function SigningInspector(props: { account?: string | null; network?: string | null; endpoint?: string }) {
  const sessionKey = `${(props.account ?? "anonymous").toLowerCase()}|${props.network ?? "unknown"}`;

  return (
    <InspectorSession
      key={sessionKey}
      defaultAccount={props.account ?? ""}
      endpoint={props.endpoint ?? "/api/insights/signing-inspector"}
    />
  );
}

function InspectorSession({ defaultAccount, endpoint }: { defaultAccount: string; endpoint: string }) {
  const t = useResearchMessages(signingInspectorMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const generation = useRef(0);

  const decode = useCallback(
    (input: PayloadSubmission) => {
      generation.current += 1;
      const requestGeneration = generation.current;

      const expectedAccount = input.expectedAccount || defaultAccount;
      const chainId = Number.parseInt(input.expectedChainId, 10);

      const expected = {
        ...(expectedAccount ? { account: expectedAccount } : {}),
        ...(Number.isSafeInteger(chainId) && chainId > 0 ? { evmChainId: chainId } : {}),
        ...(/^0x[0-9a-fA-F]{40}$/.test(input.expectedContract) ? { verifyingContract: input.expectedContract } : {}),
        ...(input.expectedStellarNetwork ? { stellarNetworkPassphrase: input.expectedStellarNetwork } : {}),
      };

      let payload: unknown;

      if (input.kind === "evm_calldata") {
        payload = { kind: "evm_calldata", data: input.payload, ...(expected.evmChainId ? { chainId: expected.evmChainId } : {}) };
      } else if (input.kind === "stellar_envelope") {
        // The chosen network is sent as the *expectation* only, never as a
        // declaration on the payload. An envelope carries no network, and
        // echoing the user's own choice back as if the payload had declared it
        // would turn a vacuous comparison into a reassuring green row.
        payload = { kind: "stellar_envelope", xdr: input.payload };
      } else {
        try {
          payload = { kind: "evm_typed_data", typedData: JSON.parse(input.payload) };
        } catch {
          setState({ status: "error", code: "invalid_json", message: t("error.invalidJson") });
          return;
        }
      }

      setState({ status: "loading" });

      fetch(endpoint, {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ evaluatedAt: new Date().toISOString(), expected, payload }),
      })
        .then(async (response) => {
          const body = await response.json();

          // A response for an earlier payload is dropped, so a slow decode
          // cannot repaint a view the user has already replaced.
          if (requestGeneration !== generation.current) return;

          if (!response.ok) {
            setState({
              status: "error",
              code: typeof body?.error === "string" ? body.error : "signing_inspection_failed",
              message: typeof body?.message === "string" ? body.message : t("error.title"),
            });
            return;
          }

          setState({ status: "ready", report: body.report });
        })
        .catch(() => {
          if (requestGeneration !== generation.current) return;
          setState({ status: "error", code: "network_error", message: t("error.network") });
        });
    },
    [defaultAccount, endpoint, t],
  );

  const report = state.status === "ready" ? state.report : null;
  const mismatches = report?.contextBinding.filter((entry) => entry.state === "mismatch") ?? [];

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : report
          ? t("status.ready", {
              permissions: t("count.permissions", { count: report.permissions.length }),
              unknownFields: t("count.unknownFields", { count: report.unknownFields.length }),
              mismatches: t("count.mismatches", { count: mismatches.length }),
            })
          : "";

  return (
    <div className="flex flex-col gap-6">
      <PayloadInput busy={state.status === "loading"} onSubmit={decode} />

      <LiveRegion message={statusMessage} />

      {state.status === "idle" ? (
        <p data-testid="signing-idle" className="text-sm text-white/54">
          {t("state.idle")}
        </p>
      ) : null}

      {state.status === "loading" ? (
        <p data-testid="signing-loading" className="text-sm text-white/54">
          {t("state.loading")}
        </p>
      ) : null}

      {state.status === "error" ? (
        <div data-testid="signing-error" role="alert" className="glass-panel rounded-[28px] p-5 text-sm text-red-200">
          <p className="font-semibold">{t("error.title")}</p>
          <p className="mt-1 text-white/70">{state.message}</p>
          <p className="mt-2 text-xs text-white/42">{t("error.code", { code: state.code })}</p>
        </div>
      ) : null}

      {report ? (
        <>
          <section data-testid="signing-summary" aria-labelledby="signing-summary-heading" className="glass-panel rounded-[28px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="signing-summary-heading" className="text-xl font-semibold">
                {t("summary.heading")}
              </h2>
              <StatusBadge tone={mismatches.length > 0 ? "danger" : "neutral"}>
                {t("summary.coverage", { state: t(`coverageState.${report.coverage.state}`) })}
              </StatusBadge>
            </div>
            <p className="mt-3 text-sm leading-6 text-white/70">{report.summary}</p>
            <p className="mt-3 rounded-2xl border border-[#d9a441]/30 bg-[#d9a441]/8 px-4 py-3 text-xs leading-5 text-[#f2c86d]">
              {t("summary.notApproval")}
            </p>
            <p className="mt-2 text-xs text-white/42">{report.coverage.note}</p>
          </section>

          <section data-testid="context-binding" aria-labelledby="signing-binding-heading" className="glass-panel rounded-[28px] p-5 sm:p-6">
            <h2 id="signing-binding-heading" className="text-lg font-semibold">
              {t("binding.heading")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-white/42">{t("binding.note")}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                <caption className="sr-only">{t("binding.caption")}</caption>
                <thead>
                  <tr className="text-xs uppercase tracking-[0.12em] text-white/42">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {t("binding.field")}
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {t("binding.expected")}
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {t("binding.inPayload")}
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      {t("binding.reading")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.contextBinding.map((entry, index) => (
                    <tr key={`${entry.field}-${index}`} className="border-t border-white/8 align-top">
                      <td className="py-3 pr-4">
                        <StatusBadge tone={BINDING_TONES[entry.state]}>{t(`bindingState.${entry.state}`)}</StatusBadge>
                        <p className="mt-2 text-xs text-white/54">{t(`bindingField.${entry.field}`)}</p>
                      </td>
                      <td className="py-3 pr-4 break-all font-mono text-xs text-white/70">{entry.expected ?? "—"}</td>
                      <td className="py-3 pr-4 break-all font-mono text-xs text-white/70">{entry.observed ?? "—"}</td>
                      <td className="py-3 text-xs leading-5 text-white/54">{entry.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="signing-permissions-heading" className="glass-panel rounded-[28px] p-5 sm:p-6">
            <h2 id="signing-permissions-heading" className="text-lg font-semibold">
              {t("permissions.heading")}
            </h2>
            <div className="mt-4">
              <PermissionSummary permissions={report.permissions} />
            </div>
          </section>

          {report.operations.length > 0 ? (
            <section aria-labelledby="signing-operations-heading" className="glass-panel rounded-[28px] p-5 sm:p-6">
              <h2 id="signing-operations-heading" className="text-lg font-semibold">
                {report.payloadKind === "stellar_envelope" ? t("operations.heading") : t("operations.signedFields")}
              </h2>
              <div className="mt-4">
                <OperationList operations={report.operations} />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="signing-unknown-heading" className="glass-panel rounded-[28px] p-5 sm:p-6">
            <h2 id="signing-unknown-heading" className="text-lg font-semibold">
              {t("unknown.heading")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-white/42">{t("unknown.note")}</p>
            <div className="mt-4">
              <UnknownFieldsPanel unknownFields={report.unknownFields} />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
