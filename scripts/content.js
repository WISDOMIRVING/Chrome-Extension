/**
 * Content Script for AI Page Summarizer
 * Responsibility: Extract the most relevant text content from the current page.
 */

function extractContent() {
    // 1. Try to find the main article content
    const selectors = [
        'article',
        'main',
        '.main-content',
        '#content',
        '.post-content',
        '.article-body',
        '.entry-content'
    ];

    let contentElement = null;
    for (const selector of selectors) {
        const el = document.querySelector(selector);
        if (el) {
            contentElement = el;
            break;
        }
    }

    // Fallback: If no common article containers found, use body but filter it
    if (!contentElement) {
        contentElement = document.body;
    }

    // Clone the element so we don't modify the actual page
    const clone = contentElement.cloneNode(true);

    // Remove unwanted elements from the clone
    const unwantedSelectors = [
        'nav', 'footer', 'aside', 'header', 'script', 'style', 'noscript', 
        'iframe', 'svg', 'form', '.ads', '.sidebar', '.menu', '.footer',
        '.comments', '#comments', '.nav', '.related', '.social-share'
    ];

    unwantedSelectors.forEach(selector => {
        clone.querySelectorAll(selector).forEach(el => el.remove());
    });

    // Get text and clean it up
    let text = clone.innerText || clone.textContent;
    
    // Basic cleaning: remove excessive whitespace
    text = text.replace(/\s\s+/g, ' ').trim();

    // Limit text length to prevent API overload (approx 10k chars)
    const maxLength = 12000;
    const truncated = text.length > maxLength;
    const finalContent = truncated ? text.substring(0, maxLength) + "..." : text;

    return {
        title: document.title,
        url: window.location.href,
        content: finalContent,
        wordCount: text.split(/\s+/).length,
        isTruncated: truncated
    };
}

// Listen for messages from the popup or background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extractContent") {
        const data = extractContent();
        sendResponse(data);
    } else if (request.action === "highlight") {
        highlightText(request.keywords);
        sendResponse({ success: true });
    }
    return true; // Keep channel open for async response
});

function highlightText(keywords) {
    if (!keywords || keywords.length === 0) return;

    // Use a simple mark.js-like approach or basic DOM traversal
    // We'll look for paragraphs and highlight if they contain many keywords
    const paragraphs = document.querySelectorAll('p, li, article div');
    
    paragraphs.forEach(p => {
        const text = p.innerText.toLowerCase();
        let matchCount = 0;
        
        keywords.forEach(keyword => {
            if (text.includes(keyword.toLowerCase())) {
                matchCount++;
            }
        });

        // If paragraph is relevant (contains at least one keyword)
        if (matchCount > 0) {
            p.style.backgroundColor = 'rgba(99, 102, 241, 0.2)'; // Primary color with alpha
            p.style.borderLeft = '4px solid #6366f1';
            p.style.paddingLeft = '10px';
            p.style.transition = 'all 0.5s ease';
            p.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });
}
