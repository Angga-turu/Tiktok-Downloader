const HISTORY_KEY = 'tiksave_id_history_v1';

const urlInput = document.getElementById('tiktokUrl');
const pasteBtn = document.getElementById('pasteBtn');
const clearBtn = document.getElementById('clearBtn');
const downloadBtn = document.getElementById('downloadBtn');
const btnText = document.getElementById('btnText');
const btnSpinner = document.getElementById('btnSpinner');
const errorDiv = document.getElementById('error');
const resultDiv = document.getElementById('result');

// Tampilkan/sembunyikan tombol Hapus saat mengetik
urlInput.addEventListener('input', () => {
    clearBtn.classList.toggle('hidden', urlInput.value.trim().length === 0);
});

// Tekan Enter untuk langsung memproses
urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        fetchVideo();
    }
});

// Tombol Tempel otomatis dari clipboard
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
        showToast('Izin clipboard diblokir browser. Silakan tempel manual (Ctrl+V).');
    }
});

// Tombol Bersihkan input
clearBtn.addEventListener('click', () => {
    urlInput.value = '';
    clearBtn.classList.add('hidden');
    errorDiv.classList.add('hidden');
    urlInput.focus();
});

function setLoading(isLoading) {
    downloadBtn.disabled = isLoading;
    btnText.textContent = isLoading ? 'Sedang Memproses...' : 'Proses Video Sekarang';
    btnSpinner.classList.toggle('hidden', !isLoading);
}

function formatNumber(num) {
    if (typeof num !== 'number') return '0';
    return num.toLocaleString('id-ID');
}

function isValidTikTokUrl(url) {
    return /tiktok\.com/i.test(url);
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

    setLoading(true);

    try {
        const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(rawUrl)}&hd=1`;
        const response = await fetch(apiUrl);
        const data = await response.json();

        if (data.code === 0 && data.data) {
            const item = data.data;
            const hdUrl = item.hdplay || item.play;
            const sdUrl = item.play;
            const audioUrl = item.music;

            // Pratinjau video & info kreator
            const videoEl = document.getElementById('previewVideo');
            videoEl.poster = item.cover || '';
            videoEl.src = sdUrl || hdUrl;

            document.getElementById('avatarImg').src = item.author?.avatar || '';
            document.getElementById('authorName').textContent = `@${item.author?.unique_id || 'kreator'}`;
            document.getElementById('authorNickname').textContent = item.author?.nickname || 'Kreator TikTok';
            document.getElementById('videoTitle').textContent = item.title || 'Tanpa deskripsi video.';

            document.getElementById('statViews').textContent = `▶ ${formatNumber(item.play_count)}`;
            document.getElementById('statLikes').textContent = `♥ ${formatNumber(item.digg_count)}`;
            document.getElementById('statComments').textContent = `💬 ${formatNumber(item.comment_count)}`;

            // Link unduhan
            document.getElementById('downloadHd').href = hdUrl;
            document.getElementById('downloadSd').href = sdUrl;
            document.getElementById('downloadAudio').href = audioUrl;

            resultDiv.classList.remove('hidden');
            saveHistory({
                author: `@${item.author?.unique_id || 'kreator'}`,
                title: item.title || 'Tanpa deskripsi video.',
                hdUrl,
                audioUrl
            });
            showToast('Video berhasil diproses!');
        } else {
            showError(data.msg || 'Video tidak ditemukan. Pastikan video bersifat publik dan tautan valid.');
        }
    } catch (err) {
        console.error(err);
        showError('Gagal menghubungi layanan pemroses video. Coba lagi beberapa saat.');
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

// Muat riwayat saat halaman dibuka
renderHistory();
