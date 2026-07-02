import { httpRouter } from "convex/server";
import { httpAction } from './_generated/server'
import { Webhook } from "svix";
import { WebhookEvent } from "@clerk/nextjs/server";
import { api } from './_generated/api';

const http = httpRouter();

async function verifyRazorpaySignature(
    payload: string,
    signature: string,
    secret: string
): Promise<boolean> {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
    const buffer = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
    const expectedHex = Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, "0"))
        .join("");
    return expectedHex === signature;
}

http.route({
    path: '/razorpay-webhook',
    method: 'POST',
    handler: httpAction(async (ctx, request) => {
        const payloadString = await request.text();
        const signature = request.headers.get('x-razorpay-signature');
        if (!signature) {
            return new Response("Missing X-Razorpay-Signature header", { status: 400 });
        }

        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
        if (!webhookSecret) {
            return new Response("Webhook secret not configured", { status: 500 });
        }

        const isValid = await verifyRazorpaySignature(payloadString, signature, webhookSecret);
        if (!isValid) {
            return new Response("Invalid signature", { status: 400 });
        }

        try {
            const event = JSON.parse(payloadString);
            if (event.event === "payment.captured") {
                const payment = event.payload.payment.entity;
                const userId = payment.notes?.userId;
                if (!userId) {
                    console.log("No userId in payment notes, cannot upgrade user");
                    return new Response("Webhook processed", { status: 200 });
                }

                await ctx.runMutation(api.users.upgradeToPro, {
                    userId,
                    razorpayOrderId: payment.order_id,
                    razorpayPaymentId: payment.id,
                });
            }
            return new Response("Webhook processed successfully", { status: 200 });
        } catch (error) {
            console.log("Error processing Razorpay webhook", error);
            return new Response("Error processing webhook", { status: 500 });
        }
    }),
});

http.route({
    path: "/clerk-webhook",
    method: "POST",
    handler: httpAction(async (ctx, request) => {
        const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
        if (!webhookSecret) {
            throw new Error("Missing webhook secret");
        }

        const svix_id        = request.headers.get("svix-id");
        const svix_signature = request.headers.get("svix-signature");
        const svix_timestamp = request.headers.get("svix-timestamp");

        if (!svix_id || !svix_signature || !svix_timestamp) {
            return new Response("Missing svix headers!!", { status: 400 });
        }

        const payload = await request.json();
        const body = JSON.stringify(payload);

        const wh = new Webhook(webhookSecret);
        let evt: WebhookEvent;

        try {
            evt = wh.verify(body, {
                "svix-id":        svix_id,
                "svix-timestamp": svix_timestamp,
                "svix-signature": svix_signature,
            }) as WebhookEvent;
        } catch (error) {
            console.log("Error verifying the webhook", error);
            return new Response("Error occured", { status: 400 });
        }

        if (evt.type === "user.created") {
            const { id, email_addresses, first_name, last_name } = evt.data;
            const email = email_addresses[0].email_address;
            const name  = `${first_name || ""} ${last_name || ""}`.trim();

            try {
                await ctx.runMutation(api.users.syncUser, { userId: id, name, email });
            } catch (error) {
                console.log("error in creating a user", error);
                return new Response("Error creating a new user", { status: 500 });
            }
        }

        if (evt.type === "user.deleted") {
            const { id } = evt.data;
            if (id) {
                try {
                    await ctx.runMutation(api.users.deleteUser, { userId: id });
                } catch (error) {
                    console.log("error deleting user", error);
                    return new Response("Error deleting user", { status: 500 });
                }
            }
        }

        return new Response("Webhook processed successfully", { status: 200 });
    }),
});

export default http;
