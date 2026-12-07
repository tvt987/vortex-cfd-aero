import { describe, expect, it } from "vitest";
import { PROJECT_DOCS, parseMarkdownBlocks } from "../ProjectDocsDrawer";
import rootOverviewDoc from "../../../../../docs/01-project-overview.md?raw";
import rootUserGuideDoc from "../../../../../docs/02-user-guide.md?raw";
import rootTechArchDoc from "../../../../../docs/03-tech-architecture.md?raw";
import rootSkillsDoc from "../../../../../docs/04-engineering-skills.md?raw";

const EMOJI_OR_DINGBAT_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const RAW_HTML_INJECTION_RE = /<\s*(script|iframe|object|embed|style|img|svg)\b|on(?:error|load|click)\s*=|javascript:/i;

const EXPECTED_FILENAMES = [
  "01-project-overview.md",
  "02-user-guide.md",
  "03-tech-architecture.md",
  "04-engineering-skills.md",
] as const;

const ROOT_MIRROR_DOCS = [
  rootOverviewDoc,
  rootUserGuideDoc,
  rootTechArchDoc,
  rootSkillsDoc,
] as const;

function normalizeLf(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

describe("Wave 18 Interactive Project Docs Dossier (vortex-cfd-aero)", () => {
  it("loads all 4 standalone markdown documents non-empty with valid metadata", () => {
    expect(PROJECT_DOCS).toHaveLength(4);
    expect(PROJECT_DOCS.map((d) => d.filename)).toEqual(EXPECTED_FILENAMES);

    for (const doc of PROJECT_DOCS) {
      expect(doc.content.trim().length).toBeGreaterThan(1500);
      expect(doc.labelVi.trim().length).toBeGreaterThan(0);
      expect(doc.labelEn.trim().length).toBeGreaterThan(0);
    }
  });

  it("mirrors all 4 docs identically between web/vortex-tunnel/docs/ and repo-root docs/", () => {
    PROJECT_DOCS.forEach((doc, idx) => {
      const webContent = normalizeLf(doc.content);
      const rootContent = normalizeLf(ROOT_MIRROR_DOCS[idx]);
      expect(webContent.length).toBeGreaterThan(1500);
      expect(rootContent).toBe(webContent);
    });
  });

  it("contains zero forbidden UI emojis/dingbats and zero raw HTML injection tags", () => {
    for (const doc of PROJECT_DOCS) {
      expect(EMOJI_OR_DINGBAT_RE.test(doc.content)).toBe(false);
      expect(EMOJI_OR_DINGBAT_RE.test(doc.labelVi)).toBe(false);
      expect(EMOJI_OR_DINGBAT_RE.test(doc.labelEn)).toBe(false);
      expect(RAW_HTML_INJECTION_RE.test(doc.content)).toBe(false);
    }
  });

  it("covers required factual Vortex CFD Aero sections across all 4 documents", () => {
    const [overview, userGuide, techArch, skills] = PROJECT_DOCS;

    // 01 Project Overview — Wave 21A F1 Wind-Tunnel Robotics (zero cartoon human figures)
    expect(overview.content).toContain("Venturi");
    expect(overview.content).toContain("18.0 mm");
    expect(overview.content).toContain("Pitot-Static Aero-Rake Robotic Gantry");
    expect(overview.content).toContain("Laser-PIV");
    expect(overview.content).not.toContain("Chief Aerodynamics Engineer");
    expect(overview.content).not.toContain("Observation Gallery");

    // 02 User Guide — Wave 21A 4 robotic phases + DRS & Venturi Ground-Effect
    expect(userGuide.content).toContain("Front-Wing Ground-Effect");
    expect(userGuide.content).toContain("Pitot-Rake Traverse");
    expect(userGuide.content).toContain("Laser-PIV Diffuser");
    expect(userGuide.content).toContain("Full Wind Tunnel");
    expect(userGuide.content).toContain("DRS");
    expect(userGuide.content).toContain("Venturi");
    expect(userGuide.content).toContain("Pitot");

    // 03 Tech Architecture — real stack, shaders, 0 PointLights, SwiftShader, OWASP CSP
    expect(techArch.content).toContain("fastapi");
    expect(techArch.content).toContain("three");
    expect(techArch.content).toContain("SwiftShader");
    expect(techArch.content).toContain("0 PointLights");
    expect(techArch.content).toContain("Content Security Policy");
    expect(techArch.content).toContain("tvt:pause-bg-webgl");

    // 04 Engineering Skills Matrix
    expect(skills.content).toContain("Solution Architect");
    expect(skills.content).toContain("Newton-Raphson");
    expect(skills.content).toContain("GLSL");
    expect(skills.content).toContain("golden_vectors.json");
  });

  it("parses markdown headings, tables, lists, blockquotes, and fenced code blocks cleanly", () => {
    for (const doc of PROJECT_DOCS) {
      const blocks = parseMarkdownBlocks(doc.content);
      expect(blocks.some((b) => b.type === "heading" && b.level === 1)).toBe(true);
      expect(blocks.some((b) => b.type === "heading" && b.level === 2)).toBe(true);
      expect(blocks.some((b) => b.type === "table")).toBe(true);
    }

    const techBlocks = parseMarkdownBlocks(PROJECT_DOCS[2].content);
    expect(techBlocks.some((b) => b.type === "code")).toBe(true);
    expect(techBlocks.some((b) => b.type === "blockquote")).toBe(true);
    expect(techBlocks.some((b) => b.type === "ol")).toBe(true);
  });
});
