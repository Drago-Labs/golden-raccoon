import { StatusBadge } from "@/components/a11y/StatusBadge";
import { useResearchMessages } from "@/i18n/research/client";
import { signingInspectorMessages } from "@/i18n/research/catalogues/signing-inspector";
import type { Permission } from "@/server/research/signing-inspector/schema";

/**
 * What the payload asks for, most far-reaching first.
 *
 * Each row leads with the consequence in plain language rather than with the
 * field names, because "lets the spender move the entire balance" is the part
 * a reader needs and `value: 2^256-1` is the part they would have to decode
 * themselves. The raw provenance is kept alongside so the claim is checkable.
 */
export function PermissionSummary({ permissions }: { permissions: Permission[] }) {
  const t = useResearchMessages(signingInspectorMessages);

  if (permissions.length === 0) {
    return (
      <p data-testid="permissions-empty" className="text-sm text-white/54">
        {t("permissions.empty")}
      </p>
    );
  }

  return (
    <ul data-testid="permission-summary" className="flex flex-col gap-4">
      {permissions.map((permission) => (
        <li key={permission.permissionId} className="rounded-2xl border border-white/10 bg-white/4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={permission.isUnlimited ? "danger" : permission.deadline?.expired ? "neutral" : "warning"}>
              {t(`permissionKind.${permission.kind}`)}
            </StatusBadge>
            {permission.isUnlimited ? <StatusBadge tone="danger">{t("permissions.unlimited")}</StatusBadge> : null}
            {permission.deadline?.expired ? <StatusBadge tone="neutral">{t("permissions.expired")}</StatusBadge> : null}
          </div>

          <p className="mt-3 text-sm leading-6 text-white/80">{permission.consequence}</p>

          <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            {permission.spender ? (
              <div>
                <dt className="text-white/42">{t("permissions.spender")}</dt>
                <dd className="mt-0.5 break-all font-mono text-white/78">{permission.spender}</dd>
              </div>
            ) : null}
            {permission.recipient ? (
              <div>
                <dt className="text-white/42">{t("permissions.recipient")}</dt>
                <dd className="mt-0.5 break-all font-mono text-white/78">{permission.recipient}</dd>
              </div>
            ) : null}
            {permission.subject ? (
              <div>
                <dt className="text-white/42">{t("permissions.appliesTo")}</dt>
                <dd className="mt-0.5 break-all font-mono text-white/78">{permission.subject}</dd>
              </div>
            ) : null}
            {permission.amountRaw ? (
              <div>
                <dt className="text-white/42">{t("permissions.amount")}</dt>
                <dd className="mt-0.5 break-all font-mono text-white/78">
                  {permission.amountRaw}
                  <span className="mt-0.5 block font-sans text-white/42">{t("permissions.decimalsNote")}</span>
                </dd>
              </div>
            ) : null}
            {permission.deadline ? (
              <div>
                <dt className="text-white/42">{t("permissions.deadline")}</dt>
                <dd className="mt-0.5 text-white/78">
                  {permission.deadline.iso ?? permission.deadline.unixSeconds}
                  {permission.deadline.expired ? t("permissions.alreadyPassed") : ""}
                </dd>
              </div>
            ) : null}
          </dl>

          <p className="mt-3 text-xs leading-5 text-white/42">{t("permissions.readFrom", { provenance: permission.rawProvenance })}</p>
        </li>
      ))}
    </ul>
  );
}
