async function fetchVideo() {
    const urlInput = document.getElementById('tiktokUrl').value.trim();
    const loading = document.getElementById('loading');
    const errorDiv = document.getElementById('error');
    const resultDiv = document.getElementById('result');

    // Reset tampilan
    errorDiv.classList.add('hidden');
    resultDiv.classList.add('hidden');

    if (!urlInput) {
        showError('Silakan masukkan tautan video TikTok terlebih dahulu.');
        return;
    }

    loading.classList.remove('hidden');

    try {
        // Menggunakan API publik TikWM
        const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(urlInput)}`;
        const response = await fetch(apiUrl);
        const data = await response.json();

        loading.classList.add('hidden');

        if (data.code === 0 && data.data) {
            const videoData = data.data;

            // Isi data ke elemen HTML
            document.getElementById('coverImg').src = videoData.cover;
            document.getElementById('authorName').textContent = `@${videoData.author.unique_id}`;
            document.getElementById('videoTitle').textContent = videoData.title || 'Tanpa deskripsi';
            
            // Link download tanpa watermark & audio
            document.getElementById('downloadNoWm').href = videoData.play;
            document.getElementById('downloadAudio').href = videoData.music;

            resultDiv.classList.remove('hidden');
        } else {
            showError('Video tidak ditemukan atau tautan tidak valid. Pastikan akun tidak diprivat.');
        }
    } catch (err) {
        loading.classList.add('hidden');
        showError('Terjadi kesalahan jaringan. Coba beberapa saat lagi.');
        console.error(err);
    }
}

function showError(message) {
    const errorDiv = document.getElementById('error');
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
}
