const STORAGE_KEY_PLAYLIST = 'ypv_playlist';
const STORAGE_KEY_INDEX = 'ypv_currentIndex';
const STORAGE_KEY_API_KEY = 'ypv_apiKey';
const API_KEY_PLACEHOLDER = 'YOUR_YOUTUBE_API_KEY_HERE';

const HTML_ENTITY_MAP = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&#x27;': "'"
};

let playlist = [];
let currentVideoIndex = -1;
let ytPlayer = null;
let ytPlayerReady = false;
let pendingVideoId = null;
let fallbackTimerId = null;
let fallbackIframeActive = false;
let dragSrcIndex = null;

function isValidVideoId(id) {
    return typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id);
}

function isValidPlaylistId(id) {
    return typeof id === 'string' && /^[a-zA-Z0-9_-]{2,128}$/.test(id);
}

function isValidChannelId(id) {
    return typeof id === 'string' && /^[a-zA-Z0-9_-]{2,64}$/.test(id);
}

function decodeHtmlEntities(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => HTML_ENTITY_MAP[entity] || entity);
}

function sanitizeThumbnailUrl(url, videoId) {
    const fallback = isValidVideoId(videoId)
        ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
        : '';
    if (!url || typeof url !== 'string') return fallback;
    try {
        const parsed = new URL(url);
        const host = parsed.hostname.toLowerCase();
        const isAllowedHost =
            host.endsWith('.ytimg.com') ||
            host === 'img.youtube.com' ||
            host === 'yt3.ggpht.com';
        if (parsed.protocol === 'https:' && isAllowedHost) {
            return parsed.toString();
        }
    } catch (_) {}
    return fallback;
}

function buildYouTubeApiUrl(endpoint, params) {
    const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, String(value));
        }
    });
    return url.toString();
}

function isConfiguredApiKey(value) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return trimmed !== '' && trimmed !== API_KEY_PLACEHOLDER;
}

function getStoredApiKey() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY_API_KEY);
        return isConfiguredApiKey(stored) ? stored.trim() : '';
    } catch (_) {
        return '';
    }
}

function getApiKey() {
    const stored = getStoredApiKey();
    if (stored) return stored;

    const windowKey = typeof window !== 'undefined' ? window.YOUPLAY_CONFIG?.YOUTUBE_API_KEY : '';
    if (isConfiguredApiKey(windowKey)) return windowKey.trim();

    const configKey = typeof config !== 'undefined' ? config?.YOUTUBE_API_KEY : '';
    if (isConfiguredApiKey(configKey)) return configKey.trim();

    return '';
}

function updateApiKeyButtonState() {
    const btn = document.getElementById('api-key-btn');
    if (!btn) return;
    const hasKey = Boolean(getApiKey());
    btn.classList.toggle('has-key', hasKey);
    btn.title = hasKey
        ? 'YouTube API Key configured (click to update or clear)'
        : 'Set YouTube API Key';
}

function promptForApiKey() {
    const currentStored = getStoredApiKey();
    const input = window.prompt(
        'Enter your YouTube Data API v3 key (leave empty to clear):',
        currentStored
    );
    if (input === null) return;
    const trimmed = input.trim();
    try {
        if (!isConfiguredApiKey(trimmed)) {
            localStorage.removeItem(STORAGE_KEY_API_KEY);
        } else {
            localStorage.setItem(STORAGE_KEY_API_KEY, trimmed);
        }
    } catch (e) {
        console.error('Failed to update API key in storage', e);
    }
    updateApiKeyButtonState();
}

function showQuickResultsMessage(message) {
    const panel = document.getElementById('quick-results');
    if (!panel) return;
    panel.replaceChildren();
    const msg = document.createElement('div');
    msg.className = 'qr-message';
    msg.textContent = message;
    panel.appendChild(msg);
    panel.style.display = 'block';
}

async function updateVideo() {
    const urlInput = document.getElementById('youtube-url');
    if (!urlInput) return;
    const input = urlInput.value.trim();
    if (!input) return;

    const playlistId = extractPlaylistId(input);
    const videoId = extractVideoId(input);

    if (playlistId) {
        if (!getApiKey()) {
            showQuickResultsMessage(
                'A YouTube API key is required to import playlists. Click the 🔑 button above to set your key or configure config.js.'
            );
            if (!videoId) return;
        } else if (!playlistId.startsWith('RD')) {
            const items = await fetchPlaylistVideos(playlistId);
            if (items.length > 0) {
                const startIndex = playlist.length;
                playlist.push(...items);
                displayPlaylist();
                savePlaylistToStorage();
                playVideoAtIndex(startIndex);
                return;
            }
        } else if (videoId) {
            let items = await fetchMixVideos(videoId);
            if (!items || items.length === 0) {
                const details = await fetchVideoDetails(videoId);
                if (details && isValidChannelId(details.channelId)) {
                    items = await fetchChannelRelevant(details.channelId, details.title);
                }
            }
            if (items && items.length > 0) {
                const startIndex = playlist.length;
                const seen = new Set();
                items.forEach(({ videoId: vid, title }) => {
                    if (isValidVideoId(vid) && !seen.has(vid)) {
                        seen.add(vid);
                        playlist.push({
                            videoId: vid,
                            title: decodeHtmlEntities(title) || `Video ${playlist.length + 1}`
                        });
                    }
                });
                if (playlist.length > startIndex) {
                    displayPlaylist();
                    savePlaylistToStorage();
                    playVideoAtIndex(startIndex);
                    return;
                }
            }
        }
    }

    if (videoId) {
        const title = await fetchVideoTitle(videoId);
        const index = playlist.push({
            videoId,
            title: decodeHtmlEntities(title) || `Video ${playlist.length + 1}`
        }) - 1;
        displayPlaylist();
        savePlaylistToStorage();
        playVideoAtIndex(index);
        return;
    }

    await showQuickResults(input);
}

async function showQuickResults(query) {
    const panel = document.getElementById('quick-results');
    if (!panel) return;
    panel.style.display = 'none';
    panel.replaceChildren();

    const apiKey = getApiKey();
    if (!apiKey) {
        showQuickResultsMessage(
            'Keyword search requires a YouTube API key. Click the 🔑 button above to set your key or configure config.js.'
        );
        return;
    }

    try {
        const endpoint = buildYouTubeApiUrl('search', {
            part: 'snippet',
            type: 'video',
            order: 'relevance',
            maxResults: 10,
            q: query,
            key: apiKey
        });
        const resp = await fetch(endpoint);
        if (!resp.ok) {
            showQuickResultsMessage('Search request failed. Please check your YouTube API key and quota.');
            return;
        }
        const data = await resp.json();
        const items = Array.isArray(data?.items) ? data.items : [];
        if (items.length === 0) {
            panel.style.display = 'none';
            return;
        }

        items.forEach((it) => {
            const vid = it.id?.videoId;
            if (!isValidVideoId(vid)) return;

            const title = decodeHtmlEntities(it.snippet?.title || '') || 'Untitled Video';
            const thumbUrl = sanitizeThumbnailUrl(
                it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url,
                vid
            );

            const row = document.createElement('div');
            row.className = 'qr-item';

            const img = document.createElement('img');
            img.src = thumbUrl;
            img.alt = title;

            const heading = document.createElement('h4');
            heading.textContent = title;

            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'add-btn';
            add.textContent = 'Add';
            add.onclick = (e) => {
                e.stopPropagation();
                playlist.push({ videoId: vid, title });
                displayPlaylist();
                savePlaylistToStorage();
            };

            row.onclick = () => {
                const index = playlist.push({ videoId: vid, title }) - 1;
                displayPlaylist();
                savePlaylistToStorage();
                playVideoAtIndex(index);
                panel.style.display = 'none';
            };

            row.appendChild(img);
            row.appendChild(heading);
            row.appendChild(add);
            panel.appendChild(row);
        });

        panel.style.display = panel.childElementCount > 0 ? 'block' : 'none';
    } catch (e) {
        console.error('showQuickResults failed', e);
    }
}

function playVideoAtIndex(index) {
    if (index < 0 || index >= playlist.length) return;
    setCurrentPlaying(index);
}

function clearFallbackTimer() {
    if (fallbackTimerId !== null) {
        clearTimeout(fallbackTimerId);
        fallbackTimerId = null;
    }
}

function mountFallbackIframe(videoId) {
    if (!isValidVideoId(videoId)) return;
    const el = document.getElementById('youtube-player');
    if (!el) return;
    const embedSrc = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
    if (el.tagName === 'IFRAME') {
        el.src = embedSrc;
    } else {
        const iframe = document.createElement('iframe');
        iframe.id = 'youtube-player';
        iframe.src = embedSrc;
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowFullscreen = true;
        el.replaceWith(iframe);
    }
    fallbackIframeActive = true;
}

function createYouTubePlayer(videoId) {
    if (!isValidVideoId(videoId) || !(window.YT && window.YT.Player)) return;
    clearFallbackTimer();
    fallbackIframeActive = false;
    ytPlayerReady = false;
    pendingVideoId = videoId;
    try {
        ytPlayer = new YT.Player('youtube-player', {
            videoId,
            playerVars: {
                autoplay: 1,
                rel: 0,
                playsinline: 1
            },
            events: {
                onReady: (event) => {
                    ytPlayerReady = true;
                    if (pendingVideoId && pendingVideoId !== videoId && isValidVideoId(pendingVideoId)) {
                        event.target.loadVideoById(pendingVideoId);
                    }
                    pendingVideoId = null;
                },
                onStateChange: (event) => {
                    if (event.data === YT.PlayerState.ENDED) {
                        playVideoAtIndex(currentVideoIndex + 1);
                    }
                }
            }
        });
    } catch (e) {
        console.error('Failed to init YT Player', e);
        ytPlayer = null;
        ytPlayerReady = false;
        mountFallbackIframe(videoId);
    }
}

window.onYouTubeIframeAPIReady = () => {
    if (pendingVideoId && !ytPlayer) {
        createYouTubePlayer(pendingVideoId);
    }
};

function setCurrentPlaying(index) {
    if (index < 0 || index >= playlist.length) return;
    const item = playlist[index];
    if (!item) return;
    const id = typeof item === 'string' ? item : item.videoId;
    if (!isValidVideoId(id)) return;

    currentVideoIndex = index;
    highlightActivePlaylist(index);
    savePlaylistToStorage();

    if (ytPlayer && ytPlayerReady && typeof ytPlayer.loadVideoById === 'function') {
        pendingVideoId = null;
        ytPlayer.loadVideoById(id);
        return;
    }
    if (ytPlayer) {
        pendingVideoId = id;
        return;
    }
    if (window.YT && window.YT.Player) {
        createYouTubePlayer(id);
        return;
    }

    pendingVideoId = id;
    if (fallbackIframeActive) {
        mountFallbackIframe(id);
        return;
    }
    clearFallbackTimer();
    fallbackTimerId = setTimeout(() => {
        fallbackTimerId = null;
        if (!ytPlayer && !(window.YT && window.YT.Player) && pendingVideoId) {
            mountFallbackIframe(pendingVideoId);
        }
    }, 3000);
}

function displayPlaylist() {
    const playlistContainer = document.getElementById('playlist-container');
    if (!playlistContainer) return;
    playlistContainer.replaceChildren();

    playlist.forEach((entry, index) => {
        const videoId = typeof entry === 'string' ? entry : entry?.videoId;
        if (!isValidVideoId(videoId)) return;

        const rawTitle = typeof entry === 'string' ? '' : entry?.title;
        const title = decodeHtmlEntities(rawTitle || '') || `Clip ${index + 1}`;

        const clipContainer = document.createElement('div');
        clipContainer.classList.add('clip');
        if (index === currentVideoIndex) {
            clipContainer.classList.add('active');
        }
        clipContainer.onclick = () => playVideoAtIndex(index);

        clipContainer.setAttribute('draggable', 'true');
        clipContainer.dataset.index = String(index);
        clipContainer.addEventListener('dragstart', onDragStart);
        clipContainer.addEventListener('dragover', onDragOver);
        clipContainer.addEventListener('drop', onDrop);
        clipContainer.addEventListener('dragend', onDragEnd);

        const thumbnail = document.createElement('img');
        thumbnail.src = sanitizeThumbnailUrl(`https://img.youtube.com/vi/${videoId}/0.jpg`, videoId);
        thumbnail.alt = title;

        const clipName = document.createElement('span');
        clipName.textContent = title;

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'clip-del';
        delBtn.title = 'Remove from playlist';
        delBtn.textContent = '✖';
        delBtn.onclick = (e) => {
            e.stopPropagation();
            const wasActive = index === currentVideoIndex;
            const playerActive = Boolean(ytPlayer || fallbackIframeActive);

            playlist.splice(index, 1);

            if (playlist.length === 0) {
                currentVideoIndex = -1;
            } else if (index < currentVideoIndex) {
                currentVideoIndex -= 1;
            } else if (wasActive) {
                currentVideoIndex = Math.min(index, playlist.length - 1);
            }

            displayPlaylist();
            savePlaylistToStorage();

            if (wasActive && playerActive && currentVideoIndex >= 0) {
                setCurrentPlaying(currentVideoIndex);
            }
        };

        clipContainer.appendChild(thumbnail);
        clipContainer.appendChild(clipName);
        clipContainer.appendChild(delBtn);
        playlistContainer.appendChild(clipContainer);
    });
}

function onDragStart(e) {
    dragSrcIndex = Number(e.currentTarget.dataset.index);
    e.dataTransfer.effectAllowed = 'move';
    e.currentTarget.classList.add('dragging');
}

function onDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

function onDragEnd(e) {
    e.currentTarget.classList.remove('dragging');
    dragSrcIndex = null;
}

function onDrop(e) {
    e.preventDefault();
    const targetIndex = Number(e.currentTarget.dataset.index);
    if (dragSrcIndex === null || Number.isNaN(targetIndex) || targetIndex === dragSrcIndex) {
        return;
    }

    const [moved] = playlist.splice(dragSrcIndex, 1);
    playlist.splice(targetIndex, 0, moved);

    if (currentVideoIndex === dragSrcIndex) {
        currentVideoIndex = targetIndex;
    } else if (dragSrcIndex < currentVideoIndex && currentVideoIndex <= targetIndex) {
        currentVideoIndex -= 1;
    } else if (targetIndex <= currentVideoIndex && currentVideoIndex < dragSrcIndex) {
        currentVideoIndex += 1;
    }

    dragSrcIndex = null;
    displayPlaylist();
    savePlaylistToStorage();
}

function clearPlaylist(e) {
    if (e && e.preventDefault) e.preventDefault();
    playlist = [];
    currentVideoIndex = -1;
    try { localStorage.removeItem(STORAGE_KEY_PLAYLIST); } catch (_) {}
    try { localStorage.removeItem(STORAGE_KEY_INDEX); } catch (_) {}
    displayPlaylist();
}

function extractVideoId(url) {
    if (typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    const regex = /(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube(?:-nocookie)?\.com\/(?:[^/\n\s]+\/\S+\/|(?:v|e(?:mbed)?|shorts|live)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?![a-zA-Z0-9_-])/;
    const match = trimmed.match(regex);
    if (match && isValidVideoId(match[1])) {
        return match[1];
    }
    return null;
}

function extractPlaylistId(url) {
    if (typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    let candidate = null;
    try {
        const u = new URL(trimmed);
        candidate = u.searchParams.get('list');
    } catch (_) {
        const match = trimmed.match(/[?&]list=([^&#]+)/);
        if (match) {
            try {
                candidate = decodeURIComponent(match[1]);
            } catch (_) {
                candidate = match[1];
            }
        }
    }
    return isValidPlaylistId(candidate) ? candidate : null;
}

document.addEventListener('DOMContentLoaded', () => {
    const searchForm = document.getElementById('search-form');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            updateVideo();
        });
    }

    const clearBtn = document.getElementById('clear-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', clearPlaylist);
    }

    const apiKeyBtn = document.getElementById('api-key-btn');
    if (apiKeyBtn) {
        apiKeyBtn.addEventListener('click', promptForApiKey);
    }

    loadPlaylistFromStorage();
    let savedIndex = -1;
    try {
        const rawIndex = localStorage.getItem(STORAGE_KEY_INDEX);
        if (rawIndex !== null) {
            const parsed = Number.parseInt(rawIndex, 10);
            if (Number.isInteger(parsed)) {
                savedIndex = parsed;
            }
        }
    } catch (_) {}

    if (playlist.length === 0) {
        currentVideoIndex = -1;
    } else if (savedIndex >= 0) {
        currentVideoIndex = Math.min(savedIndex, playlist.length - 1);
    } else {
        currentVideoIndex = -1;
    }

    displayPlaylist();
    updateApiKeyButtonState();

    document.addEventListener('click', (e) => {
        const quickResults = document.getElementById('quick-results');
        const form = document.querySelector('.form');

        if (!quickResults || quickResults.style.display === 'none') return;

        const isClickInsideForm = form && form.contains(e.target);
        const isClickInsideQuickResults = quickResults.contains(e.target);

        if (!isClickInsideForm && !isClickInsideQuickResults) {
            quickResults.style.display = 'none';
        }
    });
});

async function fetchVideoTitle(videoId) {
    if (!isValidVideoId(videoId)) return null;

    const apiKey = getApiKey();
    if (apiKey) {
        try {
            const endpoint = buildYouTubeApiUrl('videos', {
                part: 'snippet',
                id: videoId,
                key: apiKey
            });
            const resp = await fetch(endpoint);
            if (resp.ok) {
                const data = await resp.json();
                const title = data?.items?.[0]?.snippet?.title;
                if (typeof title === 'string' && title) {
                    return decodeHtmlEntities(title);
                }
            }
        } catch (e) {
            console.error('Failed to fetch video title via Data API', e);
        }
    }

    try {
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}&format=json`;
        const resp = await fetch(oembedUrl);
        if (resp.ok) {
            const data = await resp.json();
            if (typeof data?.title === 'string' && data.title) {
                return decodeHtmlEntities(data.title);
            }
        }
    } catch (e) {
        console.error('Failed to fetch video title via oEmbed', e);
    }

    return null;
}

async function fetchPlaylistVideos(playlistId) {
    if (!isValidPlaylistId(playlistId)) return [];
    const apiKey = getApiKey();
    if (!apiKey) return [];

    const results = [];
    try {
        let pageToken = '';
        let guard = 0;
        while (guard < 10) {
            const endpoint = buildYouTubeApiUrl('playlistItems', {
                part: 'snippet',
                maxResults: 50,
                playlistId,
                pageToken,
                key: apiKey
            });
            const resp = await fetch(endpoint);
            if (!resp.ok) break;
            const data = await resp.json();
            if (!data || !Array.isArray(data.items)) break;

            data.items.forEach((it) => {
                const vid = it.snippet?.resourceId?.videoId;
                const title = decodeHtmlEntities(it.snippet?.title || '');
                if (isValidVideoId(vid)) {
                    results.push({ videoId: vid, title: title || `Video ${results.length + 1}` });
                }
            });

            if (!data.nextPageToken) break;
            pageToken = data.nextPageToken;
            guard += 1;
        }
    } catch (e) {
        console.error('Failed to fetch playlist videos', e);
    }
    return results;
}

async function fetchMixVideos(seedVideoId) {
    if (!isValidVideoId(seedVideoId)) return [];
    const apiKey = getApiKey();
    if (!apiKey) return [];

    const results = [];
    const seen = new Set();

    try {
        const details = await fetchVideoDetails(seedVideoId);
        const seedTitle = details?.title ? decodeHtmlEntities(details.title) : '';
        seen.add(seedVideoId);
        results.push({
            videoId: seedVideoId,
            title: seedTitle || 'Seed Video'
        });

        const cleanedQuery = seedTitle
            .replace(/[\[\(][^\]\)]*[\]\)]/g, ' ')
            .split(/[-|•–]/)[0]
            .replace(/\s+/g, ' ')
            .trim();
        const q = cleanedQuery || seedTitle.trim();

        if (q) {
            const endpoint = buildYouTubeApiUrl('search', {
                part: 'snippet',
                type: 'video',
                order: 'relevance',
                maxResults: 25,
                q,
                key: apiKey
            });
            const resp = await fetch(endpoint);
            if (resp.ok) {
                const data = await resp.json();
                if (Array.isArray(data?.items)) {
                    data.items.forEach((it) => {
                        const vid = it.id?.videoId;
                        if (isValidVideoId(vid) && !seen.has(vid)) {
                            seen.add(vid);
                            const title = decodeHtmlEntities(it.snippet?.title || '');
                            results.push({ videoId: vid, title: title || `Video ${results.length + 1}` });
                        }
                    });
                }
            }
        }

        if (results.length <= 1 && details && isValidChannelId(details.channelId)) {
            const channelItems = await fetchChannelRelevant(details.channelId, seedTitle);
            channelItems.forEach(({ videoId: vid, title }) => {
                if (isValidVideoId(vid) && !seen.has(vid)) {
                    seen.add(vid);
                    results.push({ videoId: vid, title: decodeHtmlEntities(title) || `Video ${results.length + 1}` });
                }
            });
        }
    } catch (e) {
        console.error('Failed to fetch mix videos', e);
    }

    return results;
}

async function fetchVideoDetails(videoId) {
    if (!isValidVideoId(videoId)) return null;
    const apiKey = getApiKey();
    if (!apiKey) return null;

    try {
        const endpoint = buildYouTubeApiUrl('videos', {
            part: 'snippet',
            id: videoId,
            key: apiKey
        });
        const resp = await fetch(endpoint);
        if (!resp.ok) return null;
        const data = await resp.json();
        const sn = data?.items?.[0]?.snippet;
        if (sn) {
            return {
                title: decodeHtmlEntities(sn.title || ''),
                channelId: isValidChannelId(sn.channelId) ? sn.channelId : null
            };
        }
    } catch (e) {
        console.error('Failed to fetch video details', e);
    }
    return null;
}

async function fetchChannelRelevant(channelId, seedTitle) {
    if (!isValidChannelId(channelId)) return [];
    const apiKey = getApiKey();
    if (!apiKey) return [];

    const results = [];
    try {
        const q = (typeof seedTitle === 'string' ? seedTitle : '')
            .split(/[-|•–]/)[0]
            .trim();
        const endpoint = buildYouTubeApiUrl('search', {
            part: 'snippet',
            channelId,
            q,
            type: 'video',
            order: 'relevance',
            maxResults: 25,
            key: apiKey
        });
        const resp = await fetch(endpoint);
        if (!resp.ok) return results;
        const data = await resp.json();
        if (Array.isArray(data?.items)) {
            data.items.forEach((it) => {
                const vid = it.id?.videoId;
                const title = decodeHtmlEntities(it.snippet?.title || '');
                if (isValidVideoId(vid)) {
                    results.push({ videoId: vid, title: title || `Video ${results.length + 1}` });
                }
            });
        }
    } catch (e) {
        console.error('Failed to fetch channel relevant videos', e);
    }
    return results;
}

function highlightActivePlaylist(activeIndex) {
    const playlistContainer = document.getElementById('playlist-container');
    if (!playlistContainer) return;
    const children = playlistContainer.querySelectorAll('.clip');
    children.forEach((el, idx) => {
        if (idx === activeIndex) {
            el.classList.add('active');
        } else {
            el.classList.remove('active');
        }
    });
}

function savePlaylistToStorage() {
    try {
        localStorage.setItem(STORAGE_KEY_PLAYLIST, JSON.stringify(playlist));
        localStorage.setItem(STORAGE_KEY_INDEX, String(currentVideoIndex));
    } catch (e) {
        console.error('Failed to save playlist', e);
    }
}

function loadPlaylistFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_PLAYLIST);
        if (raw) {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) {
                playlist = arr
                    .map((entry) => {
                        if (typeof entry === 'string' && isValidVideoId(entry)) {
                            return { videoId: entry, title: '' };
                        }
                        if (entry && typeof entry === 'object' && isValidVideoId(entry.videoId)) {
                            return {
                                videoId: entry.videoId,
                                title: typeof entry.title === 'string' ? decodeHtmlEntities(entry.title) : ''
                            };
                        }
                        return null;
                    })
                    .filter(Boolean);
            }
        }
    } catch (e) {
        console.error('Failed to load playlist', e);
    }
}
