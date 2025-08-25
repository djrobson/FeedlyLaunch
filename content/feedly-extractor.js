// Feedly Read Later Launcher - Content Script
// Extracts article links from Feedly "Read Later" page

class FeedlyExtractor {
    constructor() {
        this.isReadLaterPage = false;
        this.articles = [];
        this.observer = null;
        this.init();
    }

    init() {
        // Check if we're on the Read Later page
        this.checkPage();
        
        // Set up message listener for popup communication
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === 'getArticles') {
                this.extractArticles();
                sendResponse({
                    isReadLaterPage: this.isReadLaterPage,
                    articles: this.articles,
                    count: this.articles.length
                });
            } else if (request.action === 'clearReadLater') {
                this.clearReadLaterArticles(request.rate || 2).then(result => {
                    sendResponse(result);
                });
                return true; // Keep message channel open for async response
            }
            return true;
        });

        // Monitor page changes (Feedly is a SPA)
        this.observePageChanges();
    }

    checkPage() {
        const url = window.location.href;
        this.isReadLaterPage = url.includes('feedly.com/i/saved') || 
                              url.includes('feedly.com/i/board/content/user/') && url.includes('/tag/global.saved');
        
        if (this.isReadLaterPage) {
            console.log('Feedly Read Later Launcher: Detected Read Later page');
        }
    }

    observePageChanges() {
        // Watch for URL changes in SPA
        let lastUrl = location.href;
        new MutationObserver(() => {
            const url = location.href;
            if (url !== lastUrl) {
                lastUrl = url;
                this.checkPage();
            }
        }).observe(document, { subtree: true, childList: true });

        // Watch for content changes
        this.observer = new MutationObserver(() => {
            if (this.isReadLaterPage) {
                this.extractArticles();
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    extractArticles() {
        if (!this.isReadLaterPage) {
            this.articles = [];
            return;
        }

        const articles = [];
        
        // Multiple selectors to catch different Feedly layouts and article formats
        const selectors = [
            // Primary article links in entries
            '.entry .fx a[href*="http"]',
            '.EntryTitleLink a[href*="http"]',
            '.entry-title a[href*="http"]',
            '.entry-content a[href*="http"]',
            
            // Alternative selectors for different Feedly views
            '[data-entry-id] a[href*="http"]',
            '.entry-row a[href*="http"]',
            '.StreamEntry a[href*="http"]',
            
            // General article selectors
            'article a[href*="http"]',
            '.fx a[href*="http"]'
        ];

        // Try each selector and collect unique article URLs
        const foundUrls = new Set();
        
        selectors.forEach(selector => {
            try {
                const links = document.querySelectorAll(selector);
                links.forEach(link => {
                    const href = link.href;
                    
                    // Filter out internal Feedly links and navigation
                    if (href && 
                        !href.includes('feedly.com') && 
                        !href.includes('javascript:') &&
                        !href.includes('#') &&
                        (href.startsWith('http://') || href.startsWith('https://'))) {
                        
                        // Skip generic source links from metadata
                        const isSourceLink = this.isSourceLink(link);
                        if (isSourceLink) {
                            continue;
                        }
                        
                        // Check if this looks like an article link (not an image, icon, etc.)
                        const isArticleLink = this.isLikelyArticleLink(link, href);
                        
                        if (isArticleLink && !foundUrls.has(href)) {
                            foundUrls.add(href);
                            
                            articles.push({
                                url: href,
                                title: this.extractTitle(link),
                                selector: selector
                            });
                        }
                    }
                });
            } catch (e) {
                console.warn('Feedly extractor selector failed:', selector, e);
            }
        });

        // Sort articles by page position (top to bottom)
        articles.sort((a, b) => {
            const aElement = document.querySelector(`a[href="${a.url}"]`);
            const bElement = document.querySelector(`a[href="${b.url}"]`);
            
            if (aElement && bElement) {
                const aRect = aElement.getBoundingClientRect();
                const bRect = bElement.getBoundingClientRect();
                return aRect.top - bRect.top;
            }
            return 0;
        });

        this.articles = articles;
        console.log(`Feedly Read Later Launcher: Found ${articles.length} articles`);
    }

    isSourceLink(link) {
        // Check if this is a generic source/site link from EntryMetadata
        const sourceContainers = link.closest('[class*="EntryMetadata"]');
        return !!sourceContainers;
    }

    isLikelyArticleLink(link, href) {
        // Check if the link appears to be a main article link rather than auxiliary content
        
        // Skip if it's clearly not an article (images, etc.)
        if (href.match(/\.(jpg|jpeg|png|gif|svg|ico|css|js)$/i)) {
            return false;
        }

        // Look for parent containers that suggest this is a main article link
        const articleContainers = link.closest('.entry, .EntryTitle, .StreamEntry, [data-entry-id], article');
        if (articleContainers) {
            return true;
        }

        // Check if the link has text content (likely a title)
        const linkText = link.textContent.trim();
        if (linkText.length > 10) { // Arbitrary threshold for meaningful titles
            return true;
        }

        // Check if it's in a title-like context
        const titleElements = link.closest('h1, h2, h3, h4, .title, .headline, [class*="title"], [class*="headline"]');
        if (titleElements) {
            return true;
        }

        return false;
    }

    extractTitle(link) {
        // Try to get a meaningful title for the article
        
        // First, try the link text itself
        let title = link.textContent.trim();
        if (title && title.length > 5) {
            return title;
        }

        // Try title attribute
        title = link.getAttribute('title');
        if (title && title.length > 5) {
            return title;
        }

        // Look for title in parent elements
        const titleParent = link.closest('[class*="title"], [class*="headline"], h1, h2, h3, h4');
        if (titleParent) {
            title = titleParent.textContent.trim();
            if (title && title.length > 5) {
                return title;
            }
        }

        // Fallback to hostname
        try {
            const url = new URL(link.href);
            return `Article from ${url.hostname}`;
        } catch (e) {
            return 'Article';
        }
    }

    async clearReadLaterArticles(rate = 2) {
        if (!this.isReadLaterPage) {
            return { success: false, error: 'Not on Read Later page' };
        }

        try {
            // Find all articles in the StreamPage
            const streamPage = document.querySelector('.StreamPage');
            if (!streamPage) {
                return { success: false, error: 'StreamPage not found' };
            }

            // Find all Read Later buttons with accent color (indicating they are in Read Later)
            const readLaterButtons = streamPage.querySelectorAll('button[aria-label="Read Later"]');
            
            let clearedCount = 0;
            let totalFound = 0;
            const delay = 1000 / rate; // Convert rate to milliseconds

            console.log(`Found ${readLaterButtons.length} Read Later buttons`);

            for (const button of readLaterButtons) {
                // Check if the button has an accent-colored icon (meaning it's in Read Later)
                const svgIcon = button.querySelector('svg[class*="color--accent"]');
                
                if (svgIcon) {
                    totalFound++;
                    
                    try {
                        // Click the button to remove from Read Later
                        button.click();
                        clearedCount++;
                        
                        console.log(`Cleared article ${clearedCount}/${totalFound}`);
                        
                        // Wait between clicks to avoid overwhelming the server
                        if (clearedCount < totalFound) {
                            await this.sleep(delay);
                        }
                        
                    } catch (error) {
                        console.warn('Failed to click Read Later button:', error);
                    }
                } else {
                    // Check if it has secondary color (already removed)
                    const secondaryIcon = button.querySelector('svg[class*="color--secondary"]');
                    if (secondaryIcon) {
                        console.log('Found article already removed from Read Later (secondary color)');
                    }
                }
            }

            console.log(`Cleared ${clearedCount} articles from Read Later`);
            
            return {
                success: true,
                cleared: clearedCount,
                total: totalFound,
                message: `Removed ${clearedCount} articles from Read Later`
            };

        } catch (error) {
            console.error('Error clearing Read Later articles:', error);
            return {
                success: false,
                error: error.message,
                cleared: 0,
                total: 0
            };
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize the extractor
new FeedlyExtractor();