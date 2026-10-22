import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function highlightPlugin() {
  return (tree) => {
    const visit = (node) => {
      if (!Array.isArray(node.children)) return;

      node.children = node.children.flatMap((child) => {
        if (child.type !== "text") {
          visit(child);
          return [child];
        }

        const parts = child.value.split(/(==[^=\n]+==)/g).filter(Boolean);
        return parts.map((part) =>
          part.startsWith("==") && part.endsWith("==")
            ? {
                type: "strong",
                data: { hName: "mark" },
                children: [{ type: "text", value: part.slice(2, -2) }],
              }
            : { type: "text", value: part }
        );
      });
    };

    visit(tree);
  };
}

export default function MarkdownContent({ children }) {
  return (
    <div className="assistant-markdown">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm, highlightPlugin]}
        components={{
          mark: ({ children: highlightedText }) => <mark>{highlightedText}</mark>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
