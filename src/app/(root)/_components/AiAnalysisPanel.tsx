"use client";

import { useCodeEditorStore } from "@/store/useCodeEditorStore";
import { useUser } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Sparkles, AlertTriangle, Loader2, Lock } from "lucide-react";
import { useState } from "react";

function AiAnalysisPanel() {
    const { getCode, language } = useCodeEditorStore();
    const { user } = useUser();

    const [analysis, setAnalysis] = useState("");
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const checkAndIncrement = useMutation(api.aiAnalysis.checkAndIncrementUsage);
    const usage = useQuery(
        api.aiAnalysis.getUsageToday,
        user ? { userId: user.id } : "skip"
    );

    const convexUser = useQuery(
        api.users.getUser,
        user ? { userId: user.id } : "skip"
    );

    const isPro = convexUser?.isPro ?? false;
    const usedToday = usage?.count ?? 0;
    const dailyLimit = usage?.limit ?? 10;
    const limitReached = usedToday >= dailyLimit;

    const handleAnalyze = async () => {
        const code = getCode();
        if (!code?.trim()) {
            setError("Write some code first before analyzing.");
            return;
        }

        setIsAnalyzing(true);
        setAnalysis("");
        setError(null);

        try {
            const response = await fetch("/api/analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, language }),
            });

            if (!response.ok) {
                throw new Error(await response.text() || "Analysis failed");
            }

            const reader = response.body!.getReader();
            const decoder = new TextDecoder();

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                setAnalysis(prev => prev + decoder.decode(value, { stream: true }));
            }

            // Only increment after a successful stream
            await checkAndIncrement();
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Failed to analyze code");
        } finally {
            setIsAnalyzing(false);
        }
    };

    if (!isPro) {
        return (
            <div className="h-full flex flex-col items-center justify-center gap-4 text-center px-6">
                <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-purple-500/10 ring-1 ring-purple-500/20">
                    <Lock className="w-6 h-6 text-purple-400" />
                </div>
                <div>
                    <p className="text-white font-medium mb-1">Pro Feature</p>
                    <p className="text-gray-400 text-sm">
                        Upgrade to Pro to unlock AI-powered code analysis.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-sm text-gray-400">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span>
                        {usedToday}/{dailyLimit} analyses used today
                    </span>
                </div>
                <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || limitReached}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg
                        bg-gradient-to-r from-purple-500 to-purple-600
                        hover:from-purple-600 hover:to-purple-700
                        disabled:opacity-50 disabled:cursor-not-allowed
                        text-white transition-all"
                >
                    {isAnalyzing ? (
                        <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Analyzing...
                        </>
                    ) : (
                        <>
                            <Sparkles className="w-3.5 h-3.5" />
                            {limitReached ? "Limit Reached" : "Analyze Code"}
                        </>
                    )}
                </button>
            </div>

            {/* Output area */}
            <div className="relative flex-1 bg-[#1e1e2e]/50 backdrop-blur-sm border border-[#313244] rounded-xl p-4 overflow-auto font-mono text-sm">
                {error ? (
                    <div className="flex items-start gap-3 text-red-400">
                        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <p>{error}</p>
                    </div>
                ) : analysis ? (
                    <div className="space-y-4 text-gray-300 whitespace-pre-wrap leading-relaxed font-sans text-sm">
                        {analysis}
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500">
                        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gray-800/50 ring-1 ring-gray-700/50 mb-4">
                            <Sparkles className="w-6 h-6" />
                        </div>
                        <p className="text-center">
                            {limitReached
                                ? "Daily limit reached. Come back tomorrow."
                                : "Click \"Analyze Code\" to get AI insights on your code."}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default AiAnalysisPanel;
