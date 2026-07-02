import type { MetadataRoute } from "next";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL!;
    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

    const snippets = await convex.query(api.snippets.getAllSnippetIds);

    const snippetUrls: MetadataRoute.Sitemap = snippets.map((snippet) => ({
        url: `${baseUrl}/snippets/${snippet._id}`,
        lastModified: new Date(snippet._creationTime),
        changeFrequency: "weekly",
        priority: 0.7,
    }));

    return [
        {
            url: baseUrl,
            lastModified: new Date(),
            changeFrequency: "daily",
            priority: 1,
        },
        {
            url: `${baseUrl}/snippets`,
            lastModified: new Date(),
            changeFrequency: "hourly",
            priority: 0.9,
        },
        ...snippetUrls,
    ];
}
