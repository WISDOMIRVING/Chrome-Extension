# AI Page Summarizer - Universal Chrome Extension (Manifest V3)

A high-performance, multi-provider Chrome Extension that extracts webpage content and generates structured AI summaries using your choice of Google Gemini, OpenAI, or Groq.

![Extension Preview](C:/Users/HP/.gemini/antigravity/brain/68e886d2-1416-488a-90bd-41b3a3acc331/extension_logo_1777967803752.png)

## 🚀 Key Features

- **Multi-Provider Support**: Choose between **Google Gemini**, **OpenAI**, or **Groq (Llama 3)** depending on your quota and speed preferences.
- **Intelligent Extraction**: Heuristic-based cleaning to isolate the main article text from ads and navigation.
- **In-Page Highlighting**: Visually highlight key sections of the webpage based on AI insights.
- **Real-Time Stats**: Estimated reading time and word count for every page.
- **Premium Design**: Dark mode interface with glassmorphism and smooth animations.

## 🛠️ Setup Instructions (Local Installation)

1. **Download/Clone** this repository to your local machine.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **"Developer mode"** in the top-right corner.
4. Click **"Load unpacked"** and select the project folder.
5. Click the extension icon in your toolbar, go to **Settings (Gear icon)**, and enter your API key for your preferred provider:
   - **Gemini**: [Get Key](https://aistudio.google.com/app/apikey)
   - **OpenAI**: [Get Key](https://platform.openai.com/api-keys)
   - **Groq**: [Get Key](https://console.groq.com/keys) (Recommended for Free Tier)

## 🏗️ Architecture Explanation

The extension follows a decoupled, message-driven architecture:

- **Popup UI (`/popup`)**: A vanilla JS/CSS interface that handles user interaction and displays results. It communicates with the background and content scripts via `chrome.runtime`.
- **Content Script (`scripts/content.js`)**: Injects into the active tab to scrape the DOM. It uses a custom heuristic to identify "meaningful" content (filtering out `<nav>`, `<footer>`, etc.).
- **Background Service Worker (`scripts/background.js`)**: The "Brain" of the extension. It handles all network requests to AI providers. This keeps the logic centralized and secures API keys away from the webpage's context.
- **Storage Layer**: Uses `chrome.storage.local` to cache summaries by URL and persist user settings (provider choice and API keys).

## 🧠 AI Integration Explanation

We support three distinct integration patterns:
1. **Gemini (REST)**: Uses the `generativelanguage` API with a specific focus on the `v1beta` models (like Flash 8B) for speed.
2. **OpenAI (Chat Completions)**: Standard integration using `gpt-4o-mini` for high reliability.
3. **Groq (Llama 3)**: An OpenAI-compatible integration using the ultra-fast Llama 3.3 model. This is the primary recommendation for users on a free tier due to its generous rate limits.

## 🔒 Security Decisions

- **Local Storage ONLY**: API keys are stored only in your browser's local storage. They are never transmitted to any third-party server other than the AI provider you select.
- **Secure Messaging**: We use standard Chrome message passing with internal validation to ensure only the extension can trigger API calls.
- **Content Sanitization**: We extract text using `innerText` and display it in the popup using text content nodes to prevent XSS (Cross-Site Scripting) from malicious webpage content.
- **Minimal Permissions**: The extension only requests `activeTab` (contextual access) and `storage`, avoiding broad "read all your data" permissions.

## ⚖️ Trade-offs

- **Client-Side Processing**: To keep the extension free and local, all processing happens in the browser. This means very large pages (>12k characters) are truncated to ensure API reliability.
- **Heuristic Extraction**: We use a lightweight heuristic script instead of a heavy library like Readability.js. This keeps the extension tiny (under 100KB) but might occasionally miss content on very non-standard websites.
- **Provider Choice**: By offering multiple providers, we increase the codebase complexity but solve the "quota exhaustion" problem common with single-provider extensions.

---
Built with ❤️ for the Modern Web. MIT License.
