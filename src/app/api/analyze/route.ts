import { auth } from "@clerk/nextjs/server";
import Groq from "groq-sdk";
import { NextRequest } from "next/server";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(req: NextRequest) {
    const { userId } = await auth();
    if (!userId) return new Response("Unauthorized", { status: 401 });

    const { code, language } = await req.json();
    if (!code?.trim()) return new Response("No code provided", { status: 400 });

    const prompt = `You are a senior ${language} engineer doing a brutal, no-fluff code review. Be direct, specific, and quantitative wherever possible.

Analyze the code below and respond with exactly these five sections:

## 🔴 Critical Issues
Bugs, crashes, security holes, or data-loss risks. For each: state what breaks, under what input/condition, and what the impact is. If none, write "None found."

## ⚡ Performance
Give concrete complexity analysis: time (O(?)), space (O(?)), and any unnecessary allocations or repeated work. Name the exact line or variable causing the problem. If the code is already optimal, say so with the reasoning.

## 🐛 Edge Cases & Error Handling
List inputs or states that will silently fail, return wrong results, or throw unexpectedly. Be specific — what value, what happens.

## ✅ Best Practices
Call out violations of ${language}-specific conventions, patterns, or idioms. Reference the exact variable/function name and explain why it matters.

## 📊 Code Quality Score
Rate the code on these axes, each out of 10, with a one-line justification:
- **Correctness**: X/10 — ...
- **Performance**: X/10 — ...
- **Readability**: X/10 — ...
- **Robustness**: X/10 — ...
- **Overall**: X/10

Rules:
- Be blunt — don't soften findings with "you might consider" or "it could be worth"
- Always use actual numbers: line counts, complexity bounds, input sizes, percentages
- Reference exact variable names, function names, and logic from the code
- Maximum 3 bullets per section (except the score section)
- Do not suggest rewrites, only diagnose

\`\`\`${language}
${code}
\`\`\``;

    try {
        const completion = await groq.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: prompt }],
            stream: true,
        });

        const stream = new ReadableStream({
            async start(controller) {
                try {
                    for await (const chunk of completion) {
                        const text = chunk.choices[0]?.delta?.content ?? "";
                        if (text) controller.enqueue(new TextEncoder().encode(text));
                    }
                } catch (e) {
                    controller.error(e);
                } finally {
                    controller.close();
                }
            },
        });

        return new Response(stream, {
            headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
    } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        console.error("[/api/analyze]", message);
        return new Response(message, { status: 500 });
    }
}
