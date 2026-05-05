/**
 * Background Service Worker
 * Responsibility: Handle API calls to AI providers securely.
 */

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-8b:generateContent";
const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "summarize") {
        let handler;
        if (request.payload.provider === 'openai') handler = handleOpenAISummarization;
        else if (request.payload.provider === 'groq') handler = handleGroqSummarization;
        else handler = handleGeminiSummarization;

        handler(request.payload)
            .then(sendResponse)
            .catch(error => sendResponse({ error: error.message }));
        return true; 
    }
});

async function handleGeminiSummarization({ content, title, apiKey, length }) {
    if (!apiKey) throw new Error("Gemini API Key is missing.");

    const prompt = `Summarize the following webpage content.\nTitle: ${title}\nLength: ${length}\n\nContent:\n${content}`;

    try {
        const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || `Gemini Error: ${response.status}`);
        }

        const data = await response.json();
        const text = data.candidates[0].content.parts[0].text;
        return parseResult(text);
    } catch (error) {
        return { error: error.message };
    }
}

async function handleOpenAISummarization({ content, title, apiKey, length }) {
    if (!apiKey) throw new Error("OpenAI API Key is missing.");

    try {
        const response = await fetch(OPENAI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are a professional summarizer. Provide a summary and 3-5 key insights." },
                    { role: "user", content: `Title: ${title}\nContent: ${content}` }
                ],
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || `OpenAI Error: ${response.status}`);
        }

        const data = await response.json();
        const text = data.choices[0].message.content;
        return parseResult(text);
    } catch (error) {
        return { error: error.message };
    }
}

async function handleGroqSummarization({ content, title, apiKey, length }) {
    if (!apiKey) throw new Error("Groq API Key is missing.");

    try {
        const response = await fetch(GROQ_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [
                    { role: "system", content: "You are a professional summarizer. Provide a summary and 3-5 key insights." },
                    { role: "user", content: `Title: ${title}\nContent: ${content}` }
                ],
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || `Groq Error: ${response.status}`);
        }

        const data = await response.json();
        const text = data.choices[0].message.content;
        return parseResult(text);
    } catch (error) {
        return { error: error.message };
    }
}

function parseResult(generatedText) {
    const summaryPart = generatedText.split(/Key Insights|Insights:|### Insights/i)[0] || "";
    const summary = summaryPart.replace(/^Summary:|^### Summary/i, '').trim();
    
    const insightsPart = generatedText.split(/Key Insights|Insights:|### Insights/i)[1] || "";
    const insights = insightsPart
        .split('\n')
        .filter(line => line.trim().length > 0)
        .map(line => line.replace(/^[*-\d.]\s*/, '').trim())
        .filter(line => line.length > 5);

    return {
        summary: summary || "Refer to the full text.",
        insights: insights.length > 0 ? insights : ["Check the summary for main points."],
        raw: generatedText
    };
}
