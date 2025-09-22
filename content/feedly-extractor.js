// Feedly Read Later Launcher - Content Script
// Extracts article links from Feedly "Read Later" page

class FeedlyExtractor {
    constructor() {
        this.isReadLaterPage = false;
        this.articles = [];
        this.observer = null;
        this.lastUrl = location.href;
        this.init();
    }

    init() {
        // Check if we're on the Read Later page
        this.isReadLaterPage = this.checkPage();
        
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
        return url.includes('feedly.com/i/saved') || 
               url.includes('feedly.com/i/board/content/user/') && 
               url.includes('/tag/global.saved');
    }

    observePageChanges() {
        // Single observer handles both URL changes and content updates
        this.observer = new MutationObserver(() => {
            // Check for URL changes in SPA
            if (location.href !== this.lastUrl) {
                this.lastUrl = location.href;
                this.isReadLaterPage = this.checkPage();
            }
            
            // Extract articles if on correct page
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
        
        // Simplified selectors that cover all Feedly layouts
        const selectors = [
            '.EntryTitleLink a[href*="http"]',        // Modern Feedly title links
            '[data-entry-id] a[href*="http"]',        // Article containers
            '.entry a[href*="http"]'                  // Legacy fallback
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
                        
                        // Skip source-info links (used for grouping only, not articles)
                        const isSourceInfoLink = link.closest('.EntryMetadataBasic__source-info') || 
                                                link.classList.contains('EntryMetadataBasic__source-info');
                        if (isSourceInfoLink) {
                            return; // Skip this iteration
                        }
                        
                        // Check if this looks like an article link (not an image, icon, etc.)
                        const isArticleLink = this.isLikelyArticleLink(link, href);
                        
                        if (isArticleLink && !foundUrls.has(href)) {
                            foundUrls.add(href);
                            
                            articles.push({
                                url: href,
                                title: this.extractTitle(link),
                                source: this.extractSource(link)
                            });
                        }
                    }
                });
            } catch (e) {
                // Selector failed, try next one
            }
        });

        // Group articles by source, maintaining chronological order within each group
        const groupedArticles = this.groupArticlesBySource(articles);

        this.articles = groupedArticles;
    }


    isLikelyArticleLink(link, href) {
        // Skip non-articles (images, stylesheets, etc.)
        if (href.match(/\.(jpg|jpeg|png|gif|svg|ico|css|js)$/i)) {
            return false;
        }

        // Must be in article container OR have substantial text
        const inContainer = link.closest('.entry, [data-entry-id], .StreamEntry');
        const hasText = link.textContent.trim().length > 10;
        
        return inContainer || hasText;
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
        try {
            const url = new URL(link.href);
            return url.hostname.replace('www.', '');
        } catch (e) {
            return 'Unknown Source';
        }
    }

    groupArticlesBySource(articles) {

        // Group by source while preserving order within groups
        const sourceGroups = new Map();
        const sourceOrder = [];

        articles.forEach(article => {
            const source = article.source || 'Unknown Source';
            
            if (!sourceGroups.has(source)) {
                sourceGroups.set(source, []);
                sourceOrder.push(source);
            }
            //console.log(article)
            sourceGroups.get(source).push(article);
        });

        sourceOrder.sort();
        //console.log(sourceOrder);

        // Flatten groups back into a single array, grouped by source
        const groupedArticles = [];
        sourceOrder.forEach(source => {
            groupedArticles.push(...sourceGroups.get(source));
        });

        return groupedArticles;
    }

}

// Initialize the extractor
new FeedlyExtractor();