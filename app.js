const fileInput = document.getElementById('fileInput');
const audio = document.getElementById('audio');
const playBtn = document.getElementById('playBtn');
const playIcon = document.getElementById('playIcon');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const shuffleBtn = document.getElementById('shuffleBtn');
const repeatBtn = document.getElementById('repeatBtn');
const bassBtn = document.getElementById('bassBtn');
const slowedBtn = document.getElementById('slowedBtn');
const trackTitle = document.getElementById('trackTitle');
const trackArtist = document.getElementById('trackArtist');
const progressBg = document.getElementById('progressBg');
const progressFill = document.getElementById('progressFill');
const currTimeEl = document.getElementById('currTime');
const durTimeEl = document.getElementById('durTime');
const playlistBox = document.getElementById('playlistBox');
const vinylInner = document.getElementById('vinylInner');
const vinylDisc = document.getElementById('vinylDisc');
const canvas = document.getElementById('visualizer');
const ctx = canvas.getContext('2d');

let tracks = [];
let currentIndex = 0;
let isShuffle = false;
let isRepeat = false;
let isBassBoost = false;
let isSlowed = false;

let audioCtx, analyser, source, bassFilter, dataArray;
let isAudioInit = false;

function initAudioEngine() {
    if (isAudioInit) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;

    bassFilter = audioCtx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 140;
    bassFilter.gain.value = 0;

    source = audioCtx.createMediaElementSource(audio);
    source.connect(bassFilter);
    bassFilter.connect(analyser);
    analyser.connect(audioCtx.destination);

    dataArray = new Uint8Array(analyser.frequencyBinCount);
    isAudioInit = true;
    renderVisualizer();
}

fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    tracks = files.map(file => ({
        name: file.name.replace(/\.[^/.]+$/, ""),
        url: URL.createObjectURL(file)
    }));

    renderPlaylist();
    loadTrack(0);
    playTrack();
});

function renderPlaylist() {
    playlistBox.innerHTML = '';
    tracks.forEach((track, idx) => {
        const div = document.createElement('div');
        div.className = `track-item ${idx === currentIndex ? 'active' : ''}`;
        div.innerHTML = `
            <div style="display:flex; align-items:center; overflow:hidden;">
                <span class="track-item-num">${idx + 1}</span>
                <span class="track-item-name">${track.name}</span>
            </div>
            <span style="font-size:12px; opacity:0.6;">${idx === currentIndex ? '▶' : ''}</span>
        `;
        div.onclick = () => {
            loadTrack(idx);
            playTrack();
        };
        playlistBox.appendChild(div);
    });
}

function loadTrack(index) {
    currentIndex = index;
    const track = tracks[index];
    audio.src = track.url;
    audio.playbackRate = isSlowed ? 0.85 : 1.0;

    if (track.name.includes(' - ')) {
        const parts = track.name.split(' - ');
        trackArtist.textContent = parts;
        trackTitle.textContent = parts.slice(1).join(' - ');
    } else {
        trackTitle.textContent = track.name;
        trackArtist.textContent = 'Local Track';
    }

    renderPlaylist();
    updateMediaSession();
}

function playTrack() {
    if (!tracks.length) return;
    initAudioEngine();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    audio.play();
    vinylInner.classList.add('playing');
    playIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
}

function pauseTrack() {
    audio.pause();
    vinylInner.classList.remove('playing');
    playIcon.innerHTML = '<path d="M8 5v14l11-7z"/>';
}

playBtn.addEventListener('click', () => {
    if (!tracks.length) return fileInput.click();
    audio.paused ? playTrack() : pauseTrack();
});

nextBtn.addEventListener('click', () => {
    if (!tracks.length) return;
    currentIndex = isShuffle 
        ? Math.floor(Math.random() * tracks.length) 
        : (currentIndex + 1) % tracks.length;
    loadTrack(currentIndex);
    playTrack();
});

prevBtn.addEventListener('click', () => {
    if (!tracks.length) return;
    currentIndex = (currentIndex - 1 + tracks.length) % tracks.length;
    loadTrack(currentIndex);
    playTrack();
});

audio.addEventListener('ended', () => {
    if (isRepeat) {
        audio.currentTime = 0;
        playTrack();
    } else {
        nextBtn.click();
    }
});

shuffleBtn.addEventListener('click', () => {
    isShuffle = !isShuffle;
    shuffleBtn.classList.toggle('active', isShuffle);
});

repeatBtn.addEventListener('click', () => {
    isRepeat = !isRepeat;
    repeatBtn.classList.toggle('active', isRepeat);
});

bassBtn.addEventListener('click', () => {
    initAudioEngine();
    isBassBoost = !isBassBoost;
    bassBtn.classList.toggle('active', isBassBoost);
    bassFilter.gain.value = isBassBoost ? 14 : 0;
});

slowedBtn.addEventListener('click', () => {
    isSlowed = !isSlowed;
    slowedBtn.classList.toggle('active', isSlowed);
    audio.playbackRate = isSlowed ? 0.85 : 1.0;
});

audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    progressFill.style.width = `${pct}%`;
    currTimeEl.textContent = formatTime(audio.currentTime);
    durTimeEl.textContent = formatTime(audio.duration);
});

progressBg.addEventListener('click', (e) => {
    if (!audio.duration) return;
    const rect = progressBg.getBoundingClientRect();
    audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
});

function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function renderVisualizer() {
    requestAnimationFrame(renderVisualizer);
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    if (!isAudioInit) return;
    analyser.getByteFrequencyData(dataArray);

    const bassAvg = (dataArray + dataArray + dataArray) / 3;
    vinylDisc.style.transform = `scale(${1 + (bassAvg / 255) * 0.14})`;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const barCount = 36;
    const step = Math.floor(dataArray.length / barCount);
    const barWidth = (canvas.width / barCount) - 3;

    for (let i = 0; i < barCount; i++) {
        const val = dataArray[i * step];
        const barHeight = (val / 255) * (canvas.height * 0.42);
        const x = i * (barWidth + 3) + 2;
        const y = (canvas.height - barHeight) / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
        grad.addColorStop(1, 'rgba(192, 132, 252, 0.75)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, Math.max(barHeight, 4), 4);
        ctx.fill();
    }
}

function updateMediaSession() {
    if ('mediaSession' in navigator && tracks[currentIndex]) {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: trackTitle.textContent,
            artist: trackArtist.textContent,
            album: 'AURA Liquid Player'
        });
        navigator.mediaSession.setActionHandler('play', playTrack);
        navigator.mediaSession.setActionHandler('pause', pauseTrack);
        navigator.mediaSession.setActionHandler('previoustrack', () => prevBtn.click());
        navigator.mediaSession.setActionHandler('nexttrack', () => nextBtn.click());
    }
}
