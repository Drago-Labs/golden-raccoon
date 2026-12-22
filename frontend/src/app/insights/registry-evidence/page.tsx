import Link from "next/link";
import { EvidenceVerifier } from "@/components/research/registry-evidence/EvidenceVerifier";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Registry Evidence Verification",
  description: "Check an evidence bundle against the digest stored with a Risk Registry publication.",
};

export default async function RegistryEvidencePage({
  searchParams,
}: {
  searchParams: Promise<{ network?: string; assetKey?: string }>;
}) {
  const params = await searchParams;
  const initialNetwork = params.network === "stellar-pubnet" ? "stellar-pubnet" : "stellar-testnet";
  const initialAssetKey = typeof params.assetKey === "string" ? params.assetKey.slice(0, 180) : "";

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.18em] text-subtle">Golden Raccoon · Insights</p>
        <h1 className="text-3xl font-semibold">Registry Evidence Verification</h1>
        <p className="max-w-3xl text-sm text-muted">
          Every Risk Registry publication can carry the SHA-256 digest of the evidence bundle it was derived from. Paste
          or load a bundle to recompute its digest in your browser and compare it with the digest stored on chain. The
          bundle is not uploaded. A match proves the bundle is byte-for-byte the one that was published; it does not
          prove that the evidence itself is accurate.
        </p>
        <p className="text-xs text-subtle">
          <Link href="/dashboard" className="underline underline-offset-2">
            Back to dashboard
          </Link>
        </p>
      </header>
      <EvidenceVerifier initialNetwork={initialNetwork} initialAssetKey={initialAssetKey} />
    </main>
  );
}
