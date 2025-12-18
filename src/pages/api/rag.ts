import { NextApiRequest, NextApiResponse } from "next";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { PineconeStore } from "@langchain/pinecone";
import { Pinecone } from "@pinecone-database/pinecone";
import { HuggingFaceInferenceEmbeddings } from "@langchain/community/embeddings/hf";

// Validate environment variables
const requiredEnvVars = {
    PINECONE_API_KEY: process.env.PINECONE_API_KEY,
    HF_API_KEY: process.env.HF_API_KEY,
    GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
};

for (const [key, value] of Object.entries(requiredEnvVars)) {
    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
}

// Initialize Pinecone client (singleton pattern)
let pineconeClient: Pinecone | null = null;
let pineconeIndex: ReturnType<Pinecone["Index"]> | null = null;

function getPineconeIndex() {
    if (!pineconeClient) {
        pineconeClient = new Pinecone({ apiKey: requiredEnvVars.PINECONE_API_KEY! });
    }
    if (!pineconeIndex) {
        pineconeIndex = pineconeClient.Index("topic-chat-index");
    }
    return pineconeIndex;
}

// Initialize embeddings (singleton pattern)
let embeddingsInstance: HuggingFaceInferenceEmbeddings | null = null;

function getEmbeddings() {
    if (!embeddingsInstance) {
        embeddingsInstance = new HuggingFaceInferenceEmbeddings({
            apiKey: requiredEnvVars.HF_API_KEY!,
            model: "sentence-transformers/all-MiniLM-L6-v2",
        });
    }
    return embeddingsInstance;
}

// Cache vector store instance
let vectorStoreInstance: PineconeStore | null = null;

async function getVectorStore(): Promise<PineconeStore> {
    if (!vectorStoreInstance) {
        const embeddings = getEmbeddings();
        const index = getPineconeIndex();
        vectorStoreInstance = await PineconeStore.fromExistingIndex(embeddings, {
            pineconeIndex: index,
        });
    }
    return vectorStoreInstance;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== "GET") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    const { human, topic } = req.query;

    if (typeof human !== "string" || !human.trim()) {
        return res.status(400).json({ error: "Invalid or missing 'human' query parameter." });
    }

    const searchTopic = typeof topic === "string" 
        ? topic.replace(/-/g, " ") 
        : "general";

    try {
        const vectorStore = await getVectorStore();
        const queryText = `${searchTopic}: ${human}`;
        const docsAll = await vectorStore.similaritySearch(queryText, 10);
        const docs = docsAll.filter(doc => doc.metadata?.topic === searchTopic);

        if (docs.length === 0) {
            return res.status(404).json({ error: "No relevant documents found for the given topic." });
        }

        const context = docs
            .map(
                d => `From ${d.metadata?.source ?? "unknown file"}, page ${d.metadata?.page ?? "?"}:\n${d.pageContent}`
            )
            .join("\n\n");

        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders();

        const model = new ChatGoogleGenerativeAI({
            temperature: 0.7,
            model: "gemini-2.5-flash",
            apiKey: requiredEnvVars.GOOGLE_API_KEY!,
            streaming: true,
        });

        const stream = await model.stream([
            {
                role: "system",
                content: `You are a highly professional AI assistant.
                Answer questions strictly based on the provided context.
                Whenever you use information from the context, explicitly mention the **source PDF file and page number**.
                Do NOT provide information not included in the context.

                Context:
                ${context}`
            },
            { role: "user", content: human },
        ]);

        for await (const chunk of stream) {
            const token = chunk.content ?? "";
            if (token) {
                res.write(`data: ${JSON.stringify({ token })}\n\n`);
            }
        }

        res.write("data: [DONE]\n\n");
        res.end();

    } catch (error) {
        console.error("Streaming error:", error);
        if (!res.headersSent) {
            res.status(500).json({ error: "An error occurred during streaming." });
        } else {
            res.write(`data: ${JSON.stringify({ error: "An error occurred during streaming." })}\n\n`);
            res.end();
        }
    }
}
