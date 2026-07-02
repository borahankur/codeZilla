import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Code Snippets",
    description: "Browse and discover community code snippets in JavaScript, Python, C++, and more. Share your own with one click.",
    openGraph: {
        title: "Code Snippets — codeZilla",
        description: "Browse and share code snippets across 10+ programming languages.",
        url: "/snippets",
    },
};

export default function SnippetsLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
