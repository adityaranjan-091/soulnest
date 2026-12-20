"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";
import { isSafeHttpUrl } from "@/lib/validation";

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || "");
  const language = match?.[1] || "text";
  const codeText = String(children).replace(/\n$/, "");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  };

  return (
    <div className="my-6 rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-secondary)]">
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-subtle)] text-[11px] font-sans text-[var(--text-muted)]">
        <span className="uppercase tracking-wider font-semibold">{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[var(--accent-sage)]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm font-mono leading-relaxed text-[var(--text-primary)]">
        <code>{codeText}</code>
      </pre>
    </div>
  );
}

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  return (
    <div className={`soulnest-prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)] mt-8 mb-4 leading-tight">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)] mt-8 mb-3 leading-snug">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)] mt-6 mb-2 leading-snug">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="font-serif text-[1.0625rem] sm:text-lg leading-[1.85] text-[var(--text-primary)] mb-5">
              {children}
            </p>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-6 pl-5 border-l-3 border-[var(--accent-sage)] italic text-[var(--text-secondary)] bg-[var(--bg-secondary)]/40 py-3 pr-4 rounded-r-xl">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-6 mb-5 space-y-1.5 font-serif text-[var(--text-primary)]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-6 mb-5 space-y-1.5 font-serif text-[var(--text-primary)]">
              {children}
            </ol>
          ),
          hr: () => <hr className="my-8 border-[var(--border-subtle)]" />,
          a: ({ href, children }) => {
            const safeHref = isSafeHttpUrl(href) ? href : undefined;
            if (!safeHref) return <span>{children}</span>;
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-[var(--accent-sage)] underline underline-offset-4 hover:text-[var(--accent-sage-hover)]"
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => {
            const safeSrc = typeof src === "string" && isSafeHttpUrl(src) ? src : null;
            if (!safeSrc) return null;
            return (
              <figure className="my-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={safeSrc}
                  alt={alt || "Story illustration"}
                  loading="lazy"
                  className="w-full max-h-[460px] object-cover rounded-2xl border border-[var(--border-subtle)]"
                />
                {alt && (
                  <figcaption className="mt-2 text-center text-xs font-sans text-[var(--text-muted)] italic">
                    {alt}
                  </figcaption>
                )}
              </figure>
            );
          },
          code: ({ className: codeClassName, children }) => {
            const isBlock =
              Boolean(codeClassName?.includes("language-")) ||
              String(children).includes("\n");
            if (isBlock) {
              return <CodeBlock className={codeClassName}>{children}</CodeBlock>;
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-subtle)] font-mono text-[0.88em] text-[var(--accent-terracotta)]">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-sm font-sans text-left border-collapse">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="px-4 py-2 bg-[var(--bg-secondary)] font-semibold border-b border-[var(--border-subtle)]">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-2 border-b border-[var(--border-subtle)]">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
