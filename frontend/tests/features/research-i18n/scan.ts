import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

/**
 * A static scan for user-facing strings that bypass the message catalogues.
 *
 * It parses a component with the TypeScript compiler and reports three things:
 *
 * 1. JSX text that contains a letter.
 * 2. A string in a user-facing attribute (`aria-label`, `title`, `placeholder`…)
 *    or rendered straight into JSX (`{ready ? "Ready" : "Waiting"}`).
 * 3. Any other string or template literal that reads like prose: two words in
 *    a row, a capitalised word, or — in an object named like a label map — any
 *    word at all.
 *
 * Strings that cannot reach a reader are skipped: module specifiers, the
 * `"use client"` directive, type positions, property names, comparison
 * operands, `className` and `data-*` attributes, utility-class lists, and
 * catalogue keys.
 */

export type Finding = { file: string; line: number; text: string; reason: string };

const USER_FACING_ATTRIBUTES = new Set([
  "aria-label",
  "aria-description",
  "aria-roledescription",
  "aria-valuetext",
  "aria-placeholder",
  "title",
  "placeholder",
  "alt",
  "label",
  "caption",
  "summary",
  "description",
  "heading",
  "legend",
  "message",
  "tooltip",
]);

const LABEL_MAP_NAME = /(labels?|titles?|texts?|copy|messages?|headings?|captions?|hints?|descriptions?|names?|notes?)$/i;

const LETTER = /\p{L}/u;
const TWO_WORDS = /\p{L}{2,}[.,;:!?]?\s+\p{L}{2,}/u;
const CAPITALISED_WORD = /^\p{Lu}\p{Ll}+/u;
const WORD_AND_SPACE = /\p{L}{2,}/u;

/** Single-word Tailwind utilities, which carry no hyphen, colon, slash or digit. */
const UTILITY_WORDS = new Set([
  "absolute", "relative", "fixed", "sticky", "static", "block", "inline", "flex", "grid", "hidden", "contents", "table",
  "border", "rounded", "underline", "uppercase", "lowercase", "capitalize", "italic", "truncate", "transition", "shadow",
  "container", "group", "peer", "visible", "invisible", "isolate", "grow", "shrink", "outline", "ring", "filter", "blur",
]);

const UTILITY_TOKEN = /^[!a-z0-9[\]()#%.:/_,'&>*=+-]+$/;

/** True for a whitespace-separated list in which most tokens look like utility classes. */
export function isUtilityClassList(text: string): boolean {
  const tokens = text.split(/\s+/).filter((token) => token && token !== "{}");
  if (tokens.length === 0) return false;
  if (!tokens.every((token) => UTILITY_TOKEN.test(token.replaceAll("{}", "")))) return false;
  const classy = tokens.filter((token) => /[-:[/\d]/.test(token) || UTILITY_WORDS.has(token)).length;
  return classy * 2 >= tokens.length;
}

function attributeName(node: ts.Node): string | null {
  for (let current: ts.Node | undefined = node; current; current = current.parent) {
    if (ts.isJsxAttribute(current)) return current.name.getText();
    if (ts.isJsxElement(current) || ts.isJsxSelfClosingElement(current) || ts.isJsxFragment(current)) return null;
    if (ts.isFunctionLike(current)) return null;
  }
  return null;
}

/** True when the literal is rendered as a JSX child, possibly through `?:`, `&&`, `??`, `+` or a template. */
function isRenderedInJsx(node: ts.Node): boolean {
  let child: ts.Node = node;
  for (let current: ts.Node | undefined = node.parent; current; child = current, current = current.parent) {
    if (ts.isJsxExpression(current)) return ts.isJsxElement(current.parent) || ts.isJsxFragment(current.parent);
    if (ts.isConditionalExpression(current)) {
      if (current.condition === child) return false;
      continue;
    }
    if (ts.isParenthesizedExpression(current) || ts.isTemplateSpan(current) || ts.isTemplateExpression(current)) continue;
    if (ts.isBinaryExpression(current)) {
      const operator = current.operatorToken.kind;
      if (
        operator === ts.SyntaxKind.AmpersandAmpersandToken ||
        operator === ts.SyntaxKind.BarBarToken ||
        operator === ts.SyntaxKind.QuestionQuestionToken ||
        operator === ts.SyntaxKind.PlusToken
      ) {
        continue;
      }
    }
    return false;
  }
  return false;
}

function isTranslatorCallArgument(node: ts.Node): boolean {
  const call = node.parent;
  if (!ts.isCallExpression(call) || call.arguments[0] !== node) return false;
  const callee = call.expression.getText();
  return callee === "t" || callee === "t.rich";
}

function isInLabelMap(node: ts.Node): boolean {
  if (!ts.isPropertyAssignment(node.parent) || node.parent.initializer !== node) return false;
  for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
    if (ts.isVariableDeclaration(current)) return LABEL_MAP_NAME.test(current.name.getText());
    if (ts.isFunctionLike(current)) return false;
  }
  return false;
}

function isSkippedPosition(node: ts.Node): boolean {
  const parent = node.parent;

  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isExternalModuleReference(parent)) return true;
  if (ts.isExpressionStatement(parent) && ts.isSourceFile(parent.parent)) return true; // "use client"
  if (ts.isLiteralTypeNode(parent) || ts.isTemplateLiteralTypeNode(parent)) return true;
  if ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent)) && parent.name === node) return true;
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return true;
  if (ts.isCaseClause(parent)) return true;
  if (ts.isCallExpression(parent) && parent.expression.kind === ts.SyntaxKind.ImportKeyword) return true;

  if (ts.isBinaryExpression(parent)) {
    const operator = parent.operatorToken.kind;
    if (
      operator === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      operator === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      operator === ts.SyntaxKind.EqualsEqualsToken ||
      operator === ts.SyntaxKind.ExclamationEqualsToken
    ) {
      return true;
    }
  }

  return isTranslatorCallArgument(node);
}

/** The literal text of a string or template, with each `${…}` replaced by `{}`. */
function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join("");
  return null;
}

export function scanSource(
  file: string,
  source: string,
  options: { catalogueKeys?: ReadonlySet<string>; allow?: (text: string) => boolean } = {},
): Finding[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const findings: Finding[] = [];
  const allow = options.allow ?? (() => false);

  const report = (node: ts.Node, text: string, reason: string) => {
    const shown = text.replace(/\s+/g, " ").trim();
    if (allow(shown)) return;
    findings.push({ file, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1, text: shown, reason });
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      if (LETTER.test(node.text)) report(node, node.text, "JSX text");
      return;
    }

    const text = literalText(node);

    if (text !== null && LETTER.test(text) && !isSkippedPosition(node) && !options.catalogueKeys?.has(text)) {
      const attribute = attributeName(node);

      if (attribute !== null && USER_FACING_ATTRIBUTES.has(attribute)) {
        report(node, text, `"${attribute}" attribute`);
      } else if (attribute === "className" || attribute === "class" || attribute?.startsWith("data-")) {
        // Never shown to a reader.
      } else if (isRenderedInJsx(node)) {
        report(node, text, "string rendered in JSX");
      } else if (isUtilityClassList(text)) {
        // A class list built outside a `className` attribute.
      } else if (isInLabelMap(node)) {
        report(node, text, "string in a label map");
      } else {
        const prose =
          TWO_WORDS.test(text) ||
          CAPITALISED_WORD.test(text) ||
          text.includes("…") ||
          (ts.isTemplateExpression(node) && WORD_AND_SPACE.test(text) && /\s/.test(text));
        if (prose) report(node, text, "prose-like string");
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(tree);
  return findings;
}

/** Every string literal and template head in a file, for checking which catalogue keys the code refers to. */
export function collectKeyReferences(file: string, source: string) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const literals = new Set<string>();
  const prefixes = new Set<string>();
  const translatorKeys: Array<{ key: string; line: number }> = [];

  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      literals.add(node.text);
      if (isTranslatorCallArgument(node)) {
        translatorKeys.push({ key: node.text, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1 });
      }
    } else if (ts.isTemplateExpression(node) && node.head.text) {
      prefixes.add(node.head.text);
    }
    ts.forEachChild(node, visit);
  };

  visit(tree);
  return { literals, prefixes, translatorKeys };
}

export const FRONTEND_ROOT = path.resolve(__dirname, "../../..");

export function sourceFiles(directory: string): string[] {
  const absolute = path.join(FRONTEND_ROOT, directory);
  const files: string[] = [];

  const walk = (current: string) => {
    for (const entry of readdirSync(current)) {
      const full = path.join(current, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) files.push(full);
    }
  };

  walk(absolute);
  return files.sort();
}

/** The files a registered namespace owns: its component folder and, for a workbench, its page. */
export function namespaceFiles(entry: { slug: string; kind: "shared" | "workbench" }): string[] {
  const files = sourceFiles(`src/components/research/${entry.slug}`);
  if (entry.kind === "workbench") files.push(...sourceFiles(`src/app/insights/${entry.slug}`));
  return files;
}

export function read(file: string) {
  return readFileSync(file, "utf8");
}

export function relative(file: string) {
  return path.relative(FRONTEND_ROOT, file);
}
