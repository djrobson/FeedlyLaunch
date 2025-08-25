// Feedly Read Later Launcher - Background Script (Service Worker)

class FeedlyLauncherBackground {
    constructor() {
        this.init();
    }

    init() {
        // Listen for tab updates to show/hide badge
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url) {
                this.updateBadge(tab);
            }
        });

        // Listen for tab activation to update badge
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            const tab = await chrome.tabs.get(activeInfo.tabId);
            this.updateBadge(tab);
        });

        // Handle installation
        chrome.runtime.onInstalled.addListener(() => {
            this.onInstalled();
        });
    }

    updateBadge(tab) {
        if (!tab || !tab.url) return;

        const isFeedly = tab.url.includes('feedly.com');
        const isReadLater = isFeedly && (
            tab.url.includes('/i/saved') || 
            (tab.url.includes('/i/board/content/') && tab.url.includes('/tag/global.saved'))
        );

        if (isReadLater) {
            // Show green badge for Read Later page
            chrome.action.setBadgeText({
                text: 'RL',
                tabId: tab.id
            });
            chrome.action.setBadgeBackgroundColor({
                color: '#2bb24c',
                tabId: tab.id
            });
            chrome.action.setTitle({
                title: 'Feedly Read Later Launcher - Click to open articles',
                tabId: tab.id
            });
        } else if (isFeedly) {
            // Show dim badge for other Feedly pages
            chrome.action.setBadgeText({
                text: 'F',
                tabId: tab.id
            });
            chrome.action.setBadgeBackgroundColor({
                color: '#6c757d',
                tabId: tab.id
            });
            chrome.action.setTitle({
                title: 'Feedly Read Later Launcher - Navigate to Read Later page',
                tabId: tab.id
            });
        } else {
            // Clear badge for non-Feedly pages
            chrome.action.setBadgeText({
                text: '',
                tabId: tab.id
            });
            chrome.action.setTitle({
                title: 'Feedly Read Later Launcher',
                tabId: tab.id
            });
        }
    }

    onInstalled() {
        console.log('Feedly Read Later Launcher installed');
        
        // Set default settings
        chrome.storage.sync.set({
            openingRate: 2
        });

        // Show welcome notification (optional)
        this.showWelcomeNotification();
    }

    showWelcomeNotification() {
        // Only show if notifications permission is available
        if (chrome.notifications) {
            chrome.notifications.create({
                type: 'basic',
                iconUrl: chrome.runtime.getURL('icons/extension.png'),
                title: 'Feedly Read Later Launcher',
                message: 'Extension installed! Navigate to your Feedly Read Later page and click the extension icon to get started.'
            }).catch(error => {
                console.log('Notification failed (this is normal):', error);
                // Fallback: create notification without icon
                chrome.notifications.create({
                    type: 'basic',
                    title: 'Feedly Read Later Launcher',
                    message: 'Extension installed! Navigate to your Feedly Read Later page and click the extension icon to get started.'
                }).catch(err => {
                    console.log('Notification completely failed:', err);
                });
            });
        }
    }
}

// Initialize background script
new FeedlyLauncherBackground();