/** @type {import('next').NextConfig} */
const nextConfig = {
    output: "standalone",
    // Files read from disk at runtime via process.cwd(), which output tracing can't follow.
    // Without these, serverless hosts (Vercel) ship the functions without the data.
    outputFileTracingIncludes: {
        "/api/ziwei/reading": ["./data/readings/v4/**"],
        "/api/ziwei/timing": ["./data/readings/v4/**"],
        "/api/shunshi": ["./data/readings/v4/**", "./engine/**", "./knowledge/tianji-ziwei/**"],
        "/api/knowledge/tianji": ["./knowledge/tianji-ziwei/**"],
    },
};

export default nextConfig;
