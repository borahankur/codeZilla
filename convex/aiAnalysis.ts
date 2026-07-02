import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const DAILY_LIMIT = 10;

export const getUsageToday = query({
    args: { userId: v.string() },
    handler: async (ctx, args) => {
        const today = new Date().toISOString().split("T")[0];
        const usage = await ctx.db
            .query("aiAnalysisUsage")
            .withIndex("by_user_and_date", q =>
                q.eq("userId", args.userId).eq("date", today)
            )
            .first();
        return { count: usage?.count ?? 0, limit: DAILY_LIMIT };
    },
});

export const checkAndIncrementUsage = mutation({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) throw new Error("Not authenticated");

        const user = await ctx.db
            .query("users")
            .withIndex("by_user_id", q => q.eq("userId", identity.subject))
            .first();

        if (!user?.isPro) throw new Error("Pro subscription required");

        const today = new Date().toISOString().split("T")[0];
        const existing = await ctx.db
            .query("aiAnalysisUsage")
            .withIndex("by_user_and_date", q =>
                q.eq("userId", identity.subject).eq("date", today)
            )
            .first();

        if (existing) {
            if (existing.count >= DAILY_LIMIT) {
                throw new Error(`Daily limit of ${DAILY_LIMIT} analyses reached. Resets at midnight.`);
            }
            await ctx.db.patch(existing._id, { count: existing.count + 1 });
            return { count: existing.count + 1, limit: DAILY_LIMIT };
        }

        await ctx.db.insert("aiAnalysisUsage", {
            userId: identity.subject,
            date: today,
            count: 1,
        });
        return { count: 1, limit: DAILY_LIMIT };
    },
});
