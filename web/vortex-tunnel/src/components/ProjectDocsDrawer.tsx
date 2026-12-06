import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Lang } from "../i18n/translations";
import overviewDoc from "../../docs/01-project-overview.md?raw";
import userGuideDoc from "../../docs/02-user-guide.md?raw";
import techArchDoc from "../../docs/03-tech-architecture.md?raw";
import skillsDoc from "../../docs/04-engineering-skills.md?raw";

export interface ProjectDocEntry {
  readonly id: string;
  readonly filename: string;
  readonly code: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly content: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: "overview",
    filename: "01-project-overview.md",
    code: "01",
    labelVi: "01 Tổng Quan",
    labelEn: "Project Overview",
    content: overviewDoc.replace(/^\uFEFF/, ""),
  },
  {
    id: "user-guide",
    filename: "02-user-guide.md",
    code: "02",
    labelVi: "02 Hướng Dẫn",
    labelEn: "User Guide",
    content: userGuideDoc.replace(/^\uFEFF/, ""),
  },
  {
    id: "tech-architecture",
    filename: "03-tech-architecture.md",
    code: "03",
    labelVi: "03 Công Nghệ",
    labelEn: "Tech Architecture",
    content: techArchDoc.replace(/^\uFEFF/, ""),
  },
  {
    id: "engineering-skills",
    filename: "04-engineering-skills.md",
    code: "04",
    labelVi: "04 Kỹ Năng",
    labelEn: "Skills Matrix",
    content: skillsDoc.replace(/^\uFEFF/, ""),
  },
] as const;

type TableAlign = "left" | "center" | "right";

export type MarkdownBlock =
  | { readonly type: "heading"; readonly level: 1 | 2 | 3 | 4; readonly text: string; readonly anchorId: string }
  | { readonly type: "paragraph"; readonly text: string }
  | { readonly type: "blockquote"; readonly lines: readonly string[] }
  | { readonly type: "hr" }
  | { readonly type: "code"; readonly language: string; readonly code: string }
  | { readonly type: "ul"; readonly items: readonly string[] }
  | { readonly type: "ol"; readonly items: readonly string[] }
  | {
      readonly type: "table";
      readonly headers: readonly string[];
      readonly aligns: readonly TableAlign[];
      readonly rows: readonly (readonly string[])[];
    };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableAligns(line: string): TableAlign[] {
  return splitTableRow(line).map((cell) => {
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    if (left && right) return "center";
    if (right) return "right";
    return "left";
  });
}

export function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const lines = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let headingIdx = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      blocks.push({
        type: "heading",
        level,
        text,
        anchorId: `pdoc-sec-${headingIdx}`,
      });
      headingIdx += 1;
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // GFM Pipe Table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const aligns = parseTableAligns(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (rowLine === "" || !rowLine.includes("|")) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: "table", headers, aligns, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (join consecutive plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        cur === "" ||
        cur.startsWith("```") ||
        cur.startsWith(">") ||
        /^(#{1,4})\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^[-*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        (cur.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    } else {
      i += 1;
    }
  }

  return blocks;
}

function isSafeExternalUrl(rawUrl: string): boolean {
  const lower = rawUrl.trim().toLowerCase();
  return lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("mailto:");
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${tokenIdx}`;
    tokenIdx += 1;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={k} className="pdoc-inline-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={k} className="pdoc-strong">
          {renderInlineMarkdown(token.slice(2, -2), `${k}-b`)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={k} className="pdoc-em">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeExternalUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={k}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="pdoc-link"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(linkMatch ? linkMatch[1] : token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

const DocsBookIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M8.5 7.5h7M8.5 11.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const DocsCopyIcon: React.FC<{ size?: number }> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
    <path
      d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
);

const DocsCloseIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
  </svg>
);

export interface ProjectDocsDrawerProps {
  readonly lang?: Lang;
  readonly open?: boolean;
  readonly onClose?: () => void;
}

const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({ lang = "en", open, onClose }) => {
  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? open : internalOpen;
  const closeDrawer = useCallback(() => {
    if (isControlled) {
      onClose?.();
    } else {
      setInternalOpen(false);
    }
  }, [isControlled, onClose]);

  const [activeTab, setActiveTab] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = PROJECT_DOCS[activeTab] ?? PROJECT_DOCS[0];
  const parsedBlocks = useMemo(() => parseMarkdownBlocks(activeDoc.content), [activeDoc.content]);
  const sectionAnchors = useMemo(
    () =>
      parsedBlocks.filter(
        (b): b is Extract<MarkdownBlock, { type: "heading" }> => b.type === "heading" && b.level === 2,
      ),
    [parsedBlocks],
  );

  // Dispatch tvt:pause-bg-webgl whenever the Docs Reader opens/closes so background WebGL uses 0% GPU
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: isOpen } }));
    return () => {
      if (isOpen) {
        window.dispatchEvent(new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: false } }));
      }
    };
  }, [isOpen]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeDrawer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeDrawer]);

  // Reset scroll to top on tab switch
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
    setCopied(false);
  }, [activeTab]);

  const handleCopyMarkdown = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(activeDoc.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }, [activeDoc.content]);

  const handleJumpToSection = useCallback((anchorId: string) => {
    const container = bodyRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-doc-anchor="${anchorId}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const drawerModal = isOpen ? (
    <div
      className="pdoc-backdrop"
      role="presentation"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          closeDrawer();
        }
      }}
    >
      <section
        className="pdoc-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={lang === "vi" ? "Tài Liệu Kỹ Thuật Dự Án Vortex CFD Aero" : "Vortex CFD Aero Engineering Dossier"}
        data-testid="project-docs-drawer"
      >
        {/* HEADER BAR */}
        <header className="pdoc-header">
          <div className="pdoc-title-group">
            <span className="pdoc-icon-badge">
              <DocsBookIcon size={15} />
            </span>
            <div className="pdoc-title-stack">
              <h2 className="pdoc-title">
                {lang === "vi" ? "HỒ SƠ KỸ THUẬT // VORTEX CFD AERO v4.0" : "ENGINEERING DOSSIER // VORTEX CFD AERO v4.0"}
              </h2>
              <span className="pdoc-subtitle">
                {`${activeDoc.filename}  |  WebGL Paused (0% GPU)  |  Pure JSX Reader`}
              </span>
            </div>
          </div>

          <div className="pdoc-head-actions">
            <button
              type="button"
              className={`pdoc-action-btn ${copied ? "pdoc-action-copied" : ""}`}
              onClick={handleCopyMarkdown}
              data-testid="project-docs-copy"
            >
              <DocsCopyIcon size={13} />
              <span>
                {copied
                  ? lang === "vi"
                    ? "ĐÃ SAO CHÉP"
                    : "COPIED MD"
                  : lang === "vi"
                    ? "SAO CHÉP MD"
                    : "COPY MARKDOWN"}
              </span>
            </button>
            <button
              type="button"
              className="pdoc-close-btn"
              onClick={closeDrawer}
              aria-label={lang === "vi" ? "Đóng tài liệu" : "Close engineering docs"}
              data-testid="project-docs-close"
            >
              <span>ESC</span>
              <DocsCloseIcon size={14} />
            </button>
          </div>
        </header>

        {/* 4-DOCUMENT TAB BAR */}
        <nav className="pdoc-tabbar" role="tablist" aria-label="Documentation sections">
          {PROJECT_DOCS.map((doc, idx) => {
            const active = idx === activeTab;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`pdoc-tab-btn ${active ? "pdoc-tab-active" : ""}`}
                onClick={() => setActiveTab(idx)}
                data-testid={`project-docs-tab-${idx}`}
              >
                <span className="pdoc-tab-main">{doc.labelVi}</span>
                <span className="pdoc-tab-sub">{doc.labelEn}</span>
              </button>
            );
          })}
        </nav>

        {/* QUICK SECTION JUMP BAR */}
        {sectionAnchors.length > 0 && (
          <div className="pdoc-toc-strip" aria-label="Quick section jump">
            <span className="pdoc-toc-label">{lang === "vi" ? "MỤC LỤC" : "SECTIONS"}</span>
            <div className="pdoc-toc-pills">
              {sectionAnchors.map((sec) => (
                <button
                  key={sec.anchorId}
                  type="button"
                  className="pdoc-toc-pill"
                  onClick={() => handleJumpToSection(sec.anchorId)}
                >
                  {sec.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PURE REACT JSX MARKDOWN CONTENT */}
        <article ref={bodyRef} className="pdoc-body" data-testid="project-docs-content">
          {parsedBlocks.map((block, idx) => {
            const bKey = `${activeDoc.id}-blk-${idx}`;
            switch (block.type) {
              case "heading": {
                const content = renderInlineMarkdown(block.text, bKey);
                if (block.level === 1) {
                  return (
                    <h1 key={bKey} className="pdoc-h1" data-doc-anchor={block.anchorId}>
                      {content}
                    </h1>
                  );
                }
                if (block.level === 2) {
                  return (
                    <h2 key={bKey} className="pdoc-h2" data-doc-anchor={block.anchorId}>
                      {content}
                    </h2>
                  );
                }
                if (block.level === 3) {
                  return (
                    <h3 key={bKey} className="pdoc-h3" data-doc-anchor={block.anchorId}>
                      {content}
                    </h3>
                  );
                }
                return (
                  <h4 key={bKey} className="pdoc-h4" data-doc-anchor={block.anchorId}>
                    {content}
                  </h4>
                );
              }
              case "paragraph":
                return (
                  <p key={bKey} className="pdoc-p">
                    {renderInlineMarkdown(block.text, bKey)}
                  </p>
                );
              case "blockquote":
                return (
                  <blockquote key={bKey} className="pdoc-quote">
                    {block.lines.map((ln, li) => (
                      <p key={`${bKey}-q-${li}`} className="pdoc-quote-line">
                        {renderInlineMarkdown(ln, `${bKey}-q-${li}`)}
                      </p>
                    ))}
                  </blockquote>
                );
              case "hr":
                return <hr key={bKey} className="pdoc-hr" />;
              case "code":
                return (
                  <div key={bKey} className="pdoc-code-wrap">
                    {block.language && <div className="pdoc-code-lang">{block.language}</div>}
                    <pre className="pdoc-code-pre">
                      <code>{block.code}</code>
                    </pre>
                  </div>
                );
              case "ul":
                return (
                  <ul key={bKey} className="pdoc-list">
                    {block.items.map((item, li) => (
                      <li key={`${bKey}-ul-${li}`}>{renderInlineMarkdown(item, `${bKey}-ul-${li}`)}</li>
                    ))}
                  </ul>
                );
              case "ol":
                return (
                  <ol key={bKey} className="pdoc-list pdoc-ol">
                    {block.items.map((item, li) => (
                      <li key={`${bKey}-ol-${li}`}>{renderInlineMarkdown(item, `${bKey}-ol-${li}`)}</li>
                    ))}
                  </ol>
                );
              case "table":
                return (
                  <div key={bKey} className="pdoc-table-scroll">
                    <table className="pdoc-table">
                      <thead>
                        <tr>
                          {block.headers.map((head, hi) => (
                            <th
                              key={`${bKey}-th-${hi}`}
                              style={{ textAlign: block.aligns[hi] ?? "left" }}
                            >
                              {renderInlineMarkdown(head, `${bKey}-th-${hi}`)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, ri) => (
                          <tr key={`${bKey}-tr-${ri}`}>
                            {block.headers.map((_, ci) => (
                              <td
                                key={`${bKey}-td-${ri}-${ci}`}
                                style={{ textAlign: block.aligns[ci] ?? "left" }}
                              >
                                {renderInlineMarkdown(row[ci] ?? "", `${bKey}-td-${ri}-${ci}`)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
            }
          })}
        </article>
      </section>
    </div>
  ) : null;

  const portalModal =
    drawerModal && typeof document !== "undefined" ? createPortal(drawerModal, document.body) : drawerModal;

  if (isControlled) {
    return <>{portalModal}</>;
  }

  return (
    <>
      <button
        type="button"
        className={`topbar-docs-btn ${isOpen ? "topbar-docs-open" : ""}`}
        onClick={() => setInternalOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        data-testid="project-docs-launcher"
      >
        <DocsBookIcon size={13} />
        <span>{lang === "vi" ? "Tài Liệu Dự Án" : "Docs & Tech"}</span>
      </button>
      {portalModal}
    </>
  );
};

export default memo(ProjectDocsDrawer);
