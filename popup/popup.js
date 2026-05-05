/**
 * Popup Logic for AI Page Summarizer
 */

document.addEventListener('DOMContentLoaded', async () => {
    // UI Elements
    const elements = {
        summarizeBtn: document.getElementById('summarize-btn'),
        resetBtn: document.getElementById('reset-btn'),
        copyBtn: document.getElementById('copy-btn'),
        settingsBtn: document.getElementById('settings-btn'),
        closeSettings: document.getElementById('close-settings'),
        saveSettings: document.getElementById('save-settings'),
        
        mainContent: document.getElementById('main-content'),
        summaryContainer: document.getElementById('summary-container'),
        errorContainer: document.getElementById('error-container'),
        settingsOverlay: document.getElementById('settings-overlay'),
        
        pageTitle: document.getElementById('page-title'),
        pageUrl: document.getElementById('page-url'),
        summaryText: document.getElementById('summary-text'),
        insightsList: document.getElementById('insights-list'),
        readingTime: document.getElementById('reading-time'),
        wordCount: document.getElementById('word-count'),
        errorText: document.getElementById('error-text'),
        
        apiKeyInput: document.getElementById('api-key'),
        summaryLength: document.getElementById('summary-length'),
        loader: document.querySelector('.loader'),
        btnText: document.querySelector('#summarize-btn span')
    };

    let currentPageData = null;

    // 1. Initialize: Get current tab info
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab) {
            elements.pageTitle.textContent = tab.title;
            elements.pageUrl.textContent = tab.url;

            // Check if we have a cached summary for this URL
            const cacheKey = `summary_${tab.url}`;
            const cached = await chrome.storage.local.get(cacheKey);
            if (cached[cacheKey]) {
                displaySummary(cached[cacheKey]);
            }
        }
    } catch (err) {
        console.error("Initialization error:", err);
    }

    // 2. Settings Management
    const providerSelect = document.getElementById('ai-provider');
    const geminiSettings = document.getElementById('gemini-settings');
    const openaiSettings = document.getElementById('openai-settings');
    const groqSettings = document.getElementById('groq-settings');
    
    const openaiKeyInput = document.getElementById('openai-key');
    const groqKeyInput = document.getElementById('groq-key');

    providerSelect.addEventListener('change', () => {
        [geminiSettings, openaiSettings, groqSettings].forEach(s => s.classList.add('hidden'));
        document.getElementById(`${providerSelect.value}-settings`).classList.remove('hidden');
    });

    elements.settingsBtn.addEventListener('click', async () => {
        const settings = await chrome.storage.local.get(['apiKey', 'openaiKey', 'groqKey', 'summaryLength', 'provider']);
        elements.apiKeyInput.value = settings.apiKey || '';
        openaiKeyInput.value = settings.openaiKey || '';
        groqKeyInput.value = settings.groqKey || '';
        providerSelect.value = settings.provider || 'gemini';
        elements.summaryLength.value = settings.summaryLength || 'medium';
        
        providerSelect.dispatchEvent(new Event('change'));
        elements.settingsOverlay.classList.remove('hidden');
    });

    elements.closeSettings.addEventListener('click', () => {
        elements.settingsOverlay.classList.add('hidden');
    });

    elements.saveSettings.addEventListener('click', async () => {
        const apiKey = elements.apiKeyInput.value.trim();
        const openaiKey = openaiKeyInput.value.trim();
        const groqKey = groqKeyInput.value.trim();
        const length = elements.summaryLength.value;
        const provider = providerSelect.value;
        
        await chrome.storage.local.set({ 
            apiKey, 
            openaiKey, 
            groqKey,
            summaryLength: length,
            provider
        });
        elements.settingsOverlay.classList.add('hidden');
    });

    // 3. Summarization Logic
    elements.summarizeBtn.addEventListener('click', async () => {
        try {
            setLoading(true);
            elements.errorContainer.classList.add('hidden');

            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // Step A: Extract content from page
            let response;
            try {
                response = await chrome.tabs.sendMessage(tab.id, { action: "extractContent" });
            } catch (err) {
                if (err.message.includes("Could not establish connection")) {
                    throw new Error("Content script not detected. Please refresh the current page and try again.");
                }
                throw err;
            }

            if (!response || !response.content) {
                throw new Error("Could not extract content from this page. Try a different article.");
            }
            
            currentPageData = response;
            elements.wordCount.textContent = response.wordCount;
            elements.readingTime.textContent = `${Math.ceil(response.wordCount / 200)} min`;

            // Step B: Get API settings
            const settings = await chrome.storage.local.get(['apiKey', 'openaiKey', 'groqKey', 'summaryLength', 'provider']);
            const activeProvider = settings.provider || 'gemini';
            
            let activeKey;
            if (activeProvider === 'openai') activeKey = settings.openaiKey;
            else if (activeProvider === 'groq') activeKey = settings.groqKey;
            else activeKey = settings.apiKey;

            if (!activeKey) {
                setLoading(false);
                elements.settingsBtn.click();
                return;
            }

            // Step C: Request summary from background script
            const summaryResult = await chrome.runtime.sendMessage({
                action: "summarize",
                payload: {
                    content: response.content,
                    title: response.title,
                    apiKey: activeKey,
                    provider: activeProvider,
                    length: settings.summaryLength
                }
            });

            if (summaryResult.error) {
                throw new Error(summaryResult.error);
            }

            // Step D: Cache and display
            const finalData = {
                ...summaryResult,
                wordCount: response.wordCount,
                readingTime: `${Math.ceil(response.wordCount / 200)} min`,
                url: tab.url
            };

            await chrome.storage.local.set({ [`summary_${tab.url}`]: finalData });
            displaySummary(finalData);

        } catch (error) {
            showError(error.message);
        } finally {
            setLoading(false);
        }
    });

    // 4. Utility Functions
    function displaySummary(data) {
        elements.summaryText.textContent = data.summary;
        elements.insightsList.innerHTML = data.insights.map(i => `<li>${i}</li>`).join('');
        elements.wordCount.textContent = data.wordCount || '--';
        elements.readingTime.textContent = data.readingTime || '--';
        
        elements.summaryContainer.classList.remove('hidden');
        elements.summarizeBtn.classList.add('hidden');
    }

    function setLoading(isLoading) {
        if (isLoading) {
            elements.loader.classList.remove('hidden');
            elements.btnText.textContent = "Analyzing...";
            elements.summarizeBtn.disabled = true;
        } else {
            elements.loader.classList.add('hidden');
            elements.btnText.textContent = "Summarize Page";
            elements.summarizeBtn.disabled = false;
        }
    }

    function showError(msg) {
        elements.errorText.textContent = msg;
        elements.errorContainer.classList.remove('hidden');
    }

    // 5. Reset and Copy
    elements.resetBtn.addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        await chrome.storage.local.remove(`summary_${tab.url}`);
        elements.summaryContainer.classList.add('hidden');
        elements.summarizeBtn.classList.remove('hidden');
    });

    elements.copyBtn.addEventListener('click', () => {
        const text = `Summary: ${elements.summaryText.textContent}\n\nKey Insights:\n${Array.from(elements.insightsList.querySelectorAll('li')).map(li => `- ${li.textContent}`).join('\n')}`;
        navigator.clipboard.writeText(text);
        
        // Visual feedback
        const originalHtml = elements.copyBtn.innerHTML;
        elements.copyBtn.innerHTML = "Copied!";
        setTimeout(() => elements.copyBtn.innerHTML = originalHtml, 2000);
    });

    const highlightBtn = document.getElementById('highlight-btn');
    highlightBtn.addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const keywords = Array.from(elements.insightsList.querySelectorAll('li')).map(li => li.textContent.split(' ').slice(0, 3).join(' '));
        
        chrome.tabs.sendMessage(tab.id, { 
            action: "highlight", 
            keywords: keywords 
        });

        // Visual feedback
        const originalHtml = highlightBtn.innerHTML;
        highlightBtn.innerHTML = "Highlighted!";
        setTimeout(() => highlightBtn.innerHTML = originalHtml, 2000);
    });
});
