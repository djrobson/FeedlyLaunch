# Feedly Read Later Launcher

Chrome extension that opens all articles from your Feedly "Read Later" list in new tabs with configurable rate limiting and source grouping.

## Features

- **Bulk Opening**: Opens all saved articles with one click
- **Source Grouping**: Groups articles by publication for organized tab management
- **Rate Limiting**: Configurable speed (0.5-10 tabs/sec, default: 2)
- **Preview Mode**: See articles and sources before opening
- **Smart Detection**: Auto-detects Read Later pages
- **Progress Control**: Real-time progress with cancel option

## Installation

1. Clone/download this repository
2. Add icon files to `icons/` directory: `16.png`, `32.png`, `48.png`, `128.png`
3. Open `chrome://extensions/` and enable Developer Mode
4. Click "Load unpacked" and select this directory
5. Pin extension to toolbar

## Usage

1. **Navigate** to your Feedly Read Later page (`https://feedly.com/i/saved`)
2. **Click** the extension icon (shows "RL" badge when ready)
3. **Configure** opening rate with the slider
4. **Preview** articles or click "Open All Articles"
5. **Monitor** progress and cancel if needed

Articles open grouped by source - all articles from the same publication appear as adjacent tabs.

## File Structure

```
├── manifest.json              # Extension configuration
├── content/feedly-extractor.js # Article extraction & grouping
├── popup/                     # User interface
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── background/background.js   # Badge management
└── icons/                     # Extension icons
```

## Troubleshooting

- **Extension not working**: Ensure you're on a Feedly Read Later page
- **No articles found**: Check you have saved articles and page is fully loaded
- **Too fast/slow**: Adjust rate slider (2 tabs/sec recommended)

## Privacy

- Works entirely locally - no external data transmission
- Only accesses Feedly.com domains
- Stores only opening rate preference
- No tracking or analytics

## License

Open source - modify and distribute freely.