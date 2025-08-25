# Feedly Read Later Launcher

A Chrome extension that opens all articles from your Feedly "Read Later" list in new tabs with configurable rate limiting.

## Features

- **Smart Detection**: Automatically detects when you're on a Feedly "Read Later" page
- **Bulk Opening**: Opens all saved articles in new tabs with one click
- **Source Grouping**: Groups articles by source (e.g., TechCrunch, The Verge) for organized tab management
- **Rate Limiting**: Configurable opening speed (0.5-10 tabs per second, default: 2 tabs/sec)
- **Preview Mode**: Preview all articles with source information before opening them
- **Visual Feedback**: Progress bar and cancellation option during bulk opening
- **Smart Filtering**: Intelligently identifies article links vs. auxiliary content

## Installation

### Manual Installation (Developer Mode)

1. **Download/Clone** this repository to your local machine
2. **Create Icons**: Add the required icon files to the `icons/` directory:
   - `toolbar.png` (16x16px) - Browser toolbar
   - `menu.png` (32x32px) - Context menus  
   - `extension.png` (48x48px) - Extension management
   - `store.png` (128x128px) - Chrome Web Store
3. **Open Chrome** and navigate to `chrome://extensions/`
4. **Enable Developer Mode** (toggle in top-right corner)
5. **Click "Load unpacked"** and select this directory
6. **Pin the extension** to your toolbar for easy access

## Usage

### Step 1: Navigate to Feedly Read Later
Go to your Feedly "Read Later" page:
- Direct link: `https://feedly.com/i/saved`
- Or through Feedly navigation: `Read Later` in the sidebar

### Step 2: Use the Extension
Click the extension icon in your browser toolbar. The popup will show:
- **Article count** found on the current page
- **Rate control slider** to adjust opening speed (0.5-10 tabs/second)
- **"Open All Articles"** button to start bulk opening (grouped by source)
- **"Preview Articles"** button to see what will be opened with source information

### Step 3: Configure Rate Limiting
- Use the slider to set your preferred opening rate
- **Default**: 2 tabs per second (recommended)
- **Slower**: 0.5-1 tabs/sec for slower connections
- **Faster**: 3-10 tabs/sec for powerful machines with good internet

### Step 4: Monitor Progress
- Watch the progress bar during bulk opening
- Cancel anytime using the "Cancel" button
- All tabs open in the background (won't interrupt your browsing)
- **Articles are grouped by source** - all articles from the same publication open as adjacent tabs

## Visual Indicators

The extension icon shows different badges:
- **📚 Green badge**: On Read Later page - ready to use
- **🔍 Gray badge**: On other Feedly pages - navigate to Read Later
- **No badge**: Not on Feedly - navigate to Feedly first

## Supported Feedly URLs

The extension works on these Feedly "Read Later" page formats:
- `https://feedly.com/i/saved`
- `https://feedly.com/i/board/content/user/.../tag/global.saved`

## Technical Details

### Architecture
- **Content Script**: Extracts article links from Feedly's dynamic content
- **Popup Interface**: Provides user controls and settings
- **Background Script**: Manages browser badges and installation
- **Local Storage**: Saves user preferences (opening rate)

### Link Detection & Source Grouping
The extension uses multiple strategies to find and organize article links:
- Searches for links within article containers
- **Extracts source information** from `EntryMetadataBasic__source-info` elements
- **Groups articles by source** to organize tabs by publication
- Filters out Feedly internal links and navigation
- Prioritizes main article titles over auxiliary content
- Handles dynamically loaded content
- Falls back to hostname extraction for source detection

### Rate Limiting
- Uses `setTimeout` to control tab opening intervals
- Calculates delay: `1000ms / rate` between tabs
- Opens tabs in background to avoid UI disruption
- Provides cancellation during the process

## Development

### File Structure
```
/
├── manifest.json              # Extension configuration
├── content/
│   └── feedly-extractor.js   # Content script for link extraction
├── popup/
│   ├── popup.html            # Extension popup UI
│   ├── popup.css             # Popup styling
│   └── popup.js              # Popup functionality
├── background/
│   └── background.js         # Background service worker
├── icons/
│   ├── toolbar.png           # 16px toolbar icon
│   ├── menu.png              # 32px menu icon
│   ├── extension.png         # 48px extension page icon
│   └── store.png             # 128px store listing icon
└── README.md
```

### Key Components

**Content Script** (`content/feedly-extractor.js`):
- Monitors page changes in Feedly's SPA
- Extracts article URLs using multiple CSS selectors
- **Identifies source information** for each article
- **Groups articles by publication source** for organized tab opening
- Filters and validates article links
- Communicates with popup via Chrome messaging

**Popup** (`popup/popup.js`):
- Manages user interface and controls
- Handles rate limiting configuration
- Orchestrates bulk tab opening process
- Saves user preferences to Chrome storage

**Background Script** (`background/background.js`):
- Updates extension badge based on current page
- Handles extension installation and setup
- Manages default settings

## Troubleshooting

### Extension Not Working
1. Ensure you're on a Feedly "Read Later" page
2. Check that articles are actually loaded (not empty page)
3. Try refreshing the Feedly page
4. Reload the extension in Chrome extensions page

### No Articles Found
1. Make sure you have articles in your Read Later list
2. Try scrolling down to load more articles (Feedly lazy loads)
3. Wait a moment for dynamic content to load
4. Check browser console for any JavaScript errors

### Rate Limiting Too Fast/Slow
1. Adjust the rate slider in the popup
2. Consider your internet speed and computer performance
3. Default 2 tabs/second works well for most setups
4. Very fast rates (>5 tabs/sec) may overwhelm some systems

## Privacy & Permissions

### Required Permissions
- **`tabs`**: Create new tabs for articles
- **`storage`**: Save user preferences (opening rate)
- **`activeTab`**: Detect current Feedly page
- **`https://feedly.com/*`**: Access Feedly pages only

### Data Handling
- **No external data transmission**: Extension works entirely locally
- **No tracking**: No analytics or user behavior tracking
- **Minimal storage**: Only saves opening rate preference
- **Feedly-only access**: Only works on Feedly.com domains

## License

This project is open source. Feel free to modify and distribute.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly with different Feedly page layouts
5. Submit a pull request

## Support

If you encounter issues:
1. Check the troubleshooting section above
2. Verify you're using a supported Feedly page format
3. Check browser console for error messages
4. Ensure extension has necessary permissions