import type { Metadata } from "next";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export async function generateMetadata(
    { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
    const { id } = await params;
    const snippet = await convex.query(api.snippets.getSnippetById, {
        snippetId: id as Id<"snippets">,
    });

    if (!snippet) {
        return { title: "Snippet Not Found" };
    }

    return {
        title: snippet.title,
        description: `${snippet.language} snippet by ${snippet.userName} — view and run on codeZilla.`,
        openGraph: {
            title: `${snippet.title} — codeZilla`,
            description: `${snippet.language} snippet by ${snippet.userName}.`,
            url: `/snippets/${id}`,
        },
    };
}

export default function SnippetDetailLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
