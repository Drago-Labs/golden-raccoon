import { insightFeatures } from "@/lib/insights/registry";
import type { Command } from "./schema";

const baselineRoutes: Array<[string, string, string]> = [
  ["dashboard", "Dashboard", "Portfolio overview"],
  ["agents", "Agents", "Agent activity and reports"],
  ["scan", "Scan", "Open the scan form"],
  ["strategy", "Strategy", "Review your strategy"],
  ["alerts", "Alerts", "Review alerts"],
  ["history", "History", "Transaction history"],
  ["recovery", "Recovery", "Review recovery options"],
  ["watchlist", "Watchlist", "Saved assets"],
  ["discovery", "Discovery", "Explore assets"],
  ["operations", "Operations", "Service health"],
  ["rules", "Rules", "View rule editor"],
  ["insights", "Insights catalogue", "Browse every research workbench"],
];

const baselineCommands: Command[] = baselineRoutes.map(([path, label, description]) => ({
  id: `route:${path}`,
  label,
  description,
  href: `/${path}`,
  group: "Pages",
  keywords: [path, description],
}));

const insightCommands: Command[] = insightFeatures.map((feature) => ({
  id: `route:insights/${feature.slug}`,
  label: feature.title,
  description: feature.description || `${feature.category} · ${feature.chainFamily}`,
  href: feature.href,
  group: "Pages",
  keywords: [
    feature.slug,
    "insights",
    feature.category,
    feature.chainFamily,
    feature.status,
    ...feature.dataSources,
  ],
}));

export const routeCommands: Command[] = [...baselineCommands, ...insightCommands];
