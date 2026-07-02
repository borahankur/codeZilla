import { NextRequest, NextResponse } from "next/server";

const JDOODLE_CLIENT_ID     = process.env.JDOODLE_CLIENT_ID     ?? "";
const JDOODLE_CLIENT_SECRET = process.env.JDOODLE_CLIENT_SECRET ?? "";

// JDoodle language identifiers + version indices
// Full list: https://api.jdoodle.com/v1/languages
const LANGUAGE_CONFIG: Record<string, { language: string; versionIndex: string }> = {
    javascript: { language: "nodejs",      versionIndex: "4" },
    typescript: { language: "typescript",  versionIndex: "0" },
    python:     { language: "python3",     versionIndex: "4" },
    java:       { language: "java",        versionIndex: "4" },
    go:         { language: "go",          versionIndex: "4" },
    rust:       { language: "rust",        versionIndex: "4" },
    cpp:        { language: "cpp17",       versionIndex: "0" },
    csharp:     { language: "csharp",      versionIndex: "3" },
    ruby:       { language: "ruby",        versionIndex: "4" },
    swift:      { language: "swift",       versionIndex: "4" },
};

export async function POST(req: NextRequest) {
    try {
        const { language, files } = await req.json();
        const sourceCode = files?.[0]?.content ?? "";
        const config = LANGUAGE_CONFIG[language];

        if (!config) {
            return NextResponse.json(
                { message: `Unsupported language: ${language}` },
                { status: 400 }
            );
        }

        const response = await fetch("https://api.jdoodle.com/v1/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                clientId:     JDOODLE_CLIENT_ID,
                clientSecret: JDOODLE_CLIENT_SECRET,
                script:       sourceCode,
                language:     config.language,
                versionIndex: config.versionIndex,
            }),
        });

        const data = await response.json();
        return NextResponse.json(translateToPiston(data));
    } catch {
        return NextResponse.json(
            { message: "Failed to reach the code execution service" },
            { status: 502 }
        );
    }
}

// Translates JDoodle response into Piston's shape so the store needs no changes.
function translateToPiston(j: {
    output?:     string;
    statusCode?: number;
    error?:      string;
}) {
    if (j.statusCode === 429) {
        return { message: "Daily execution limit reached. Please try again tomorrow." };
    }

    if (j.statusCode !== 200 || j.error) {
        const err = j.error || j.output || "Execution error";
        return { run: { code: 1, stderr: err, output: err } };
    }

    return { run: { code: 0, output: j.output ?? "", stderr: "" } };
}
