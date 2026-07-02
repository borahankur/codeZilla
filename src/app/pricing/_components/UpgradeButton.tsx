"use client";

import { useCallback, useState } from "react";
import { Zap } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { useAction } from "convex/react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import toast from "react-hot-toast";
import { api } from "../../../../convex/_generated/api";

interface RazorpayOptions {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    prefill?: { email?: string; name?: string };
    handler: (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
    }) => void;
    modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
    open: () => void;
}

declare global {
    interface Window {
        Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
    }
}

export default function UpgradeButton() {
    const { user } = useUser();
    const createOrder = useAction(api.razorpay.createOrder);
    const verifyAndUpgrade = useAction(api.razorpay.verifyAndUpgrade);
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [scriptLoaded, setScriptLoaded] = useState(false);

    const handleUpgrade = useCallback(async () => {
        if (!scriptLoaded || !window.Razorpay) {
            toast.error("Payment system loading, please try again");
            return;
        }

        setLoading(true);
        try {
            const order = await createOrder();
            const rzp = new window.Razorpay({
                key: order.keyId,
                amount: order.amount,
                currency: order.currency,
                name: "codeZilla",
                description: "Lifetime Pro Access",
                order_id: order.orderId,
                prefill: {
                    email: user?.primaryEmailAddress?.emailAddress,
                    name: user?.fullName ?? undefined,
                },
                handler: async (response) => {
                    try {
                        await verifyAndUpgrade({
                            razorpayOrderId: response.razorpay_order_id,
                            razorpayPaymentId: response.razorpay_payment_id,
                            razorpaySignature: response.razorpay_signature,
                        });
                        toast.success("Welcome to Pro!");
                        router.refresh();
                    } catch {
                        toast.error("Payment verification failed");
                    }
                },
                modal: {
                    ondismiss: () => toast("Payment cancelled"),
                },
            });
            rzp.open();
        } catch {
            toast.error("Failed to start checkout");
        } finally {
            setLoading(false);
        }
    }, [scriptLoaded, createOrder, verifyAndUpgrade, user, router]);

    return (
        <>
            <Script
                src="https://checkout.razorpay.com/v1/checkout.js"
                onLoad={() => setScriptLoaded(true)}
            />
            <button
                type="button"
                onClick={handleUpgrade}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-8 py-4 text-white 
        bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg 
        hover:from-blue-600 hover:to-blue-700 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
                <Zap className="w-5 h-5" />
                {loading ? "Processing..." : "Upgrade to Pro"}
            </button>
        </>
    );
}
