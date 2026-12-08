import type * as React from "react";
import "@cloudflare/ai-search-snippet";

const ChatPageSnippet = "chat-page-snippet" as unknown as React.ElementType;

export function HelpPage() {
  return (
    <div className="flex flex-1 flex-col">
      <ChatPageSnippet
        api-url="https://events-search.roasttid.com/"
        hide-branding="true"
      />
      <style>{`
chat-page-snippet {
  --search-snippet-font-size-base: 16PX;
  --search-snippet-border-radius: 20PX;
}

/* Dark mode */
@media (prefers-color-scheme: dark) {
  chat-page-snippet {
    --search-snippet-primary-color: #00e1ff;
    --search-snippet-primary-hover: #000000;
    --search-snippet-focus-ring: #00e1ff;
    --search-snippet-background: #000000;
    --search-snippet-surface: #000000;
    --search-snippet-hover-background: #000000;
    --search-snippet-text-color: #ffffff;
    --search-snippet-border-color: #7f7a7a;
  }
}
      `}</style>
    </div>
  );
}
