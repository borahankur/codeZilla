"use node";

import { createHmac } from "crypto";
import { v } from "convex/values";
import { action, internalAction } from "./_generated/server";
import { api } from "./_generated/api";

const keyId = process.env.RAZORPAY_KEY_ID!;
const keySecret = process.env.RAZORPAY_KEY_SECRET!;
const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;

const PRO_AMOUNT = 8900;

function verifyPaymentSignature(
    orderId: string,
    paymentId: string,
    signature: string
): boolean {
    const expected = createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");
    return expected === signature;
}

function verifyWebhookSignature(payload: string, signature: string): boolean {
    const expected = createHmac("sha256", webhookSecret)
        .update(payload)
        .digest("hex");
    return expected === signature;
}

export const createOrder = action({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) throw new Error("Not authenticated");

        const user = await ctx.runQuery(api.users.getUser, {
            userId: identity.subject,
        });
        if (user?.isPro) throw new Error("Already Pro");

        // Razorpay enforces a 40-char max on receipt. Clerk IDs are ~28 chars so we
        // take the last 20 chars + timestamp suffix to stay well within the limit (34 chars).
        const receipt = `${identity.subject.slice(-20)}-${Date.now()}`;
        const response = await fetch("https://api.razorpay.com/v1/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization:
                    "Basic " +
                    Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
            },
            body: JSON.stringify({
                amount: PRO_AMOUNT,
                currency: "INR",
                receipt,
                notes: { userId: identity.subject },
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to create order: ${error}`);
        }

        const order = await response.json();
        return {
            orderId: order.id as string,
            amount: order.amount as number,
            currency: order.currency as string,
            keyId,
        };
    },
});

export const verifyAndUpgrade = action({
    args: {
        razorpayOrderId: v.string(),
        razorpayPaymentId: v.string(),
        razorpaySignature: v.string(),
    },
    handler: async (ctx, args): Promise<{ success: boolean }> => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) throw new Error("Not authenticated");

        const isValid = verifyPaymentSignature(
            args.razorpayOrderId,
            args.razorpayPaymentId,
            args.razorpaySignature
        );
        if (!isValid) throw new Error("Invalid payment signature");

        // Ensure the user row exists — guards against the Clerk webhook not having
        // fired yet (e.g. during local dev or first-time setup). syncUser is a no-op
        // if the user already exists.
        await ctx.runMutation(api.users.syncUser, {
            userId: identity.subject,
            email: identity.email ?? "",
            name: identity.name ?? (identity.givenName ?? ""),
        });

        return await ctx.runMutation(api.users.upgradeToPro, {
            userId: identity.subject,
            razorpayOrderId: args.razorpayOrderId,
            razorpayPaymentId: args.razorpayPaymentId,
        });
    },
});

export const verifyWebhook = internalAction({
    args: {
        payload: v.string(),
        signature: v.string(),
    },
    handler: async (_ctx, args) => {
        if (!verifyWebhookSignature(args.payload, args.signature)) {
            throw new Error("Invalid webhook signature");
        }
        return JSON.parse(args.payload);
    },
});
