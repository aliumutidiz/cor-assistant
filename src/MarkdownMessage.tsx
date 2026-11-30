import { lazy, Suspense } from 'react';

const MarkdownBody = lazy(() => import('./MarkdownBody'));

export function MarkdownMessage({ text }: { text: string }) {
  return (
    <Suspense
      fallback={
        <div className="message-body markdown-body" dir="auto">
          {text}
        </div>
      }
    >
      <MarkdownBody text={text} />
    </Suspense>
  );
}
