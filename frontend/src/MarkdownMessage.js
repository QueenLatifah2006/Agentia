import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { Prism as SyntaxHighlighter } from 'prism-react-renderer';
import './MarkdownMessage.css'; // Nous créerons ce fichier ensuite

const MarkdownFormatter = ({ content }) => {
  return (
    <div className="markdown-rag-response">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={{
          h1: ({ node, ...props }) => <h1 className="md-h1" {...props} />,
          h2: ({ node, ...props }) => <h2 className="md-h2" {...props} />,
          h3: ({ node, ...props }) => <h3 className="md-h3" {...props} />,
          p: ({ node, ...props }) => <p className="md-p" {...props} />,
          ul: ({ node, ...props }) => <ul className="md-ul" {...props} />,
          ol: ({ node, ...props }) => <ol className="md-ol" {...props} />,
          li: ({ node, ...props }) => <li className="md-li" {...props} />,
          table: ({ node, ...props }) => (
            <div className="md-table-container">
              <table className="md-table" {...props} />
            </div>
          ),
          th: ({ node, ...props }) => <th className="md-th" {...props} />,
          td: ({ node, ...props }) => <td className="md-td" {...props} />,
          a: ({ node, ...props }) => (
            <a className="md-a" target="_blank" rel="noopener noreferrer" {...props} />
          ),
          strong: ({ node, ...props }) => (
            <strong className="md-strong" {...props} />
          ),
          em: ({ node, ...props }) => <em className="md-em" {...props} />,
          blockquote: ({ node, ...props }) => (
            <blockquote className="md-blockquote" {...props} />
          ),
          code({ node, inline, className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            return !inline && match ? (
              <SyntaxHighlighter
                language={match[1]}
                className="md-code-block"
                showLineNumbers
                wrapLines
              >
                {String(children).replace(/\n$/, '')}
              </SyntaxHighlighter>
            ) : (
              <code className="md-inline-code" {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownFormatter;