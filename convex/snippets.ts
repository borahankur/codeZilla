import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { paginationOptsValidator } from "convex/server";

export const createSnippet = mutation({
    args: {
        title: v.string(),
        language: v.string(),
        code: v.string(),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("User not authenticated")

        const user = await ctx.db.query("users").withIndex("by_user_id").filter((q) => q.eq(q.field("userId"), identity.subject)).first()

        if (!user) throw new Error("User not found")

        const snippetId = await ctx.db.insert("snippets", {
            userId: identity.subject,
            userName: user.name,
            title: args.title,
            language: args.language,
            code: args.code
        })

        return snippetId
    },
})

export const getSnippets = query({
    args: { paginationOpts: paginationOptsValidator },
    handler: async (ctx, args) => {
        return await ctx.db.query("snippets").order("desc").paginate(args.paginationOpts)
    },
})

export const getAllSnippetIds = query({
    handler: async (ctx) => {
        return await ctx.db.query("snippets").order("desc").collect()
    },
})

export const getSnippetById = query({
    args: { snippetId: v.id("snippets") },
    handler: async (ctx, args) => {
        const snippet = await ctx.db.get(args.snippetId)
        if (!snippet) throw new Error("Snippet not found")
        return snippet
    }
})

export const getComments = query({
    args: { snippetId: v.id("snippets") },
    handler: async (ctx, args) => {
        const comments = await ctx.db
            .query("snippetComments")
            .withIndex("by_snippet_id")
            .filter((q) => q.eq(q.field("snippetId"), args.snippetId))
            .order("desc")
            .collect()
        return comments
    }
})

export const isSnippetStarred = query({
    args: {
        snippetId: v.id("snippets")
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return false

        const star = await ctx.db
            .query("stars")
            .withIndex("by_user_id_and_snippet_id")
            .filter((q) => q.eq(q.field("userId"), identity.subject) && q.eq(q.field("snippetId"), args.snippetId))
            .first()

        return !!star


    }
})

export const getSnippetStarCount = query({
    args: { snippetId: v.id("snippets") },
    handler: async (ctx, args) => {
        const stars = await ctx.db
            .query("stars")
            .withIndex("by_snippet_id")
            .filter((q) => q.eq(q.field("snippetId"), args.snippetId))
            .collect();

        return stars.length;
    },
});

export const deleteSnippet = mutation({
    args: { snippetId: v.id("snippets") },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("User not authenticated")

        const snippet = await ctx.db.get(args.snippetId)
        if (!snippet) throw new Error("Snippet not found")

        if (snippet.userId !== identity.subject) throw new Error("Unauthorized access to delete. User not owner of snippet")

        const comments = await ctx.db
            .query("snippetComments")
            .withIndex("by_snippet_id")
            .filter((q) => q.eq(q.field("snippetId"), args.snippetId))
            .collect()

        for (const comment of comments) {
            await ctx.db.delete(comment._id)
        }

        const stars = await ctx.db
            .query("stars")
            .withIndex("by_snippet_id")
            .filter((q) => q.eq(q.field("snippetId"), args.snippetId))
            .collect()

        for (const star of stars) {
            await ctx.db.delete(star._id)
        }

        await ctx.db.delete(args.snippetId)

    }
})

export const starSnippet = mutation({
    args: {
        snippetId: v.id("snippets"),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("User is not authenticated")

        const existing = await ctx.db
            .query("stars")
            .withIndex("by_snippet_id")
            .filter((q) => q.eq(q.field("snippetId"), args.snippetId) && q.eq(q.field("userId"), identity.subject))
            .first()

        if (existing) {
            await ctx.db.delete(existing._id)
        } else {
            await ctx.db.insert("stars", {
                userId: identity.subject,
                snippetId: args.snippetId
            })
        }
    }
})

export const addComment = mutation({
    args: {
        snippetId: v.id("snippets"),
        content: v.string(),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("User is not authorized")
        const user = await ctx.db
            .query("users")
            .withIndex("by_user_id")
            .filter((q) => q.eq(q.field("userId"), identity.subject))
            .first()

        if (!user) throw new Error("User not found")

        return await ctx.db.insert("snippetComments", {
            snippetId: args.snippetId,
            userId: identity.subject,
            userName: user.name,
            content: args.content
        })
    },
})

export const deleteComment = mutation({
    args: {
        commentId: v.id("snippetComments"),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) throw new Error("Not authenticated")
        const comment = await ctx.db.get(args.commentId)
        if (!comment) throw new Error("Comment not found")
        if (comment.userId !== identity.subject) throw new Error("User is not authorized to make")
        await ctx.db.delete(args.commentId)
    }
})

export const getStarredSnippets = query({
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity()
        if (!identity) return []
        const stars = await ctx.db.query("stars").withIndex("by_user_id").filter((q) => q.eq(q.field("userId"), identity.subject)).collect()
        const snippets = await Promise.all(stars.map((star) => ctx.db.get(star.snippetId)))
        return snippets.filter((snippet) => snippet !== null)
    }
})
