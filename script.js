const HISTORY_KEY = 'tiksave_id_history_v1';
const SITE_SHARE_URL = 'https://angga-turu.github.io/Tiktok-Downloader/';
const SITE_SHARE_TITLE = 'TikSave ID — Download Video TikTok Tanpa Watermark';
const SITE_SHARE_TEXT =
    'Download video TikTok tanpa watermark dan ambil audionya secara gratis. Dibuat oleh Mohammad Angga Kurniawan Fahrazy (S1 Manajemen FEB Universitas Bahaudin Mudhary Madura).';

// Daftar endpoint API berurutan (utama -> cadangan)
const API_PROVIDERS = [
    {
        name: 'TikWM',
        buildUrl: (url) => `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`,
        parse: (json) => {
            if (json?.code !== 0 || !json?.data) return null;
            const d = json.data;
            const sd = d.play || '';
            const hd = d.hdplay || sd;
            const audio = d.music || d.music_info?.play || '';
            if (!hd && !sd) return null;

            return {
                id: d.id || '',
                hdUrl: hd,
                sdUrl: sd,
                audioUrl: audio,
                cover: d.cover || d.origin_cover || '',
                authorHandle: `@${d.author?.unique_id || 'kreator'}`,
                authorNickname: d.author?.nickname || 'Kreator TikTok',
                avatar: d.author?.avatar || '',
                title: d.title || 'Tanpa deskripsi video.',
                views: d.play_count,
                likes: d.digg_count,
                comments: d.comment_count
            };
        }
    },
    {
        name: 'TikWM-Alt',
        buildUrl: (url) => `https://tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`,
        parse: (json) => {
            if (json?.code !== 0 || !json?.data) return null;
            const d = json.data;
            const sd = d.play || '';
            const hd = d.hdplay || sd;
            const audio = d.music || d.music_info?.play || '';
            if (!hd && !sd) return null;

            return {
                id: d.id || '',
                hdUrl: hd,
                sdUrl: sd,
                audioUrl: audio,
                cover: d.cover || d.origin_cover || '',
                authorHandle: `@${d.author?.unique_id || 'kreator'}`,
                authorNickname: d.author?.nickname || 'Kreator TikTok',
                avatar: d.author?.avatar || '',
                title: d.title || 'Tanpa deskripsi video.',
                views: d.play_count,
                likes: d.digg_count,
                comments: d.comment_count
            };
        }
    }
];

const urlInput = document.getElementById('tiktokUrl');
const pasteBtn = document.getElementById('pasteBtn');
const clearBtn = document.getElementById('clearBtn');
const downloadBtn = document.getElementById('downloadBtn');
const btnText = document.getElementById('btnText');
const btnSpinner = document.getElementById('btnSpinner');
const errorDiv = document.getElementById('error');
const resultDiv = document.getElementById('result');

const downloadHdBtn = document.getElementById('downloadHdBtn');
const downloadSdBtn = document.getElementById('downloadSdBtn');
const downloadAudioBtn = document.getElementById('downloadAudioBtn');

const sizeHdEl = document.getElementById('sizeHd');
const sizeSdEl = document.getElementById('sizeSd');
const sizeAudioEl = document.getElementById('sizeAudio');

const copyHdBtn = document.getElementById('copyHdBtn');
const copySdBtn = document.getElementById('copySdBtn');
const copyAudioBtn = document.getElementById('copyAudioBtn');

let currentLinks = {
    hd: '',
    sd: '',
    audio: '',
    baseName: 'tiktok-video'
};

urlInput.addEventListener('input', () => {
    clearBtn.classList.toggle('hidden', urlInput.value.trim().length === 0);
});

urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        fetchVideo();
    }
});

pasteBtn.addEventListener('click', async () => {
    try {
        const text = await navigator.clipboard.readText();
        if (!text) {
            showToast('Clipboard kosong.');
            return;
        }
        urlInput.value = text.trim();
        clearBtn.classList.remove('hidden');
        showToast('Tautan berhasil ditempel!');
    } catch {
        showToast('Izin clipboard diblokir browser. Tempel manual dengan Ctrl+V / tahan layar.');
    }
});

clearBtn.addEventListener('click', () => {
    urlInput.value = '';
    clearBtn.classList.add('hidden');
    errorDiv.classList.add('hidden');
    urlInput.focus();
});

downloadHdBtn.addEventListener('click', () => {
    triggerDirectDownload(currentLinks.hd, `${currentLinks.baseName}-HD.mp4`, downloadHdBtn);
});

downloadSdBtn.addEventListener('click', () => {
    triggerDirectDownload(currentLinks.sd, `${currentLinks.baseName}-SD.mp4`, downloadSdBtn);
});

downloadAudioBtn.addEventListener('click', () => {
    triggerDirectDownload(currentLinks.audio, `${currentLinks.baseName}-Audio.mp3`, downloadAudioBtn);
});

copyHdBtn.addEventListener('click', () => copyDownloadLink(currentLinks.hd, 'Tautan Video HD'));
copySdBtn.addEventListener('click', () => copyDownloadLink(currentLinks.sd, 'Tautan Video Standar'));
copyAudioBtn.addEventListener('click', () => copyDownloadLink(currentLinks.audio, 'Tautan Audio MP3'));

function formatFileSize(bytes) {
    if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
        return 'Ukuran tidak diketahui';
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function fetchFileSizeBytes(fileUrl) {
    if (!fileUrl) return null;

    // 1. Coba ambil ukuran lewat header HEAD
    try {
        const headRes = await fetchWithTimeout(fileUrl, 6000, { method: 'HEAD' });
        if (headRes.ok) {
            const lenHeader = headRes.headers.get('content-length');
            const parsedLen = lenHeader ? Number(lenHeader) : NaN;
            if (Number.isFinite(parsedLen) && parsedLen > 0) {
                return parsedLen;
            }
        }
    } catch {
        // Lanjut ke fallback Range GET
    }

    // 2. Fallback: coba Range request 1 byte untuk membaca Content-Range bila didukung server
    try {
        const rangeRes = await fetchWithTimeout(fileUrl, 6000, {
            method: 'GET',
            headers: { Range: 'bytes=0-0' }
        });
        const contentRange = rangeRes.headers.get('content-range');
        if (contentRange) {
            const match = contentRange.match(/\/(\d+)$/);
            if (match) {
                const totalBytes = Number(match[1]);
                if (Number.isFinite(totalBytes) && totalBytes > 0) {
                    return totalBytes;
                }
            }
        }
        const lenHeader = rangeRes.headers.get('content-length');
        if (rangeRes.status === 200 && lenHeader) {
            const parsedLen = Number(lenHeader);
            if (Number.isFinite(parsedLen) && parsedLen > 0) {
                return parsedLen;
            }
        }
    } catch {
        // Tidak dapat membaca ukuran lintas domain
    }

    return null;
}

async function updateFileSizeBadges(links) {
    sizeHdEl.textContent = links.hd ? 'Menghitung...' : 'Tidak tersedia';
    sizeSdEl.textContent = links.sd ? 'Menghitung...' : 'Tidak tersedia';
    sizeAudioEl.textContent = links.audio ? 'Menghitung...' : 'Tidak tersedia';

    const [hdBytes, sdBytes, audioBytes] = await Promise.all([
        links.hd ? fetchFileSizeBytes(links.hd) : Promise.resolve(null),
        links.sd ? fetchFileSizeBytes(links.sd) : Promise.resolve(null),
        links.audio ? fetchFileSizeBytes(links.audio) : Promise.resolve(null)
    ]);

    if (links.hd) {
        sizeHdEl.textContent = formatFileSize(hdBytes);
    }
    if (links.sd) {
        sizeSdEl.textContent = formatFileSize(sdBytes);
    }
    if (links.audio) {
        sizeAudioEl.textContent = formatFileSize(audioBytes);
    }
}

async function writeToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
    }

    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    tempInput.setAttribute('readonly', '');
    tempInput.style.position = 'fixed';
    tempInput.style.top = '-9999px';
    document.body.appendChild(tempInput);
    tempInput.focus();
    tempInput.select();

    let copied = false;
    try {
        copied = document.execCommand('copy');
    } finally {
        document.body.removeChild(tempInput);
    }
    return copied;
}

async function copyDownloadLink(link, label) {
    if (!link) {
        showToast('Belum ada tautan untuk disalin.');
        return false;
    }

    try {
        const ok = await writeToClipboard(link);
        if (!ok) {
            throw new Error('Salin gagal');
        }
        showToast(`${label} berhasil disalin!`);
        return true;
    } catch {
        showToast(`Gagal menyalin otomatis. Salin manual: ${link}`);
        return false;
    }
}

async function triggerDirectDownload(fileUrl, filename, buttonEl) {
    if (!fileUrl) {
        showToast('Tautan file tidak tersedia.');
        return;
    }

    const labelEl = buttonEl.querySelector('.dl-label');
    const originalText = labelEl ? labelEl.textContent : buttonEl.textContent;
    buttonEl.disabled = true;
    if (labelEl) {
        labelEl.textContent = 'Mengunduh file...';
    }

    try {
        const response = await fetch(fileUrl);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);

        const anchor = document.createElement('a');
        anchor.href = blobUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);

        setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
        showToast(`Unduhan dimulai: ${filename}`);
    } catch (err) {
        console.warn('Fallback buka tab baru:', err);
        window.open(fileUrl, '_blank', 'noopener,noreferrer');
        showToast('Membuka file di tab baru untuk diunduh.');
    } finally {
        buttonEl.disabled = false;
        if (labelEl) {
            labelEl.textContent = originalText;
        }
    }
}

function sanitizeFilename(text) {
    const cleaned = String(text || 'tiktok-video')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .slice(0, 45);
    return cleaned || 'tiktok-video';
}

function setLoading(isLoading, label = 'Sedang Memproses...') {
    downloadBtn.disabled = isLoading;
    btnText.textContent = isLoading ? label : 'Proses Video Sekarang';
    btnSpinner.classList.toggle('hidden', !isLoading);
}

function formatNumber(num) {
    if (typeof num !== 'number') return '0';
    return num.toLocaleString('id-ID');
}

function isValidTikTokUrl(url) {
    return /tiktok\.com/i.test(url);
}

async function fetchWithTimeout(resource, timeoutMs = 8000, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(resource, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function resolveVideoWithFallback(rawUrl) {
    const errors = [];

    for (let i = 0; i < API_PROVIDERS.length; i++) {
        const provider = API_PROVIDERS[i];
        setLoading(
            true,
            i === 0 ? 'Memproses via API utama...' : `Mencoba API cadangan (${provider.name})...`
        );

        try {
            const endpoint = provider.buildUrl(rawUrl);
            const response = await fetchWithTimeout(endpoint, 8000);

            if (response.status === 429) {
                errors.push(`${provider.name}: batas request / rate limit (429)`);
                continue;
            }

            if (!response.ok) {
                errors.push(`${provider.name}: HTTP ${response.status}`);
                continue;
            }

            const json = await response.json();
            const normalized = provider.parse(json);

            if (normalized) {
                return { data: normalized, providerName: provider.name };
            }

            errors.push(`${provider.name}: respons kosong atau video tidak ditemukan`);
        } catch (err) {
            const reason = err?.name === 'AbortError' ? 'timeout (>8 detik)' : (err?.message || 'error jaringan');
            errors.push(`${provider.name}: ${reason}`);
        }
    }

    const err = new Error('Semua endpoint API gagal memproses tautan.');
    err.details = errors;
    throw err;
}

async function fetchVideo() {
    const rawUrl = urlInput.value.trim();

    errorDiv.classList.add('hidden');
    resultDiv.classList.add('hidden');

    if (!rawUrl) {
        showError('Silakan masukkan tautan video TikTok terlebih dahulu.');
        return;
    }

    if (!isValidTikTokUrl(rawUrl)) {
        showError('Tautan tidak dikenali sebagai URL TikTok. Pastikan tautan berasal dari TikTok.');
        return;
    }

    setLoading(true, 'Memproses via API utama...');

    try {
        const { data: item, providerName } = await resolveVideoWithFallback(rawUrl);

        const sdUrl = item.sdUrl || '';
        const rawHdUrl = item.hdUrl || '';
        const hasDistinctHd = Boolean(rawHdUrl && sdUrl && rawHdUrl !== sdUrl);
        const hdUrl = hasDistinctHd ? rawHdUrl : (rawHdUrl || sdUrl);

        currentLinks = {
            hd: hdUrl,
            sd: sdUrl || hdUrl,
            audio: item.audioUrl || '',
            baseName: sanitizeFilename(`${item.authorHandle}-${item.id || 'video'}`)
        };

        const hdLabelEl = downloadHdBtn.querySelector('.dl-label');
        if (hasDistinctHd) {
            downloadHdBtn.disabled = false;
            if (hdLabelEl) hdLabelEl.textContent = '⬇ Download HD (Tanpa Watermark)';
        } else {
            downloadHdBtn.disabled = true;
            if (hdLabelEl) hdLabelEl.textContent = 'HD Tidak Tersedia (Pakai Standar)';
        }

        const videoEl = document.getElementById('previewVideo');
        videoEl.poster = item.cover || '';
        videoEl.src = currentLinks.sd;

        document.getElementById('avatarImg').src = item.avatar || '';
        document.getElementById('authorName').textContent = item.authorHandle;
        document.getElementById('authorNickname').textContent = item.authorNickname;
        document.getElementById('videoTitle').textContent = item.title;

        document.getElementById('statViews').textContent = `▶ ${formatNumber(item.views)}`;
        document.getElementById('statLikes').textContent = `♥ ${formatNumber(item.likes)}`;
        document.getElementById('statComments').textContent = `💬 ${formatNumber(item.comments)}`;

        resultDiv.classList.remove('hidden');
        updateFileSizeBadges(currentLinks);

        saveHistory({
            author: item.authorHandle,
            title: item.title,
            hdUrl: currentLinks.hd,
            audioUrl: currentLinks.audio
        });

        showToast(
            providerName === 'TikWM'
                ? 'Video berhasil diproses!'
                : `Video berhasil diproses lewat cadangan (${providerName})!`
        );
    } catch (err) {
        console.error('Fallback gagal:', err.details || err);
        showError(
            'Semua sumber API sedang bermasalah atau membatasi permintaan (rate limit). Pastikan video bersifat publik dan coba lagi beberapa saat.'
        );
    } finally {
        setLoading(false);
    }
}

function showError(message) {
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) {
        alert(message);
        return;
    }
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
        toast.classList.add('hidden');
    }, 2400);
}

function getHistory() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch {
        return [];
    }
}

function saveHistory(entry) {
    const current = getHistory().filter((x) => x.hdUrl !== entry.hdUrl);
    current.unshift(entry);
    const trimmed = current.slice(0, 6);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    renderHistory();
}

function clearHistory() {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    showToast('Riwayat unduhan dibersihkan.');
}

function renderHistory() {
    const listEl = document.getElementById('historyList');
    if (!listEl) return;
    const items = getHistory();

    if (!items.length) {
        listEl.innerHTML = '<li class="empty-history">Belum ada video yang diproses di perangkat ini.</li>';
        return;
    }

    listEl.innerHTML = items.map((item) => `
        <li class="history-item">
            <div class="history-meta">
                <div class="history-author">${escapeHtml(item.author)}</div>
                <div class="history-title">${escapeHtml(item.title)}</div>
            </div>
            <div class="history-actions">
                <a href="${escapeAttr(item.hdUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link">Video HD</a>
                <a href="${escapeAttr(item.audioUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link">Audio</a>
            </div>
        </li>
    `).join('');
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
    return String(str).replace(/"/g, '&quot;');
}

function initShareButton() {
    const shareSiteBtn = document.getElementById('shareSiteBtn');
    if (!shareSiteBtn) return;

    shareSiteBtn.addEventListener('click', async () => {
        if (typeof navigator.share === 'function') {
            try {
                await navigator.share({
                    title: SITE_SHARE_TITLE,
                    text: SITE_SHARE_TEXT,
                    url: SITE_SHARE_URL
                });
                showToast('Tautan website berhasil dibagikan!');
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    return;
                }
            }
        }

        await copyDownloadLink(SITE_SHARE_URL, 'Tautan website');
    });
}

document.addEventListener('DOMContentLoaded', () => {
    renderHistory();
    initShareButton();
});
