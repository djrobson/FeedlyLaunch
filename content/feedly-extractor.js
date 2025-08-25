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
                            return; // Skip this iteration in forEach
                        }
                        
                        // Check if this looks like an article link (not an image, icon, etc.)
                        const isArticleLink = this.isLikelyArticleLink(link, href);
                        
                        if (isArticleLink && !foundUrls.has(href)) {
                            foundUrls.add(href);
                            
                            articles.push({
                                url: href,
                                title: this.extractTitle(link),
                                source: this.extractSource(link),
                                selector: selector
                            });
                        }
                    }
                });
            } catch (e) {
                console.warn('Feedly extractor selector failed:', selector, e);
            }
        });

        // Group articles by source, maintaining chronological order within each group
        const groupedArticles = this.groupArticlesBySource(articles);

        this.articles = groupedArticles;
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

    extractSource(link) {
        // Try to find the source info from EntryMetadataBasic__source-info
        const sourceElement = link.closest('.entry, [data-entry-id], .StreamEntry, article')
                                 ?.querySelector('.EntryMetadataBasic__source-info');
        
        if (sourceElement) {
            return sourceElement.textContent.trim();
        }

        // Fallback: try other source selectors
        const fallbackSelectors = [
            '.entry-source',
            '.source',
            '.feed-name',
            '[class*="source"]',
            '[class*="Source"]'
        ];

        for (const selector of fallbackSelectors) {
            const element = link.closest('.entry, [data-entry-id], .StreamEntry, article')
                               ?.querySelector(selector);
            if (element) {
                return element.textContent.trim();
            }
        }

        // Final fallback: extract hostname from URL
        try {
            const url = new URL(link.href);
            return url.hostname.replace('www.', '');
        } catch (e) {
            return 'Unknown Source';
        }
    }

    groupArticlesBySource(articles) {
        // First, sort articles by their page position (chronological order)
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

        // Group by source while preserving order within groups
        const sourceGroups = new Map();
        const sourceOrder = [];

        articles.forEach(article => {
            const source = article.source || 'Unknown Source';
            
            if (!sourceGroups.has(source)) {
                sourceGroups.set(source, []);
                sourceOrder.push(source);
            }
            
            sourceGroups.get(source).push(article);
        });

        // Flatten groups back into a single array, grouped by source
        const groupedArticles = [];
        sourceOrder.forEach(source => {
            groupedArticles.push(...sourceGroups.get(source));
        });

        console.log(`Grouped ${articles.length} articles from ${sourceOrder.length} sources:`, sourceOrder);
        return groupedArticles;
    }

}

// Initialize the extractor
new FeedlyExtractor();