import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const syncUser = mutation({
    args: {
        userId: v.string(),
        email: v.string(),
        name: v.string(),
    },
    handler: async (ctx, args) => {
        const existingUser = await ctx.db
            .query("users")
            .filter(q => q.eq(q.field("userId"), args.userId))
            .first();

        if (!existingUser) {
            await ctx.db.insert("users", {
                userId: args.userId,
                email: args.email,
                name: args.name,
                isPro: false
            });
        }
    },
});

export const getUser = query({
    args: { userId: v.string() },
    handler: async (ctx, args) => {
        if (!args.userId)
            return null;
        const user = await ctx.db.query("users").withIndex("by_user_id").filter((q) => q.eq(q.field("userId"), args.userId)).first();

        if (!user)
            return null;

        return user;
    },
})

export const deleteUser = mutation({
    args: { userId: v.string() },
    handler: async (ctx, args) => {
        // Anonymize snippets so shared links keep working
        const snippets = await ctx.db
            .query("snippets")
            .withIndex("by_user_id", q => q.eq("userId", args.userId))
            .collect();

        for (const snippet of snippets) {
            await ctx.db.patch(snippet._id, { userId: "deleted", userName: "Deleted User" });
        }

        // Anonymize comments the user left on any snippet
        const comments = await ctx.db
            .query("snippetComments")
            .filter(q => q.eq(q.field("userId"), args.userId))
            .collect();

        for (const comment of comments) {
            await ctx.db.patch(comment._id, { userId: "deleted", userName: "Deleted User" });
        }

        // Delete private data with no external value
        const executions = await ctx.db
            .query("codeExecutions")
            .withIndex("by_user_id", q => q.eq("userId", args.userId))
            .collect();
        for (const execution of executions) await ctx.db.delete(execution._id);

        const stars = await ctx.db
            .query("stars")
            .withIndex("by_user_id", q => q.eq("userId", args.userId))
            .collect();
        for (const star of stars) await ctx.db.delete(star._id);

        const aiUsage = await ctx.db
            .query("aiAnalysisUsage")
            .withIndex("by_user_and_date", q => q.eq("userId", args.userId))
            .collect();
        for (const record of aiUsage) await ctx.db.delete(record._id);

        // Finally delete the user row
        const user = await ctx.db
            .query("users")
            .withIndex("by_user_id", q => q.eq("userId", args.userId))
            .first();
        if (user) await ctx.db.delete(user._id);
    },
});

export const upgradeToPro = mutation({
    args: {
        userId : v.string(),
        razorpayOrderId: v.string(),
        razorpayPaymentId: v.string(),
    },
    handler: async (ctx, args) => {
        const user = await ctx.db.query("users").withIndex("by_user_id").filter((q) => q.eq(q.field("userId"), args.userId)).first();

        if (!user) throw new Error("User not found");

        if (user.isPro && user.razorpayOrderId === args.razorpayOrderId) {
            return { success: true };
        }
        if (user.isPro) {
            return { success: true };
        }

        // replace instead of patch drops stale fields (e.g. old lemonSqueezy fields)
        // that no longer exist in the schema and would fail Convex's document validator.
        await ctx.db.replace(user._id, {
            userId: user.userId,
            email: user.email,
            name: user.name,
            isPro: true,
            proSince: Date.now(),
            razorpayOrderId: args.razorpayOrderId,
            razorpayPaymentId: args.razorpayPaymentId,
        });
        return { success: true };
    },
})
