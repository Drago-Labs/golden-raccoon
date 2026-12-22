import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkbenchPage } from "@/components/research/_kit/WorkbenchPage";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchLocale } from "@/i18n/research/client";

function LocaleProbe() {
  return <span data-testid="locale">{useResearchLocale()}</span>;
}

describe("WorkbenchPage", () => {
  it("renders the shared frame in English", () => {
    render(
      <WorkbenchPage locale="en" title="Liquidity depth workbench" intro="Intro copy">
        <LocaleProbe />
      </WorkbenchPage>,
    );

    expect(screen.getByRole("main").getAttribute("lang")).toBe("en");
    expect(screen.getByText("Golden Raccoon · Insights")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Liquidity depth workbench" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to dashboard" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByTestId("locale").textContent).toBe("en");
  });

  it("renders the shared frame in Turkish and hands the locale to the workbench", () => {
    render(
      <WorkbenchPage
        locale="tr"
        title="Kanal sürekliliği inceleyicisi"
        intro="Giriş metni"
        links={[{ href: "/insights/social-coordination", label: "Sosyal örüntü çalışma alanı" }]}
      >
        <LocaleProbe />
      </WorkbenchPage>,
    );

    expect(screen.getByRole("main").getAttribute("lang")).toBe("tr");
    expect(screen.getByText("Golden Raccoon · İçgörüler")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kontrol paneline dön" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByRole("link", { name: "Sosyal örüntü çalışma alanı" }).getAttribute("href")).toBe(
      "/insights/social-coordination",
    );
    expect(screen.getByTestId("locale").textContent).toBe("tr");
    expect(screen.queryByText("Back to dashboard")).toBeNull();
  });
});

describe("workbench states", () => {
  it("keeps the markup the workbenches rendered before extraction", () => {
    const { container } = render(
      <>
        <WorkbenchEmpty>empty</WorkbenchEmpty>
        <WorkbenchEmpty compact spaced>
          compact
        </WorkbenchEmpty>
        <WorkbenchLoading>loading</WorkbenchLoading>
        <WorkbenchError title="title" message="message" code="code" />
      </>,
    );

    expect(container.innerHTML).toBe(
      '<p class="rounded-xl border border-dashed border-white/15 px-4 py-6 text-sm text-subtle">empty</p>' +
        '<p class="mt-3 rounded-xl border border-dashed border-white/15 px-4 py-4 text-xs text-subtle">compact</p>' +
        '<p role="status" class="rounded-xl border border-white/10 px-4 py-6 text-sm text-subtle">loading</p>' +
        '<div role="alert" class="rounded-xl border border-red-300/35 bg-red-400/8 px-4 py-4 text-sm text-red-200">' +
        '<p class="font-semibold">title</p><p class="mt-1 text-xs">message</p>' +
        '<p class="mt-1 font-mono text-[11px] opacity-80">code</p></div>',
    );
  });
});
