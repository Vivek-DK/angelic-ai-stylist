import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './MarkdownRenderer.css';

// Chatbot replies are untrusted text (P5):
// - Raw HTML is dropped (skipHtml; rehype-raw is no longer used).
// - Only absolute http(s) and mailto: links survive. javascript:, data:,
//   vbscript:, file:, unknown, relative, protocol-relative (//host) and
//   malformed URLs are removed, and the link renders as plain text.
// - Remote images are not loaded (no tracking pixels); the alt text is shown.
// Markdown and GFM (tables, lists, code, quotes, emphasis) are unchanged.

const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:'];

const safeUrl = (url) => {
  if (typeof url !== 'string') return undefined;

  const value = url.trim();

  // Must start with an explicit allowed scheme; this alone rejects
  // relative, //host, javascript:, data:, entity/percent-encoded schemes.
  if (!/^(https?:\/\/|mailto:)/i.test(value)) return undefined;

  try {
    const parsed = new URL(value);

    if (!SAFE_PROTOCOLS.includes(parsed.protocol)) return undefined;

    if (parsed.protocol !== 'mailto:' && !parsed.hostname) return undefined;

    return parsed.href;
  } catch {
    return undefined;
  }
};

const MarkdownRenderer = ({ content }) => {
  return (
    <ReactMarkdown
      children={content}
      remarkPlugins={[remarkGfm]}
      skipHtml
      urlTransform={safeUrl}
      components={{
        h1: ({ node, ...props }) => <h1 className="md-heading heading-1" {...props} />,
        h2: ({ node, ...props }) => <h2 className="md-heading heading-2" {...props} />,
        h3: ({ node, ...props }) => <h3 className="md-heading heading-3" {...props} />,
        p: ({ node, ...props }) => <p className="md-paragraph" {...props} />,
        ul: ({ node, ...props }) => <ul className="md-list" {...props} />,
        ol: ({ node, ...props }) => <ol className="md-list ordered" {...props} />,
        li: ({ node, ...props }) => <li className="md-list-item" {...props} />,
        strong: ({ node, ...props }) => <strong className="md-bold" {...props} />,
        em: ({ node, ...props }) => <em className="md-italic" {...props} />,
        a: ({ node, href, children, ...props }) =>
          href ? (
            <a className="md-link" {...props} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          ) : (
            <span className="md-link-removed">{children}</span>
          ),
        img: ({ alt }) => (alt ? <span className="md-image-removed">{alt}</span> : null),
        // react-markdown 10 no longer passes `inline`: fenced blocks arrive as
        // <pre><code>, so the block styling lives on `pre` and every `code`
        // gets the same class (reset inside .md-code-block in the CSS).
        pre: ({ children }) => <pre className="md-code-block">{children}</pre>,
        code: ({ children }) => <code className="md-inline-code">{children}</code>,
        blockquote: ({ node, ...props }) => <blockquote className="md-blockquote" {...props} />,
        hr: () => <hr className="md-hr" />,
        br: () => <br />,
      }}
    />
  );
};

export default MarkdownRenderer;
