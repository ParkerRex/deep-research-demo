import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-sm leading-relaxed text-neutral-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-xl font-semibold text-white mt-0 mb-3">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg font-semibold text-white mt-6 mb-2">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base font-semibold text-white mt-5 mb-2">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-neutral-200/90 my-2">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>
          ),
          li: ({ children }) => (
            <li className="text-neutral-200/90">{children}</li>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              className="text-white underline underline-offset-2 hover:text-neutral-200"
              target={href?.startsWith("#") ? undefined : "_blank"}
              rel={href?.startsWith("#") ? undefined : "noopener noreferrer"}
              onClick={(e) => {
                if (!href?.startsWith("#")) return;
                e.preventDefault();
                const el = document.getElementById(href.slice(1));
                el?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l border-neutral-700 pl-4 my-3 text-neutral-300">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-neutral-800 my-4" />,
          code: ({ className, children }) => {
            const inline = !className;
            return inline ? (
              <code className="px-1 py-0.5 rounded bg-neutral-900 text-neutral-100 font-mono text-[12px]">
                {children}
              </code>
            ) : (
              <code className="text-neutral-100 font-mono text-[12px]">
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="my-3 p-3 rounded border border-neutral-800 bg-neutral-950/60 overflow-x-auto">
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto">
              <table className="min-w-full border border-neutral-800 text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-neutral-900/50">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-neutral-800 px-2 py-2 text-left text-neutral-200 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-neutral-900 px-2 py-2 text-neutral-200/90">
              {children}
            </td>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
