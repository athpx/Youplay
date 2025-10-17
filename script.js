let playlist = [];
let currentVideoIndex = 0;
let ytPlayer = null;
const STORAGE_KEY_PLAYLIST = 'ypv_playlist';
const STORAGE_KEY_INDEX = 'ypv_currentIndex';

async function updateVideo() {
    const input = document.getElementById("youtube-url").value.trim();
    const playlistId = extractPlaylistId(input);
    const videoId = extractVideoId(input);
    if (playlistId) {
        // load playlist and play first item
        if (!playlistId.startsWith('RD')) {
            const items = await fetchPlaylistVideos(playlistId);
            if (items.length > 0) {
                playlist.push(...items);
                displayPlaylist();
                playVideoAtIndex(playlist.length - items.length); // first of newly added
                return;
            }
        } else if (videoId) {
            // RD mix approximation
            let items = await fetchMixVideos(videoId);
            if (!items || items.length === 0) {
                const details = await fetchVideoDetails(videoId);
                if (details && details.channelId) {
                    items = await fetchChannelRelevant(details.channelId, details.title);
                }
            }
            if (items && items.length > 0) {
                const startIndex = playlist.length;
                const seen = new Set();
                items.forEach(({ videoId: vid, title }) => { if (vid && !seen.has(vid)) { seen.add(vid); playlist.push({ videoId: vid, title }); } });
                displayPlaylist();
                playVideoAtIndex(startIndex);
                return;
            }
        }
    }

    if (videoId) {
        // direct video link
        const title = await fetchVideoTitle(videoId);
        const index = playlist.push({ videoId, title: title || `Video ${playlist.length + 1}` }) - 1;
        displayPlaylist();
        savePlaylistToStorage();
        playVideoAtIndex(index);
        return;
    }

    // treat as keywords → show chooser
    await showQuickResults(input);
}

// simple search helper for first result
async function searchFirstVideo(query) {
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        const resp = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=relevance&maxResults=1&q=${encodeURIComponent(query)}&key=${apiKey}`);
        const data = await resp.json();
        const item = data && data.items && data.items[0];
        if (!item) return null;
        return { videoId: item.id.videoId, title: item.snippet.title };
    } catch (e) {
        console.error('searchFirstVideo failed', e);
        return null;
    }
}

async function showQuickResults(query) {
    const panel = document.getElementById('quick-results');
    if (!panel) return;
    panel.style.display = 'none';
    panel.innerHTML = '';
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        const resp = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=relevance&maxResults=10&q=${encodeURIComponent(query)}&key=${apiKey}`);
        const data = await resp.json();
        const items = (data && data.items) ? data.items : [];
        if (items.length === 0) { panel.style.display = 'none'; return; }
        items.forEach((it) => {
            const vid = it.id && it.id.videoId;
            if (!vid) return;
            const title = it.snippet && it.snippet.title;
            const thumb = (it.snippet.thumbnails.medium || it.snippet.thumbnails.default).url;
            const row = document.createElement('div');
            row.className = 'qr-item';
            row.innerHTML = `<img src="${thumb}" alt="${title}"><h4>${title}</h4>`;
            const add = document.createElement('button');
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
            row.appendChild(add);
            panel.appendChild(row);
        });
        panel.style.display = 'block';
    } catch (e) {
        console.error('showQuickResults failed', e);
    }
}


async function addToPlaylist() {
    const url = document.getElementById("youtube-url").value.trim();
    const playlistId = extractPlaylistId(url);
    const videoId = extractVideoId(url);

    if (playlistId && !playlistId.startsWith('RD')) {
        const items = await fetchPlaylistVideos(playlistId);
        if (items.length > 0) {
            items.forEach(({ videoId: vid, title }) => playlist.push({ videoId: vid, title }));
            displayPlaylist();
            savePlaylistToStorage();
        } else if (videoId) {
            const title = await fetchVideoTitle(videoId);
            playlist.push({ videoId, title: title || `Video ${playlist.length + 1}` });
            displayPlaylist();
            savePlaylistToStorage();
        } else {
            alert("Unable to load the playlist.");
        }
    } else if (playlistId && playlistId.startsWith('RD') && videoId) {
        // RD Mix fallback: approximate list via related videos
        let items = await fetchMixVideos(videoId);
        if (!items || items.length === 0) {
            const details = await fetchVideoDetails(videoId);
            if (details && details.channelId) {
                const approx = await fetchChannelRelevant(details.channelId, details.title);
                items = approx;
            }
        }
        if (items && items.length > 0) {
            const seen = new Set();
            items.forEach(({ videoId: vid, title }) => {
                if (!vid || seen.has(vid)) return;
                seen.add(vid);
                playlist.push({ videoId: vid, title });
            });
            displayPlaylist();
            savePlaylistToStorage();
        } else {
            const title = await fetchVideoTitle(videoId);
            playlist.push({ videoId, title: title || `Video ${playlist.length + 1}` });
            displayPlaylist();
            savePlaylistToStorage();
        }
    } else if (videoId) {
        const title = await fetchVideoTitle(videoId);
        playlist.push({ videoId, title: title || `Video ${playlist.length + 1}` });
        displayPlaylist();
        savePlaylistToStorage();
    } else {
        // treat as keywords
        const first = await searchFirstVideo(url);
        if (first) {
            playlist.push(first);
            displayPlaylist();
            savePlaylistToStorage();
    } else {
            alert("No results found.");
        }
    }
}

function playNextVideo() {
    const iframe = document.getElementById("youtube-player");
    if (currentVideoIndex < playlist.length) {
        setCurrentPlaying(currentVideoIndex);
        currentVideoIndex++;
    } else {
        alert("End of playlist.");
    }
}

function playVideoAtIndex(index) {
    if (index < 0 || index >= playlist.length) return;
    setCurrentPlaying(index);
    currentVideoIndex = index + 1; // next call will play following video
}

function setCurrentPlaying(index) {
    const iframe = document.getElementById("youtube-player");
    const item = playlist[index];
    if (!item) return;
    const id = typeof item === "string" ? item : item.videoId;
    // If YT API is ready, use the player API; otherwise set src directly
    if (ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
        ytPlayer.loadVideoById(id);
    } else {
        iframe.src = `https://www.youtube.com/embed/${id}?autoplay=1`;
    }
    iframe.style.display = "block";
    highlightActivePlaylist(index);
}

function displayPlaylist() {
    const playlistContainer = document.getElementById("playlist-container");
    playlistContainer.innerHTML = ""; // เคลียร์รายการเพลย์ลิสต์ก่อนที่จะแสดง
    playlist.forEach((entry, index) => {
        const videoId = typeof entry === "string" ? entry : entry.videoId;
        const title = typeof entry === "string" ? `Clip ${index + 1}` : (entry.title || `Clip ${index + 1}`);

        const clipContainer = document.createElement("div");
        clipContainer.classList.add("clip");
        clipContainer.onclick = () => playVideoAtIndex(index);
        // drag props
        clipContainer.setAttribute('draggable', 'true');
        clipContainer.dataset.index = index;
        clipContainer.addEventListener('dragstart', onDragStart);
        clipContainer.addEventListener('dragover', onDragOver);
        clipContainer.addEventListener('drop', onDrop);

        const thumbnail = document.createElement("img");
        thumbnail.src = `https://img.youtube.com/vi/${videoId}/0.jpg`;
        thumbnail.alt = title;

        const clipName = document.createElement("span");
        clipName.textContent = title;

        const delBtn = document.createElement("button");
        delBtn.className = 'clip-del';
        delBtn.title = 'Remove from playlist';
        delBtn.textContent = '✖';
        delBtn.onclick = (e) => {
            e.stopPropagation();
            playlist.splice(index, 1);
            displayPlaylist();
            savePlaylistToStorage();
        };

        clipContainer.appendChild(thumbnail);
        clipContainer.appendChild(clipName);
        clipContainer.appendChild(delBtn);
        playlistContainer.appendChild(clipContainer);
    });
}

let dragSrcIndex = null;
function onDragStart(e) {
    dragSrcIndex = Number(e.currentTarget.dataset.index);
    e.dataTransfer.effectAllowed = 'move';
    e.currentTarget.classList.add('dragging');
}
function onDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}
function onDrop(e) {
    e.preventDefault();
    const targetIndex = Number(e.currentTarget.dataset.index);
    if (dragSrcIndex === null || targetIndex === dragSrcIndex) return;
    const [moved] = playlist.splice(dragSrcIndex, 1);
    playlist.splice(targetIndex, 0, moved);
    dragSrcIndex = null;
    displayPlaylist();
    savePlaylistToStorage();
}

function clearPlaylist(e) {
    if (e && e.preventDefault) e.preventDefault();
    playlist = [];
    currentVideoIndex = 0;
    try { localStorage.removeItem(STORAGE_KEY_PLAYLIST); } catch (_) {}
    try { localStorage.removeItem(STORAGE_KEY_INDEX); } catch (_) {}
    displayPlaylist(); // อัปเดตการแสดงผลหลังจากเคลียร์เพลย์ลิสต์
}

function extractVideoId(url) {
    const regex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = url.match(regex);
    return match ? match[1] : null;
}

function extractPlaylistId(url) {
    try {
        const u = new URL(url);
        return u.searchParams.get('list');
    } catch (_) {
        const match = url.match(/[?&]list=([^&#]+)/);
        return match ? decodeURIComponent(match[1]) : null;
    }
}

// (old search UI removed)

// UX: Enter to Search and Enter to Play
document.addEventListener("DOMContentLoaded", () => {
    const urlInput = document.getElementById("youtube-url");
    if (urlInput) {
        urlInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                updateVideo();
            }
        });
    }
    // try to bind YT API if available
    if (window.YT && window.YT.Player) {
        initYouTubePlayer();
    } else {
        window.onYouTubeIframeAPIReady = () => initYouTubePlayer();
    }
    // restore playlist from storage
    loadPlaylistFromStorage();
    displayPlaylist();
    const savedIndex = Number(localStorage.getItem(STORAGE_KEY_INDEX) || '0');
    if (playlist.length > 0 && savedIndex < playlist.length) {
        currentVideoIndex = savedIndex;
        highlightActivePlaylist(savedIndex);
    }

    // Close quick-results when clicking outside
    document.addEventListener('click', (e) => {
        const quickResults = document.getElementById('quick-results');
        const form = document.querySelector('.form');
        const inputLabel = document.querySelector('.inputlabel');
        
        if (!quickResults || quickResults.style.display === 'none') return;
        
        // Check if click is outside the form/inputlabel and quick-results
        const isClickInsideForm = form && form.contains(e.target);
        const isClickInsideQuickResults = quickResults.contains(e.target);
        
        if (!isClickInsideForm && !isClickInsideQuickResults) {
            quickResults.style.display = 'none';
        }
    });
});

// helper: fetch title by videoId
async function fetchVideoTitle(videoId) {
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        const resp = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${videoId}&key=${apiKey}`);
        const data = await resp.json();
        const items = data && data.items;
        if (items && items.length > 0) {
            return items[0].snippet.title;
        }
        return null;
    } catch (e) {
        console.error("Failed to fetch video title", e);
        return null;
    }
}

// fetch all items from a regular playlist (not RD mix)
async function fetchPlaylistVideos(playlistId) {
    const results = [];
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        let pageToken = '';
        let guard = 0;
        while (guard < 10) { // safety guard for pagination
            const endpoint = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${playlistId}${pageToken ? `&pageToken=${pageToken}` : ''}&key=${apiKey}`;
            const resp = await fetch(endpoint);
            const data = await resp.json();
            if (!data || !data.items) break;
            data.items.forEach((it) => {
                const vid = it.snippet && it.snippet.resourceId && it.snippet.resourceId.videoId;
                const title = it.snippet && it.snippet.title;
                if (vid) results.push({ videoId: vid, title });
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

// RD mix approximation using related videos search
async function fetchMixVideos(seedVideoId) {
    const results = [];
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        let pageToken = '';
        let guard = 0;
        while (guard < 2) { // fetch up to ~100 related videos
            const endpoint = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&relatedToVideoId=${seedVideoId}&maxResults=50${pageToken ? `&pageToken=${pageToken}` : ''}&key=${apiKey}`;
            const resp = await fetch(endpoint);
            const data = await resp.json();
            if (!data || !data.items) break;
            data.items.forEach((it) => {
                const vid = it.id && it.id.videoId;
                const title = it.snippet && it.snippet.title;
                if (vid) results.push({ videoId: vid, title });
            });
            if (!data.nextPageToken) break;
            pageToken = data.nextPageToken;
            guard += 1;
        }
    } catch (e) {
        console.error('Failed to fetch mix videos', e);
    }
    return results;
}

// Get seed video details (title + channel)
async function fetchVideoDetails(videoId) {
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        const resp = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${videoId}&key=${apiKey}`);
        const data = await resp.json();
        if (data && data.items && data.items[0]) {
            const sn = data.items[0].snippet;
            return { title: sn.title, channelId: sn.channelId };
        }
    } catch (e) {
        console.error('Failed to fetch video details', e);
    }
    return null;
}

// Approximate a mix by fetching relevant videos from the same channel using title keywords
async function fetchChannelRelevant(channelId, seedTitle) {
    const results = [];
    try {
        const apiKey = config.YOUTUBE_API_KEY;
        const q = encodeURIComponent(seedTitle.split(/[-|•–]/)[0].trim());
        const resp = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&q=${q}&type=video&order=relevance&maxResults=25&key=${apiKey}`);
        const data = await resp.json();
        if (data && data.items) {
            data.items.forEach((it) => {
                const vid = it.id && it.id.videoId;
                const title = it.snippet && it.snippet.title;
                if (vid) results.push({ videoId: vid, title });
            });
        }
    } catch (e) {
        console.error('Failed to fetch channel relevant videos', e);
    }
    return results;
}

function highlightActivePlaylist(activeIndex) {
    const playlistContainer = document.getElementById("playlist-container");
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

// Initialize YouTube IFrame Player to detect end and auto-advance
function initYouTubePlayer() {
    try {
        ytPlayer = new YT.Player('youtube-player', {
            events: {
                'onStateChange': (event) => {
                    if (event.data === YT.PlayerState.ENDED) {
                        if (currentVideoIndex < playlist.length) {
                            setCurrentPlaying(currentVideoIndex);
                            currentVideoIndex++;
                            localStorage.setItem(STORAGE_KEY_INDEX, String(currentVideoIndex));
                        }
                    }
                }
            }
        });
    } catch (e) {
        console.error('Failed to init YT Player', e);
    }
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
                playlist = arr.filter(x => x && x.videoId);
            }
        }
    } catch (e) {
        console.error('Failed to load playlist', e);
    }
}
