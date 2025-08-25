// Feedly Read Later Launcher - Popup Script

class FeedlyLauncherPopup {
    constructor() {
        this.articles = [];
        this.isOpening = false;
        this.cancelRequested = false;
        this.currentRate = 2; // tabs per second
        
        this.init();
    }

    async init() {
        // Load saved settings
        await this.loadSettings();
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Check current page and get articles
        this.checkPage();
    }

    async loadSettings() {
        const result = await chrome.storage.sync.get(['openingRate']);
        this.currentRate = result.openingRate || 2;
        
        const rateSlider = document.getElementById('rate-slider');
        const rateDisplay = document.getElementById('rate-display');
        
        rateSlider.value = this.currentRate;
        rateDisplay.textContent = this.currentRate;
    }

    async saveSettings() {
        await chrome.storage.sync.set({
            openingRate: this.currentRate
        });
    }

    setupEventListeners() {
        // Rate slider
        const rateSlider = document.getElementById('rate-slider');
        const rateDisplay = document.getElementById('rate-display');
        
        rateSlider.addEventListener('input', (e) => {
            this.currentRate = parseFloat(e.target.value);
            rateDisplay.textContent = this.currentRate;
            this.saveSettings();
        });

        // Action buttons
        document.getElementById('open-all').addEventListener('click', () => {
            this.openAllArticles();
        });

        document.getElementById('clear-all').addEventListener('click', () => {
            this.clearAllArticles();
        });

        document.getElementById('preview-btn').addEventListener('click', () => {
            this.showPreview();
        });

        document.getElementById('close-preview').addEventListener('click', () => {
            this.hidePreview();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.cancelOpening();
        });

        document.getElementById('go-to-read-later').addEventListener('click', () => {
            this.goToReadLater();
        });
    }

    async checkPage() {
        try {
            // Get current active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab || !tab.url || !tab.url.includes('feedly.com')) {
                this.showError();
                return;
            }

            // Send message to content script to get articles
            const response = await chrome.tabs.sendMessage(tab.id, { action: 'getArticles' });
            
            if (response && response.isReadLaterPage) {
                this.articles = response.articles || [];
                this.showContent();
                this.updateArticleCount();
            } else {
                this.showError();
            }
        } catch (error) {
            console.error('Error checking page:', error);
            this.showError();
        }
    }

    showContent() {
        document.getElementById('status').style.display = 'none';
        document.getElementById('content').style.display = 'block';
        document.getElementById('error').style.display = 'none';
    }

    showError() {
        document.getElementById('status').style.display = 'none';
        document.getElementById('content').style.display = 'none';
        document.getElementById('error').style.display = 'block';
    }

    updateArticleCount() {
        const countElement = document.getElementById('article-count');
        countElement.textContent = this.articles.length;
        
        // Update button state
        const openAllBtn = document.getElementById('open-all');
        const clearAllBtn = document.getElementById('clear-all');
        const previewBtn = document.getElementById('preview-btn');
        
        if (this.articles.length === 0) {
            openAllBtn.disabled = true;
            clearAllBtn.disabled = true;
            previewBtn.disabled = true;
            openAllBtn.textContent = '📭 No articles found';
            clearAllBtn.textContent = '🗑️ Clear Read Later';
        } else {
            openAllBtn.disabled = false;
            clearAllBtn.disabled = false;
            previewBtn.disabled = false;
            openAllBtn.textContent = `🚀 Open ${this.articles.length} Articles`;
            clearAllBtn.textContent = `🗑️ Clear ${this.articles.length} Articles`;
        }
    }

    showPreview() {
        const preview = document.getElementById('preview');
        const articleList = document.getElementById('article-list');
        
        // Clear existing content
        articleList.innerHTML = '';
        
        // Add articles to preview
        this.articles.forEach((article, index) => {
            const item = document.createElement('div');
            item.className = 'article-item';
            
            const title = document.createElement('div');
            title.className = 'article-title';
            title.textContent = article.title || `Article ${index + 1}`;
            
            const url = document.createElement('div');
            url.className = 'article-url';
            url.textContent = article.url;
            
            item.appendChild(title);
            item.appendChild(url);
            articleList.appendChild(item);
        });
        
        preview.style.display = 'block';
    }

    hidePreview() {
        document.getElementById('preview').style.display = 'none';
    }

    async openAllArticles() {
        if (this.isOpening || this.articles.length === 0) {
            return;
        }

        this.isOpening = true;
        this.cancelRequested = false;
        
        // Show progress
        this.showProgress();
        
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
                this.updateProgress(i + 1, this.articles.length);
                
                // Wait before opening next tab (except for the last one)
                if (i < this.articles.length - 1) {
                    await this.sleep(delay);
                }
                
            } catch (error) {
                console.error('Error opening tab:', error);
                // Continue with next article even if one fails
            }
        }
        
        // Finish
        this.finishOpening();
    }

    async clearAllArticles() {
        if (this.isOpening || this.articles.length === 0) {
            return;
        }

        this.isOpening = true;
        this.cancelRequested = false;
        
        // Show progress
        this.showClearProgress();
        
        try {
            // Get current active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // Send message to content script to clear articles
            const response = await chrome.tabs.sendMessage(tab.id, { 
                action: 'clearReadLater',
                rate: this.currentRate 
            });
            
            if (response && response.success) {
                this.updateClearProgress(response.cleared, response.total);
                
                // Wait a moment then refresh article count
                setTimeout(() => {
                    this.checkPage(); // Refresh the article list
                }, 1000);
            } else {
                throw new Error(response?.error || 'Failed to clear articles');
            }
            
        } catch (error) {
            console.error('Error clearing articles:', error);
            alert('Error clearing articles: ' + error.message);
        }
        
        // Finish
        this.finishClearing();
    }

    showClearProgress() {
        document.getElementById('content').style.display = 'none';
        document.getElementById('progress').style.display = 'block';
        
        const progressText = document.getElementById('progress-text');
        progressText.textContent = 'Removing articles from Read Later...';
        
        this.updateClearProgress(0, this.articles.length);
    }

    updateClearProgress(current, total) {
        const progressText = document.getElementById('progress-text');
        const progressFill = document.getElementById('progress-fill');
        
        const percentage = total > 0 ? (current / total) * 100 : 0;
        
        progressText.textContent = `Removing articles... ${current}/${total}`;
        progressFill.style.width = `${percentage}%`;
    }

    finishClearing() {
        this.isOpening = false;
        
        const progressText = document.getElementById('progress-text');
        progressText.textContent = this.cancelRequested ? 
            'Clearing cancelled' : 
            'Articles removed from Read Later! 🗑️';
        
        // Return to main view after a short delay
        setTimeout(() => {
            document.getElementById('progress').style.display = 'none';
            document.getElementById('content').style.display = 'block';
        }, 2000);
    }

    showProgress() {
        document.getElementById('content').style.display = 'none';
        document.getElementById('progress').style.display = 'block';
        
        this.updateProgress(0, this.articles.length);
    }

    updateProgress(current, total) {
        const progressText = document.getElementById('progress-text');
        const progressFill = document.getElementById('progress-fill');
        
        const percentage = (current / total) * 100;
        
        progressText.textContent = `Opening articles... ${current}/${total}`;
        progressFill.style.width = `${percentage}%`;
    }

    finishOpening() {
        this.isOpening = false;
        
        const progressText = document.getElementById('progress-text');
        progressText.textContent = this.cancelRequested ? 
            'Opening cancelled' : 
            'All articles opened! 🎉';
        
        // Return to main view after a short delay
        setTimeout(() => {
            document.getElementById('progress').style.display = 'none';
            document.getElementById('content').style.display = 'block';
        }, 2000);
    }

    cancelOpening() {
        this.cancelRequested = true;
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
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
            console.error('Error navigating to Read Later page:', error);
            alert('Error opening Read Later page: ' + error.message);
        }
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new FeedlyLauncherPopup();
});