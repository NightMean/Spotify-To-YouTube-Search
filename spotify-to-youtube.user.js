// ==UserScript==
// @name         Spotify to YouTube Search
// @namespace    https://github.com/NightMean/Spotify-To-Youtube-Search
// @version      1.1.3
// @description  Attaches an always-visible YouTube search button directly to Spotify's + button, main action bar, top bar, and player bar.
// @author       NightMean
// @match        https://open.spotify.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @updateURL    https://raw.githubusercontent.com/NightMean/Spotify-To-Youtube-Search/main/spotify-to-youtube.user.js
// @downloadURL  https://raw.githubusercontent.com/NightMean/Spotify-To-Youtube-Search/main/spotify-to-youtube.user.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // SVG icon for YouTube (YouTube play logo)
    const YOUTUBE_SVG = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" style="display: block; vertical-align: middle;">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
        </svg>
    `;

    // Inject custom CSS styles
    const style = document.createElement('style');
    style.textContent = `
        .s2yt-btn {
            background: transparent;
            border: none;
            color: var(--text-subdued, #b3b3b3);
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 6px;
            margin: 0 4px;
            border-radius: 50%;
            transition: color 0.15s ease, transform 0.15s ease, opacity 0.15s ease, background-color 0.15s ease;
            outline: none;
            vertical-align: middle;
            -webkit-tap-highlight-color: transparent;
        }

        .s2yt-btn:hover {
            color: #FF0000 !important;
            transform: scale(1.15);
            background-color: rgba(255, 255, 255, 0.1);
        }

        .s2yt-btn:active {
            transform: scale(0.95);
        }

        .s2yt-btn:focus-visible {
            outline: 2px solid currentColor;
        }

        /* Main Entity Action Bar Button: same 32px size as Spotify's icons next to it */
        .s2yt-btn-action-bar {
            width: 32px;
            height: 32px;
            padding: 0;
            margin: 0;
            color: var(--text-subdued, #b3b3b3);
            align-self: center;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
        }

        .s2yt-btn-action-bar svg {
            width: 32px;
            height: 32px;
        }

        /* Top Navigation Bar Button */
        .s2yt-btn-top-bar {
            width: 36px;
            height: 36px;
            padding: 0;
            margin: 0 4px;
            color: var(--text-subdued, #b3b3b3);
            align-self: center;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
        }

        .s2yt-btn-top-bar svg {
            width: 20px;
            height: 20px;
        }

        /* Row button: always visible, in the gap left of Spotify's + button */
        .s2yt-btn-row {
            flex: none;
            align-self: center;
            width: 24px;
            height: 24px;
            padding: 0;
            margin: 0;
            opacity: 0.85;
        }

        /* Margins cancel the 24px width, so Spotify's own controls do not move.
           Close to the + button by default: further left it covers long titles in narrow views. */
        [data-testid="tracklist-row"] .s2yt-btn-row {
            margin: 0 8px 0 -32px;
        }

        /* Wide main view: center the button in the free space left of the + button */
        @container (min-width: 1000px) {
            [data-testid="tracklist-row"] .s2yt-btn-row {
                margin: 0 40px 0 -64px;
            }
        }

        .s2yt-btn-row:hover {
            opacity: 1;
        }
    `;
    document.head.appendChild(style);

    /**
     * Language-independent check if the user is currently logged into Spotify.
     */
    function isUserLoggedIn() {
        if (document.querySelector('[data-testid="login-button"]') ||
            document.querySelector('[data-testid="signup-button"]') ||
            document.querySelector('a[href*="/login"]')) {
            return false;
        }
        return true;
    }

    /**
     * Creates a YouTube search URL for artist and track title.
     */
    function createYouTubeSearchUrl(artist, title) {
        const cleanArtist = (artist || '').trim();
        const cleanTitle = (title || '').trim();
        const query = `${cleanArtist} ${cleanTitle}`.trim();
        return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    }

    /**
     * Opens YouTube search in a new tab.
     */
    function openYouTubeSearch(artist, title, event) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const url = createYouTubeSearchUrl(artist, title);
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    /**
     * Helper to create a YouTube button element.
     */
    function createYouTubeButton(getMetadataFn, extraClass) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `s2yt-btn ${extraClass}`;
        btn.innerHTML = YOUTUBE_SVG;
        btn.title = 'Search on YouTube';
        btn.setAttribute('aria-label', 'Search on YouTube');

        btn.addEventListener('click', (e) => {
            const { artist, title } = getMetadataFn();
            openYouTubeSearch(artist, title, e);
        });

        // Spotify's global play/pause shortcut would otherwise consume Space
        btn.addEventListener('keydown', (e) => {
            if (e.key === ' ') e.stopPropagation();
        });

        return btn;
    }

    /**
     * Finds Spotify's save (+ / check) button. Only some layouts give it a test id, but it
     * always exposes its saved state via aria-checked, which does not depend on UI language.
     */
    function findSaveButton(container) {
        return container.querySelector('[data-testid="add-button"]') ||
            container.querySelector('button[aria-checked]');
    }

    /**
     * Joins the unique, non-empty texts of the given elements.
     */
    function joinTexts(elements) {
        const texts = Array.from(elements).map(el => el.textContent.trim()).filter(Boolean);
        return [...new Set(texts)].join(', ');
    }

    /**
     * Extracts metadata (title and creator) for the main entity page (track, album, playlist).
     * Limited to the page header: artist links elsewhere belong to unrelated tracks.
     */
    function getEntityPageMetadata() {
        const main = document.querySelector('main') || document.body;
        const header = main.querySelector('[data-testid="entity-header"]') || main;
        const titleEl = header.querySelector('h1');

        return {
            artist: joinTexts(header.querySelectorAll('[data-testid="creator-link"]')),
            title: titleEl ? titleEl.textContent.trim() : ''
        };
    }

    /**
     * 1. PROCESS NOW PLAYING BAR (Bottom Player Widget)
     */
    function processNowPlayingBar() {
        if (!isUserLoggedIn()) {
            document.querySelectorAll('.s2yt-now-playing').forEach(el => el.remove());
            return;
        }

        // Do not fall back to the whole player bar: it renders before the widget does, and a
        // button added to it at that moment would stay outside the track info area.
        const widget = document.querySelector('[data-testid="now-playing-widget-v2"], [data-testid="now-playing-widget"]');

        if (!widget) return;

        const btn = widget.querySelector('.s2yt-now-playing') ||
            createYouTubeButton(() => getNowPlayingMetadata(widget), 's2yt-now-playing');

        // The save button can render later than the widget, so correct the position on each scan
        const saveButton = findSaveButton(widget);
        if (saveButton) {
            if (saveButton.nextElementSibling !== btn) saveButton.after(btn);
        } else if (!btn.isConnected) {
            widget.appendChild(btn);
        }
    }

    /**
     * Extract metadata from Now Playing bar widget.
     */
    function getNowPlayingMetadata(widget) {
        const titleEl = widget.querySelector('[data-testid="context-item-link"]');
        const title = titleEl ? titleEl.textContent.trim() : '';

        // Podcasts have no artist link, only the byline text
        const artist = joinTexts(widget.querySelectorAll('a[href*="/artist/"]')) ||
            joinTexts(widget.querySelectorAll('[data-testid="now-playing-widget-v2-byline"], [data-testid="context-item-author"]'));

        return { artist, title };
    }

    /**
     * 2. PROCESS TRACKLIST ROWS (Playlists, Albums, Search, Artist Top Tracks)
     */
    function processTracklistRows() {
        document.querySelectorAll('[data-testid="tracklist-row"]').forEach(row => {
            const saveButton = findSaveButton(row);
            if (!saveButton || row.querySelector('.s2yt-btn-row')) return;

            saveButton.before(createYouTubeButton(() => getTracklistRowMetadata(row), 's2yt-btn-row'));
        });

        // The "All" search results mix songs with artists, albums and playlists in generic rows
        document.querySelectorAll('main [role="row"] [data-testid="title"] a[href*="/track/"]').forEach(link => {
            const row = link.closest('[role="row"]');
            const saveButton = findSaveButton(row);
            if (!saveButton || row.querySelector('.s2yt-btn-row')) return;

            saveButton.parentElement.prepend(createYouTubeButton(() => getTracklistRowMetadata(row), 's2yt-btn-row'));
        });
    }

    /**
     * Extract metadata from a tracklist row cleanly at click time.
     */
    function getTracklistRowMetadata(row) {
        const titleEl = row.querySelector('[data-testid="internal-track-link"]') ||
            row.querySelector('[data-testid="title"] a') ||
            row.querySelector('a[href*="/track/"]') ||
            row.querySelector('.standalone-ellipsis-one-line') ||
            row.querySelector('div[dir="auto"]');

        let title = titleEl ? titleEl.textContent.trim() : '';

        // Clean up video/audio prefixes like "Hudobné video • "
        title = title.replace(/^(Hudobné video|Music video|Audio)\s*•\s*/i, '').trim();

        let artist = joinTexts(row.querySelectorAll('a[href*="/artist/"]'));
        if (!artist) {
            const secondaryTextEl = row.querySelector('span[dir="auto"]:not(:first-child)');
            artist = secondaryTextEl ? secondaryTextEl.textContent.trim() : '';
        }

        return { artist, title };
    }

    /**
     * Checks if current page is an Artist profile page.
     */
    function isArtistPage() {
        return window.location.pathname.includes('/artist/');
    }

    /**
     * 3. PROCESS MAIN ENTITY ACTION BAR (Track, Album, Playlist page main buttons row)
     */
    function processActionBar() {
        if (isArtistPage()) {
            document.querySelectorAll('.s2yt-btn-action-bar').forEach(el => el.remove());
            return;
        }

        const actionBarRow = document.querySelector('[data-testid="action-bar-row"]') ||
            document.querySelector('[data-testid="action-bar"]');

        if (!actionBarRow) return;

        if (actionBarRow.querySelector('.s2yt-btn-action-bar')) return;

        const btn = createYouTubeButton(getEntityPageMetadata, 's2yt-btn-action-bar');

        const addBtn = findSaveButton(actionBarRow);
        const moreBtn = actionBarRow.querySelector('[data-testid="more-button"]');
        const playBtn = actionBarRow.querySelector('[data-testid="play-button"]');

        if (addBtn && addBtn.parentNode) {
            addBtn.parentNode.insertBefore(btn, addBtn.nextSibling);
        } else if (moreBtn && moreBtn.parentNode) {
            moreBtn.parentNode.insertBefore(btn, moreBtn);
        } else if (playBtn && playBtn.parentNode) {
            playBtn.parentNode.insertBefore(btn, playBtn.nextSibling);
        } else {
            actionBarRow.appendChild(btn);
        }
    }

    /**
     * 4. PROCESS TOP NAVIGATION BAR (Sticky header when scrolling down)
     */
    function processTopBar() {
        if (isArtistPage()) {
            document.querySelectorAll('.s2yt-btn-top-bar').forEach(el => el.remove());
            return;
        }

        const topBarContent = document.querySelector('[data-testid="topbar-content"]') ||
            document.querySelector('.topbar-content');

        if (!topBarContent) return;

        if (topBarContent.querySelector('.s2yt-btn-top-bar')) return;

        const btn = createYouTubeButton(getEntityPageMetadata, 's2yt-btn-top-bar');

        const addBtn = findSaveButton(topBarContent);
        const playBtn = topBarContent.querySelector('[data-testid="play-button"]');

        if (addBtn && addBtn.parentNode) {
            addBtn.parentNode.insertBefore(btn, addBtn.nextSibling);
        } else if (playBtn && playBtn.parentNode) {
            playBtn.parentNode.insertBefore(btn, playBtn.nextSibling);
        } else {
            topBarContent.appendChild(btn);
        }
    }

    /**
     * Main scan function.
     */
    let scanTimeout = null;
    function scanSpotifyUI() {
        processNowPlayingBar();
        processTracklistRows();
        processActionBar();
        processTopBar();
    }

    // Throttled rather than debounced: continuous page updates must not postpone the scan
    function scheduleScan() {
        if (scanTimeout) return;
        scanTimeout = setTimeout(() => {
            scanTimeout = null;
            scanSpotifyUI();
        }, 200);
    }

    // Initial execution
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scanSpotifyUI);
    } else {
        scanSpotifyUI();
    }

    // Observe dynamic SPA changes
    const observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

})();
