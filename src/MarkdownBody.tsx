import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function MarkdownBody({ text }: { text: string }) {
  return (
    <div className="message-body markdown-body" dir="auto">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          // Do not fetch remote images embedded in model or calendar content.
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
