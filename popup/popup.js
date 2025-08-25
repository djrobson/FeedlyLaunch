// Feedly Read Later Launcher - Popup Script

class FeedlyLauncherPopup {
    constructor() {
        this.articles = [];
        this.isOpening = false;
        this.cancelRequested = false;
        this.currentRate = 2; // tabs per second
        
        // Cache DOM elements
        this.elements = {};
        
        this.init();
    }

    async init() {
        try {
            // Cache DOM elements
            this.cacheElements();
            
            // Load saved settings
            await this.initSettings();
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Check current page and get articles
            this.checkPage();
        } catch (error) {
            this.showError('Failed to initialize extension');
        }
    }

    cacheElements() {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.cacheElements());
            return;
        }

        const elementMap = {
            'rateslider': 'rate-slider',
            'ratedisplay': 'rate-display', 
            'openall': 'open-all',
            'previewbtn': 'preview-btn',
            'closepreview': 'close-preview',
            'cancelbtn': 'cancel-btn',
            'gotoreadlater': 'go-to-read-later',
            'status': 'status',
            'content': 'content',
            'error': 'error',
            'progress': 'progress',
            'preview': 'preview',
            'articlecount': 'article-count',
            'progresstext': 'progress-text',
            'progressfill': 'progress-fill',
            'articlelist': 'article-list'
        };
        
        let missingElements = [];
        
        Object.entries(elementMap).forEach(([key, id]) => {
            const element = document.getElementById(id);
            if (!element) {
                missingElements.push(id);
                console.error(`Element not found: ${id}`);
            }
            this.elements[key] = element;
        });

        if (missingElements.length > 0) {
            this.showError('Extension interface failed to load');
        }
    }

    async initSettings() {
        const { openingRate = 2 } = await chrome.storage.sync.get(['openingRate']);
        this.currentRate = openingRate;
        this.elements.rateslider.value = openingRate;
        this.elements.ratedisplay.textContent = openingRate;
    }

    updateRate(value) {
        this.currentRate = value;
        this.elements.ratedisplay.textContent = value;
        chrome.storage.sync.set({ openingRate: value });
    }

    setupEventListeners() {
        const events = {
            'rateslider': ['input', e => this.updateRate(parseFloat(e.target.value))],
            'openall': ['click', () => this.openAllArticles()],
            'previewbtn': ['click', () => this.showPreview()],
            'closepreview': ['click', () => this.hidePreview()],
            'cancelbtn': ['click', () => this.cancelOpening()],
            'gotoreadlater': ['click', () => this.goToReadLater()]
        };
        
        Object.entries(events).forEach(([element, [event, handler]]) => {
            if (this.elements[element]) {
                this.elements[element].addEventListener(event, handler);
            }
        });
    }

    async checkPage() {
        try {
            // Get current active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab || !tab.url || !tab.url.includes('feedly.com')) {
                this.showError('Please navigate to Feedly.com to use this extension');
                return;
            }

            // Send message to content script to get articles
            const response = await chrome.tabs.sendMessage(tab.id, { action: 'getArticles' });
            
            if (response && response.isReadLaterPage) {
                this.articles = response.articles || [];
                this.showUI('content');
                this.updateUI();
            } else {
                this.showError('Please navigate to your Feedly Read Later page');
            }
        } catch (error) {
            this.showError('Failed to connect to page');
        }
    }

    showUI(activeState) {
        const states = ['status', 'content', 'error', 'progress'];
        states.forEach(state => {
            this.elements[state].style.display = state === activeState ? 'block' : 'none';
        });
    }

    updateUI() {
        const count = this.articles.length;
        this.elements.articlecount.textContent = count;
        
        const hasArticles = count > 0;
        this.elements.openall.disabled = !hasArticles;
        this.elements.previewbtn.disabled = !hasArticles;
        this.elements.openall.textContent = hasArticles 
            ? `🚀 Open ${count} Articles` 
            : '📭 No articles found';
    }

    showPreview() {
        // Clear existing content
        this.elements.articlelist.innerHTML = '';
        
        // Add articles to preview
        this.articles.forEach((article, index) => {
            const item = document.createElement('div');
            item.className = 'article-item';
            
            const title = document.createElement('div');
            title.className = 'article-title';
            title.textContent = article.title || `Article ${index + 1}`;
            
            const source = document.createElement('div');
            source.className = 'article-source';
            source.textContent = article.source || 'Unknown Source';
            
            const url = document.createElement('div');
            url.className = 'article-url';
            url.textContent = article.url;
            
            item.appendChild(title);
            item.appendChild(source);
            item.appendChild(url);
            this.elements.articlelist.appendChild(item);
        });
        
        this.elements.preview.style.display = 'block';
    }

    hidePreview() {
        this.elements.preview.style.display = 'none';
    }

    async openAllArticles() {
        if (this.isOpening || this.articles.length === 0) {
            return;
        }

        this.isOpening = true;
        this.cancelRequested = false;
        
        // Show progress
        this.setProgress(0);
        
        // Calculate delay between tabs (in milliseconds)
        const delay = 1000 / this.currentRate;
        
        for (let i = 0; i < this.articles.length; i++) {
            if (this.cancelRequested) {
                break;
            }

            const article = this.articles[i];
            
            try {
                // Open tab
                await chrome.tabs.create({
                    url: article.url,
                    active: false // Don't switch to the new tab
                });
                
                // Update progress
                this.setProgress(i + 1);
                
                // Wait before opening next tab (except for the last one)
                if (i < this.articles.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
                
            } catch (error) {
                // Continue with next article even if one fails
                // Track failed articles for user feedback
                this.failedArticles = (this.failedArticles || 0) + 1;
            }
        }
        
        // Finish
        this.finishOpening();
    }

    setProgress(current = 0, total = this.articles.length) {
        if (current === 0) this.showUI('progress');
        
        const percentage = (current / total) * 100;
        this.elements.progresstext.textContent = `Opening articles... ${current}/${total}`;
        this.elements.progressfill.style.width = `${percentage}%`;
    }

    finishOpening() {
        this.isOpening = false;
        
        const failedCount = this.failedArticles || 0;
        const successCount = this.articles.length - failedCount;
        
        if (this.cancelRequested) {
            this.elements.progresstext.textContent = 'Opening cancelled';
        } else if (failedCount > 0) {
            this.elements.progresstext.textContent = `${successCount} articles opened, ${failedCount} failed`;
        } else {
            this.elements.progresstext.textContent = 'All articles opened! 🎉';
        }
        
        // Reset failed counter
        this.failedArticles = 0;
        
        // Return to main view after a short delay
        setTimeout(() => {
            this.showUI('content');
        }, 2000);
    }

    cancelOpening() {
        this.cancelRequested = true;
    }

    async goToReadLater() {
        try {
            // Open Feedly Read Later page in a new tab
            await chrome.tabs.create({
                url: 'https://feedly.com/i/saved',
                active: true // Switch to the new tab
            });
            
            // Close the popup
            window.close();
            
        } catch (error) {
            this.showError('Failed to navigate to Read Later page');
        }
    }

    showError(message = 'An error occurred') {
        this.showUI('error');
        // Update error message if error element exists and has text content
        if (this.elements && this.elements.error) {
            const errorElement = this.elements.error;
            if (errorElement.textContent !== undefined) {
                errorElement.textContent = message;
            }
        }
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new FeedlyLauncherPopup();
});