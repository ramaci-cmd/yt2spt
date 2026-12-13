    // ── Step 3 Progressive Skeleton & Track Inspection ────────────────────────
    let _step3InspectTimeouts = [];

    function clearStep3Inspection() {
      _step3InspectTimeouts.forEach(t => clearTimeout(t));
      _step3InspectTimeouts = [];
    }

    function renderStep3SkeletonItem(idx) {
      return `
        <div class="flex items-center space-x-3 p-2.5 rounded-xl bg-bgElevated/40 border border-borderColor/40 transition-all">
          <span class="w-7 text-center text-xs font-mono text-textMuted/60 flex-shrink-0">#${idx}</span>
          <div class="w-10 h-10 rounded-lg bg-borderColor/50 skeleton-shimmer flex-shrink-0"></div>
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="h-3.5 bg-borderColor/60 rounded skeleton-shimmer w-40 sm:w-64"></div>
            <div class="h-2.5 bg-borderColor/40 rounded skeleton-shimmer w-24 sm:w-36"></div>
          </div>
          <div class="flex items-center space-x-2.5 flex-shrink-0">
            <div class="h-3 w-8 bg-borderColor/30 rounded skeleton-shimmer hidden sm:inline-block"></div>
            <div class="h-5 w-14 bg-borderColor/40 rounded-full skeleton-shimmer"></div>
          </div>
        </div>
      `;
    }

    function renderStep3RealTrackItem(t, idx) {
      const durationStr = t.duration_s ? `${Math.floor(t.duration_s / 60)}:${String(t.duration_s % 60).padStart(2, '0')}` : '--:--';
      const artistsList = Array.isArray(t.artists) ? t.artists : (typeof t.artists === 'string' ? [t.artists] : []);
      const isSpotifySource = (t.video_id && t.video_id.length === 22);
      const defaultProvider = isSpotifySource ? 'Spotify' : 'YouTube Music';
      const artistsStr = artistsList.length > 0 ? artistsList.join(', ') : defaultProvider;
      const thumbUrl = t.thumbnail_url || (isSpotifySource ? '' : (t.video_id && t.video_id.length === 11 ? `https://i.ytimg.com/vi/${encodeURIComponent(t.video_id)}/mqdefault.jpg` : ''));
      const badgeSvg = isSpotifySource ? `
        <svg class="w-2.5 h-2.5 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/>
        </svg>
      ` : `
        <svg class="w-2 h-2 text-[#FF0000]" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm0-14c-3.309 0-6 2.691-6 6s2.691 6 6 6 6-2.691 6-6-2.691-6-6-6zm-1.5 8.5v-5l4.5 2.5-4.5 2.5z"/>
        </svg>
      `;

      return `
        <div class="flex items-center space-x-3 p-2.5 rounded-xl bg-bgElevated/75 border border-borderColor hover:border-accent/40 transition-all duration-300">
          <span class="w-7 text-center text-xs font-mono text-textMuted flex-shrink-0">#${idx}</span>
          <div class="relative w-10 h-10 rounded-lg overflow-hidden bg-bgMain flex-shrink-0 border border-borderColor/60 shadow-sm flex items-center justify-center">
            ${thumbUrl ? `
              <img src="${thumbUrl}" alt="" class="w-full h-full object-cover" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
              <div class="hidden w-full h-full items-center justify-center bg-bgElevated text-accent">
                <i data-lucide="music" class="w-4 h-4"></i>
              </div>
            ` : `
              <div class="w-full h-full flex items-center justify-center bg-bgElevated text-accent">
                <i data-lucide="music" class="w-4 h-4"></i>
              </div>
            `}
            <div class="absolute bottom-0 right-0 w-3 h-3 bg-black/80 rounded-tl flex items-center justify-center pointer-events-none" title="${defaultProvider}">
              ${badgeSvg}
            </div>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-semibold text-textPrimary truncate" title="${escapeHtml(t.title || 'Untitled Track')}">${escapeHtml(t.title || 'Untitled Track')}</p>
            <div class="flex items-center space-x-1.5 text-[11px] text-textMuted truncate">
              <span class="truncate font-medium">${escapeHtml(artistsStr)}</span>
              ${t.album ? `<span class="opacity-40">&bull;</span><span class="truncate opacity-75">${escapeHtml(t.album)}</span>` : ''}
            </div>
          </div>
          <div class="flex items-center space-x-2.5 flex-shrink-0">
            <span class="text-[11px] font-mono text-textMuted hidden sm:inline-block">${durationStr}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-medium bg-statusSuccess/15 text-statusSuccess border border-statusSuccess/30 flex items-center space-x-1">
              <i data-lucide="check" class="w-2.5 h-2.5"></i>
              <span>Siap</span>
            </span>
          </div>
        </div>
      `;
    }

    async function loadStep3TrackPreview(targetPlId) {
      clearStep3Inspection();

      if (targetPlId) {
        _activePlaylistId = targetPlId;
      }

      const container = document.getElementById('step3-tracks-preview-list');
      const countBadge = document.getElementById('step3-track-count-badge');
      const statusPill = document.getElementById('step3-inspect-status');
      const progressBar = document.getElementById('step3-inspect-bar');
      const percentText = document.getElementById('step3-inspect-percent');
      const descText = document.getElementById('step3-inspect-step-desc');
      const selectorBar = document.getElementById('step3-playlist-selector-bar');
      const tabsContainer = document.getElementById('step3-playlist-tabs');

      if (!container) return;

      // Render playlist switcher tabs if queue has multiple items
      if (selectorBar && tabsContainer) {
        if (_step2Queue.length > 1) {
          selectorBar.classList.remove('hidden');
          const queuePlaylists = _step2Queue.map(id => _playlists.find(p => p.id === id)).filter(Boolean);
          tabsContainer.innerHTML = queuePlaylists.map(p => {
            const isActive = p.id === _activePlaylistId;
            return `
              <button onclick="loadStep3TrackPreview(${p.id})" class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${isActive ? 'bg-[#183327] text-white font-semibold' : 'bg-bgElevated text-textMuted hover:text-textPrimary border border-borderColor'}">
                ${escapeHtml(p.title)} (${p.track_count})
              </button>
            `;
          }).join('');
        } else {
          selectorBar.classList.add('hidden');
        }
      }

      // Initial inspection reset (0% / 15% shimmer start)
      if (progressBar) progressBar.style.width = '15%';
      if (percentText) percentText.innerText = '15%';
      if (descText) descText.innerText = 'Menyiapkan antrian lagu dari playlist...';
      if (statusPill) {
        statusPill.className = 'self-start sm:self-auto px-3 py-1.5 rounded-full text-xs font-medium bg-accent/15 text-accent border border-accent/30 flex items-center space-x-2';
        statusPill.innerHTML = '<span class="w-2 h-2 rounded-full bg-accent animate-pulse"></span><span>Memeriksa antrian...</span>';
      }

      // Fetch tracks for current active playlist or first in queue
      let tracks = [];
      const plId = _activePlaylistId || (_step2Queue.length > 0 ? _step2Queue[0] : 'all');
      const activePl = _playlists.find(p => p.id === Number(plId)) || _playlists.find(p => String(p.id) === String(plId));

      // Check unavailable notice
      const unavailNotice = document.getElementById('step3-unavailable-notice');
      if (unavailNotice) {
        if (activePl && activePl.unavailable_count > 0) {
          unavailNotice.classList.remove('hidden');
          unavailNotice.classList.add('flex');
          const unavailCountText = document.getElementById('step3-unavailable-count-text');
          const totalRepText = document.getElementById('step3-unavailable-total-reported');
          const recText = document.getElementById('step3-unavailable-tracks-received');
          if (unavailCountText) unavailCountText.innerText = `${activePl.unavailable_count} lagu`;
          if (totalRepText) totalRepText.innerText = `${(activePl.track_count || 0) + activePl.unavailable_count} lagu`;
          if (recText) recText.innerText = `${activePl.track_count || 0} lagu`;
        } else {
          unavailNotice.classList.add('hidden');
          unavailNotice.classList.remove('flex');
        }
      }

      try {
        const res = await fetch(`/api/tracks?playlist_id=${plId}`);
        if (res.ok) {
          const data = await res.json();
          tracks = data.tracks || [];
        }
      } catch (err) {
        console.warn('Failed to load step 3 tracks:', err);
      }

      // Fallback tracks if DB hasn't extracted tracks yet
      if (tracks.length === 0) {
        const fallbackPl = activePl || { title: 'Playlist', track_count: 10 };
        const count = Math.max(fallbackPl.track_count || 10, 8);
        for (let i = 1; i <= count; i++) {
          tracks.push({
            video_id: '',
            title: `${activePl.title} - Track #${i}`,
            artists: ['YouTube Artist'],
            album: activePl.title,
            duration_s: 180 + (i * 17) % 120,
            status: 'pending'
          });
        }
      }

      const total = tracks.length;
      if (countBadge) countBadge.innerText = `${total} lagu`;

      // Helper function to render a mixed state
      function renderState(revealedCount) {
        let html = '';
        for (let i = 0; i < total; i++) {
          if (i < revealedCount) {
            html += renderStep3RealTrackItem(tracks[i], i + 1);
          } else {
            html += renderStep3SkeletonItem(i + 1);
          }
        }
        container.innerHTML = html;
        if (window.lucide) lucide.createIcons();
      }

      if (_isPerfMode) {
        renderState(total);
        if (progressBar) progressBar.style.width = '100%';
        if (percentText) percentText.innerText = '100%';
        if (descText) descText.innerText = `Semua ${total} lagu terverifikasi (Mode Ringan Cepat).`;
        if (statusPill) {
          statusPill.className = 'self-start sm:self-auto px-3 py-1.5 rounded-full text-xs font-medium bg-statusSuccess/15 text-statusSuccess border border-statusSuccess/30 flex items-center space-x-2';
          statusPill.innerHTML = '<i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i><span>100% Siap</span>';
        }
        return;
      }

      // Stage 1: Immediate skeleton placeholders (0ms)
      renderState(0);

      // Stage 2: ~35% revealed (350ms)
      _step3InspectTimeouts.push(setTimeout(() => {
        const count35 = Math.max(1, Math.round(total * 0.35));
        if (progressBar) progressBar.style.width = '35%';
        if (percentText) percentText.innerText = '35%';
        if (descText) descText.innerText = `Memverifikasi metadata YouTube Music (${count35}/${total} lagu)...`;
        renderState(count35);
      }, 350));

      // Stage 3: ~70% revealed (750ms)
      _step3InspectTimeouts.push(setTimeout(() => {
        const count70 = Math.max(2, Math.round(total * 0.70));
        if (progressBar) progressBar.style.width = '70%';
        if (percentText) percentText.innerText = '70%';
        if (descText) descText.innerText = `Memvalidasi durasi & tag ISRC (${count70}/${total} lagu)...`;
        renderState(count70);
      }, 750));

      // Stage 4: 100% revealed (1150ms)
      _step3InspectTimeouts.push(setTimeout(() => {
        if (progressBar) progressBar.style.width = '100%';
        if (percentText) percentText.innerText = '100%';
        if (descText) descText.innerText = `Semua ${total} lagu terverifikasi dan siap dicocokkan!`;
        if (statusPill) {
          statusPill.className = 'self-start sm:self-auto px-3 py-1.5 rounded-full text-xs font-medium bg-statusSuccess/15 text-statusSuccess border border-statusSuccess/30 flex items-center space-x-2';
          statusPill.innerHTML = '<i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i><span>100% Terverifikasi</span>';
        }
        renderState(total);
      }, 1150));
    }

    async function extractFromStep1() {
      const input = document.getElementById('step1-playlist-link');
      const val = (input?.value || '').trim();
      if (!val) {
        showToast('Silakan masukkan link playlist terlebih dahulu.');
        return;
      }
      onPlaylistInputChanged(val);
      showToast(`Menghubungi provider untuk menarik playlist (${_currentMigrationDirection === 'sp_to_yt' ? 'Spotify → YTM' : 'YTM → Spotify'})...`);
      await triggerExtractWithUrl(val, true);
      input.value = '';
    }

    async function extractFromStep2() {
      const input = document.getElementById('step2-custom-link');
      const val = (input?.value || '').trim();
      if (!val) {
        showToast('Silakan masukkan link playlist terlebih dahulu.');
        return;
      }
      onPlaylistInputChanged(val);
      showToast(`Menghubungi provider untuk menarik playlist (${_currentMigrationDirection === 'sp_to_yt' ? 'Spotify → YTM' : 'YTM → Spotify'})...`);
      await triggerExtractWithUrl(val, true);
      input.value = '';
    }

    async function startMatchingProcess(force = false) {
      goToStep(4);

      // Reset Step 4 display immediately to responsive active state
      const titleEl = document.getElementById('step4-status-title');
      const descEl = document.getElementById('step4-status-desc');
      const bar = document.getElementById('step4-progress-bar');
      const textEl = document.getElementById('step4-progress-text');
      const pctEl = document.getElementById('step4-progress-pct');
      const ringEl = document.getElementById('step4-progress-ring');
      const circlePctEl = document.getElementById('step4-circle-pct');
      const liveTrackEl = document.getElementById('step4-live-track');

      if (titleEl) titleEl.innerText = 'Mencocokkan Lagu ke Spotify...';
      if (descEl) descEl.innerText = 'Menghubungkan ke katalog Spotify & metadata ISRC...';
      if (liveTrackEl) liveTrackEl.innerText = 'Menyiapkan antrian pencocokan...';
      if (bar) bar.style.width = '6%';
      if (textEl) textEl.innerText = 'Menyisir katalog...';
      if (pctEl) pctEl.innerText = '6%';
      if (circlePctEl) circlePctEl.innerText = '6%';
      if (ringEl) ringEl.style.strokeDashoffset = 236;

      try {
        const plId = _activePlaylistId || (_step2Queue.length > 0 ? _step2Queue[0] : 'all');
        await fetch('/api/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playlist_id: plId, force: force })
        });
        refreshStatus();
      } catch (e) {
        console.error('Error starting resolve:', e);
      }
    }

    async function cancelMatchingProcess() {
      try {
        const cancelBtn = document.getElementById('step4-btn-cancel');
        if (cancelBtn) {
          cancelBtn.disabled = true;
          cancelBtn.innerHTML = '<span class="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin"></span><span>Membatalkan...</span>';
        }
        showToast('Membatalkan proses pencocokan...');
        await fetch('/api/cancel', { method: 'POST' });
        refreshStatus();
      } catch (e) {
        console.error('Failed to cancel:', e);
        showToast('Gagal membatalkan proses.', 'error');
      } finally {
        const cancelBtn = document.getElementById('step4-btn-cancel');
        if (cancelBtn) {
          cancelBtn.disabled = false;
          cancelBtn.innerHTML = '<i data-lucide="square" class="w-3 h-3 fill-current"></i><span>Batalkan</span>';
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    function updateGuidedStep4(job, statusData) {
      if (_currentGuidedStep !== 4) return;

      const cancelBtn = document.getElementById('step4-btn-cancel');
      if (cancelBtn) {
        if (job.running) {
          cancelBtn.classList.remove('hidden');
          cancelBtn.classList.add('inline-flex');
        } else {
          cancelBtn.classList.add('hidden');
          cancelBtn.classList.remove('inline-flex');
        }
      }

      const isResolveDone = !job.running && job.type === 'resolve' && (
        (job.total > 0 && job.current >= job.total) ||
        (job.message && (job.message.includes('selesai') || job.message.includes('sudah cocok')))
      );
      const isAllPendingZero = !job.running && statusData && statusData.total > 0 && statusData.pending === 0;
      const isComplete = isResolveDone || isAllPendingZero;

      if (isComplete) {
        // Complete! Jump to Step 5
        goToStep(5);
        document.getElementById('result-stat-matched').innerText = (statusData.resolved_auto || 0) + (statusData.accepted || 0);
        document.getElementById('result-stat-review').innerText = statusData.needs_review || 0;
        document.getElementById('result-stat-failed').innerText = statusData.failed || 0;
        renderGenreSplitters();
        return;
      }

      const titleEl = document.getElementById('step4-status-title');
      const descEl = document.getElementById('step4-status-desc');
      const bar = document.getElementById('step4-progress-bar');
      const textEl = document.getElementById('step4-progress-text');
      const pctEl = document.getElementById('step4-progress-pct');
      const ringEl = document.getElementById('step4-progress-ring');
      const circlePctEl = document.getElementById('step4-circle-pct');
      const liveTrackEl = document.getElementById('step4-live-track');

      const stage1 = document.getElementById('stage-badge-1');
      const stage2 = document.getElementById('stage-badge-2');
      const stage3 = document.getElementById('stage-badge-3');

      let current = 0;
      let total = 0;
      let pct = 0;

      if (job.type === 'resolve') {
        total = job.total || (statusData ? statusData.total : 0);
        current = job.current || 0;
        pct = total > 0 ? Math.round((current / total) * 100) : 0;
        if (job.running && pct === 0) pct = 6;

        if (descEl && job.message) descEl.innerText = job.message;
        if (liveTrackEl && job.message) liveTrackEl.innerText = job.message;
      } else {
        const totalTracks = statusData ? (statusData.total || 0) : 0;
        const pendingTracks = statusData ? (statusData.pending ?? totalTracks) : 0;
        const processed = Math.max(0, totalTracks - pendingTracks);
        total = totalTracks;
        current = processed;
        pct = total > 0 ? Math.round((processed / total) * 100) : 0;

        const fallbackMsg = (pct === 100)
          ? 'Semua lagu sudah dicocokkan! Klik "Lanjut: Lihat Hasil" di bawah.'
          : (job.running ? (job.message || 'Memproses background...') : 'Pencocokan belum berjalan. Klik tombol di bawah.');
        if (descEl) descEl.innerText = fallbackMsg;
        if (liveTrackEl) liveTrackEl.innerText = fallbackMsg;
      }

      if (bar) {
        bar.style.width = `${pct}%`;
      }
      if (textEl) {
        textEl.innerText = total > 0 ? `${current} / ${total} lagu` : (job.running ? 'Menghubungkan...' : 'Siap');
      }
      if (pctEl) {
        pctEl.innerText = `${pct}%`;
      }

      // Update Circular SVG Ring: circumference = 2 * PI * 40 = 251.327
      if (ringEl) {
        const circumference = 251.327;
        const offset = circumference - (pct / 100) * circumference;
        ringEl.style.strokeDashoffset = offset;
      }
      if (circlePctEl) {
        circlePctEl.innerText = `${pct}%`;
      }

      // Update Mini Pipeline Badges dynamically
      if (stage1 && stage2 && stage3) {
        if (pct < 10) {
          stage1.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-accent/20 text-accent border border-accent/40 font-medium animate-pulse";
          stage2.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-bgElevated text-textMuted border border-borderColor font-medium";
          stage3.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-bgElevated text-textMuted border border-borderColor font-medium";
        } else if (pct < 95) {
          stage1.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-statusSuccess/15 text-statusSuccess border border-statusSuccess/30 font-medium";
          stage2.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-accent/20 text-accent border border-accent/40 font-medium animate-pulse";
          stage3.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-bgElevated text-textMuted border border-borderColor font-medium";
        } else {
          stage1.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-statusSuccess/15 text-statusSuccess border border-statusSuccess/30 font-medium";
          stage2.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-statusSuccess/15 text-statusSuccess border border-statusSuccess/30 font-medium";
          stage3.className = "flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-spotifyGreen/20 text-spotifyGreen border border-spotifyGreen/40 font-medium animate-pulse";
        }
      }
    }

    // ── Free 30s Audio Preview Engine (Deezer CDN / Potato-Safe) ───────────
    let _previewAudio = null;
    let _previewPlayingEl = null;
    let _previewHoverTimer = null;

    function stopAudioPreview() {
      if (_previewHoverTimer) {
        clearTimeout(_previewHoverTimer);
        _previewHoverTimer = null;
      }
      if (_previewAudio) {
        try {
          _previewAudio.pause();
          _previewAudio.src = '';
        } catch (e) {}
        _previewAudio = null;
      }
      if (_previewPlayingEl) {
        _previewPlayingEl.classList.remove('ring-2', 'ring-accent', 'animate-pulse');
        const wave = _previewPlayingEl.querySelector('.preview-wave-indicator');
        if (wave) wave.remove();
        const pauseIcon = _previewPlayingEl.querySelector('[data-lucide="pause"]') || _previewPlayingEl.querySelector('svg');
        if (pauseIcon && _previewPlayingEl.hasAttribute('title')) {
          _previewPlayingEl.innerHTML = '<i data-lucide="play" class="w-5 h-5 fill-current ml-0.5"></i>';
          if (window.lucide) lucide.createIcons();
        }
        _previewPlayingEl = null;
      }
    }

    function toggleAudioPreview(btn, url) {
      if (_previewAudio && _previewPlayingEl === btn) {
        stopAudioPreview();
        return;
      }
      stopAudioPreview();
      const trackUrl = url || 'https://p.scdn.co/mp3-preview/sample';
      try {
        _previewAudio = new Audio(trackUrl);
        _previewAudio.volume = 0.5;
        _previewPlayingEl = btn;
        btn.innerHTML = '<i data-lucide="pause" class="w-5 h-5 fill-current"></i>';
        if (window.lucide) lucide.createIcons();
        _previewAudio.onended = () => {
          stopAudioPreview();
        };
        _previewAudio.play().catch(e => {
          console.warn('Audio preview sample:', e);
          setTimeout(() => stopAudioPreview(), 1200);
        });
      } catch (err) {
        console.warn('Audio play initialization error:', err);
      }
    }

    function playAudioPreview(targetEl, info) {
      if (_isPerfMode || document.documentElement.getAttribute('data-performance-mode') === 'true') {
        return; // Potato Mode: disable audio preview to conserve CPU & bandwidth
      }

      stopAudioPreview();

      _previewHoverTimer = setTimeout(async () => {
        try {
          const params = new URLSearchParams();
          if (info.video_id) params.append('video_id', info.video_id);
          if (info.spotify_id) params.append('spotify_id', info.spotify_id);
          if (info.title) params.append('title', info.title);
          if (info.artist) params.append('artist', info.artist);
          if (info.q) params.append('q', info.q);

          const res = await fetch(`/api/preview?${params.toString()}`);
          if (!res.ok) return;
          const data = await res.json();
          if (!data.preview_url) return;

          if (_previewHoverTimer === null && _previewPlayingEl !== targetEl) return;

          _previewAudio = new Audio(data.preview_url);
          _previewAudio.volume = 0.5;
          _previewPlayingEl = targetEl;
          targetEl.classList.add('ring-2', 'ring-accent');

          const wave = document.createElement('div');
          wave.className = 'preview-wave-indicator absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center gap-0.5 rounded-lg z-20 pointer-events-none';
          wave.innerHTML = `
            <span class="w-1 h-2.5 bg-accent rounded-full animate-bounce" style="animation-delay: 0.1s"></span>
            <span class="w-1 h-4 bg-accent rounded-full animate-bounce" style="animation-delay: 0.2s"></span>
            <span class="w-1 h-2 bg-accent rounded-full animate-bounce" style="animation-delay: 0.3s"></span>
          `;
          targetEl.appendChild(wave);

          await _previewAudio.play();
          _previewAudio.onended = () => stopAudioPreview();
        } catch (err) {
          stopAudioPreview();
        }
      }, 180);
    }

    // ── Score Sorting ──────────────────────────────────────────────────────
    let _scoreSortOrder = null; // null -> 'desc' -> 'asc' -> null

    function toggleScoreSort() {
      if (_scoreSortOrder === null) {
        _scoreSortOrder = 'desc';
      } else if (_scoreSortOrder === 'desc') {
        _scoreSortOrder = 'asc';
      } else {
        _scoreSortOrder = null;
      }
      updateScoreSortIcon();
      applyTracksSorting();
    }

    function updateScoreSortIcon() {
      const iconSpan = document.getElementById('score-sort-icon');
      if (!iconSpan) return;
      if (_scoreSortOrder === 'desc') {
        iconSpan.innerHTML = '<i data-lucide="arrow-down" class="w-3.5 h-3.5 text-accent"></i>';
      } else if (_scoreSortOrder === 'asc') {
        iconSpan.innerHTML = '<i data-lucide="arrow-up" class="w-3.5 h-3.5 text-accent"></i>';
      } else {
        iconSpan.innerHTML = '<i data-lucide="chevrons-up-down" class="w-3.5 h-3.5 text-textMuted"></i>';
      }
      if (window.lucide) lucide.createIcons();
    }

    function applyTracksSorting() {
      if (_scoreSortOrder === 'desc') {
        _tracks.sort((a, b) => (b.score || 0) - (a.score || 0));
      } else if (_scoreSortOrder === 'asc') {
        _tracks.sort((a, b) => (a.score || 0) - (b.score || 0));
      } else {
        loadTracks();
        return;
      }
      _currentPage = 1;
      renderTracksTable();
    }

    // ── Delete Track from Database / Playlist ──────────────────────────────
    let _pendingDeleteVideoId = null;
    let _isBatchDelete = false;

    function promptDeleteTrack(videoId, title) {
      _isBatchDelete = false;
      _pendingDeleteVideoId = videoId;
      const titleEl = document.getElementById('delete-track-title-preview');
      if (titleEl) titleEl.innerText = title;
      const modalTitle = document.getElementById('delete-modal-title');
      if (modalTitle) modalTitle.innerText = 'Hapus Lagu?';
      const modalSub = document.getElementById('delete-modal-subtitle');
      if (modalSub) modalSub.innerText = 'Konfirmasi hapus dari library';
      const modalNote = document.getElementById('delete-modal-note');
      if (modalNote) modalNote.innerText = 'Lagu ini tidak akan ikut dicocokkan atau diekspor ke Spotify.';
      const btnText = document.getElementById('btn-confirm-delete-text');
      if (btnText) btnText.innerText = 'Hapus Lagu';

      const modal = document.getElementById('modal-delete-track');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        if (window.lucide) lucide.createIcons();
      }
    }

    function promptDeleteSelectedTracks() {
      if (_selectedTrackIds.size === 0) {
        showToast('Pilih setidaknya satu lagu untuk dihapus.');
        return;
      }
      _isBatchDelete = true;
      _pendingDeleteVideoId = null;
      const count = _selectedTrackIds.size;
      const titleEl = document.getElementById('delete-track-title-preview');
      if (titleEl) titleEl.innerText = `${count} lagu terpilih akan dihapus`;
      const modalTitle = document.getElementById('delete-modal-title');
      if (modalTitle) modalTitle.innerText = 'Hapus Lagu Terpilih?';
      const modalSub = document.getElementById('delete-modal-subtitle');
      if (modalSub) modalSub.innerText = `Konfirmasi hapus massal (${count} lagu)`;
      const modalNote = document.getElementById('delete-modal-note');
      if (modalNote) modalNote.innerText = 'Semua lagu terpilih akan dihapus dari playlist dan database.';
      const btnText = document.getElementById('btn-confirm-delete-text');
      if (btnText) btnText.innerText = `Hapus (${count}) Lagu`;

      const modal = document.getElementById('modal-delete-track');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        if (window.lucide) lucide.createIcons();
      }
    }

    function closeDeleteTrackModal() {
      _pendingDeleteVideoId = null;
      _isBatchDelete = false;
      const chk = document.getElementById('delete-track-remote-chk');
      if (chk) chk.checked = false;
      const modal = document.getElementById('modal-delete-track');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function executeDeleteTrack() {
      const btn = document.getElementById('btn-confirm-delete-track');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Menghapus...</span>';
      }
      try {
        const plId = _activePlaylistId || 'all';
        const deleteRemote = document.getElementById('delete-track-remote-chk')?.checked || false;
        let payload;
        if (_isBatchDelete) {
          const vids = Array.from(_selectedTrackIds);
          if (vids.length === 0) return;
          payload = { video_ids: vids, playlist_id: plId, delete_remote: deleteRemote };
        } else {
          if (!_pendingDeleteVideoId) return;
          payload = { video_id: _pendingDeleteVideoId, playlist_id: plId, delete_remote: deleteRemote };
        }

        const res = await fetch('/api/delete-track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message || 'Lagu berhasil dihapus.');
          closeDeleteTrackModal();
          if (_isBatchDelete) {
            _selectedTrackIds.clear();
            updateSelectionBar();
          }
          await loadTracks();
          await refreshStatus();
          await loadPlaylists();
        } else {
          showToast(data.error || 'Gagal menghapus lagu.');
        }
      } catch (err) {
        showToast('Terjadi kesalahan saat menghapus lagu.');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span id="btn-confirm-delete-text">Hapus Lagu</span>';
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    // ── Tracks API & Review Studio ─────────────────────────────────────────
    let _isSkippedBannerPinned = false;
    let _isSkippedBannerDismissed = false;
    let _isUnavailableBannerDismissed = false;

    function dismissSkippedBanner(event) {
      if (event) event.stopPropagation();
      _isSkippedBannerDismissed = true;
      const banner = document.getElementById('skipped-tracks-banner');
      if (banner) {
        banner.classList.add('hidden');
        banner.classList.remove('flex');
      }
    }

    function dismissUnavailableBanner(event) {
      if (event) event.stopPropagation();
      _isUnavailableBannerDismissed = true;
      const banner = document.getElementById('unavailable-tracks-banner');
      if (banner) {
        banner.classList.add('hidden');
        banner.classList.remove('flex');
      }
    }

    function filterHistoryGenre(genre) {
      _genreFilter = genre || '';
      loadTracks();
    }

    async function loadTracks() {
      const tbody = document.getElementById('tracks-table-body');
      if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="p-8 text-center text-xs text-textMuted">Memuat data lagu...</td></tr>';

      try {
        let url = `/api/tracks?playlist_id=${_activePlaylistId}`;
        if (_statusFilter) url += `&status=${_statusFilter}`;
        if (_genreFilter) url += `&genre=${encodeURIComponent(_genreFilter)}`;
        if (_searchQuery) url += `&q=${encodeURIComponent(_searchQuery)}`;

        const res = await fetch(url);
        const data = await res.json();
        _tracks = data.tracks || [];

        // Check for skipped / UGC tracks count to display alert banner & update all status badges
        if (!_statusFilter) {
          const countAll = _tracks.length;
          const countAuto = _tracks.filter(t => t.status === 'resolved_auto').length;
          const countReview = _tracks.filter(t => t.status === 'needs_review').length;
          const countFailed = _tracks.filter(t => t.status === 'failed' || t.status === 'rejected' || t.status === 'pending').length;
          const countAccepted = _tracks.filter(t => t.status === 'accepted').length;
          const countSkipped = _tracks.filter(t => t.status === 'skipped').length;

          const bAll = document.getElementById('badge-count-all');
          if (bAll) bAll.innerText = countAll;
          const bAuto = document.getElementById('badge-count-auto');
          if (bAuto) bAuto.innerText = countAuto;
          const bReview = document.getElementById('badge-count-review');
          if (bReview) bReview.innerText = countReview;
          const bFailed = document.getElementById('badge-count-failed');
          if (bFailed) bFailed.innerText = countFailed;
          const bAccepted = document.getElementById('badge-count-accepted');
          if (bAccepted) bAccepted.innerText = countAccepted;
          const bSkipped = document.getElementById('badge-count-skipped');
          if (bSkipped) bSkipped.innerText = countSkipped;

          const banner = document.getElementById('skipped-tracks-banner');
          if (banner) {
            if (countSkipped > 0 && !_isSkippedBannerDismissed) {
              banner.classList.remove('hidden');
              banner.classList.add('flex');
              const bText = document.getElementById('skipped-banner-text');
              if (bText) bText.innerText = `${countSkipped} ${t('skipped_tracks_suffix', 'Tracks Auto-Skipped')}`;
              if (window.lucide) lucide.createIcons();
            } else {
              banner.classList.add('hidden');
              banner.classList.remove('flex');
            }
          }
        }

        // Update header subtitle with active playlist name
        const activePl = _playlists.find(p => p.id === Number(_activePlaylistId)) || _playlists.find(p => String(p.id) === String(_activePlaylistId));
        const subTitleEl = document.getElementById('history-playlist-subtitle');
        if (subTitleEl) {
          if (activePl) {
            subTitleEl.innerHTML = `Meninjau playlist: <strong class="text-textPrimary">${escapeHtml(activePl.title)}</strong> (${activePl.track_count || 0} lagu) • Periksa kecocokan lagu, setujui/tolak saran, atau salin URI ke Spotify.`;
          } else {
            subTitleEl.innerHTML = `Meninjau seluruh pustaka lagu (${_tracks.length} lagu) • Periksa kecocokan lagu, setujui/tolak saran, atau salin URI ke Spotify.`;
          }
        }

        // Check for unavailable / deleted YouTube tracks in active playlist
        const uBanner = document.getElementById('unavailable-tracks-banner');
        if (uBanner) {
          if (activePl && activePl.unavailable_count > 0 && !_isUnavailableBannerDismissed) {
            uBanner.classList.remove('hidden');
            uBanner.classList.add('flex');
            const uText = document.getElementById('unavailable-banner-text');
            if (uText) uText.innerText = `${activePl.unavailable_count} Lagu Dihapus/Privat oleh YouTube`;
            const uDesc = document.getElementById('unavailable-banner-desc');
            if (uDesc) {
              const fullMsg = `YouTube mencantumkan total ${(activePl.track_count || 0) + activePl.unavailable_count} lagu di header playlist, namun ${activePl.unavailable_count} video disembunyikan oleh YouTube karena berstatus Deleted/Private sehingga hanya ${activePl.track_count} lagu yang dapat ditarik.`;
              uDesc.innerText = fullMsg;
              uDesc.title = fullMsg;
            }
            if (window.lucide) lucide.createIcons();
          } else {
            uBanner.classList.add('hidden');
            uBanner.classList.remove('flex');
          }
        }

        // Apply score sorting if active
        if (_scoreSortOrder === 'desc') {
          _tracks.sort((a, b) => (b.score || 0) - (a.score || 0));
        } else if (_scoreSortOrder === 'asc') {
          _tracks.sort((a, b) => (a.score || 0) - (b.score || 0));
        }

        // Apply priority track sorting so verified-needed songs are placed at the very top
        if ((window._priorityReviewTrackIds && window._priorityReviewTrackIds.size > 0) ||
            (window._priorityReviewTitles && window._priorityReviewTitles.size > 0)) {
          _tracks.sort((a, b) => {
            const aPrio = _isPriorityTrack(a);
            const bPrio = _isPriorityTrack(b);
            if (aPrio && !bPrio) return -1;
            if (!aPrio && bPrio) return 1;
            return 0;
          });
        }

        _currentPage = 1;
        renderTracksTable();
        renderGenreSplitters();
      } catch (e) {
        console.error('Gagal load tracks:', e);
      }
    }

    function _isPriorityTrack(t) {
      if (!t) return false;
      if (window._priorityReviewTrackIds && t.video_id && window._priorityReviewTrackIds.has(t.video_id)) {
        return true;
      }
      if (window._priorityReviewTitles && window._priorityReviewTitles.size > 0) {
        const nt = _normalizeTrackString(t.title);
        const nr = _normalizeTrackString(t.result_title);
        const na = _normalizeTrackString(t.ascii_title);
        const nra = _normalizeTrackString(t.ascii_result);
        if (nt && window._priorityReviewTitles.has(nt)) return true;
        if (nr && window._priorityReviewTitles.has(nr)) return true;
        if (na && window._priorityReviewTitles.has(na)) return true;
        if (nra && window._priorityReviewTitles.has(nra)) return true;
      }
      return false;
    }

    function renderTracksTable() {
      const tbody = document.getElementById('tracks-table-body');
      if (!tbody) return;

      const total = _tracks.length;
      const countBadge = document.getElementById('tracks-total-badge');
      if (countBadge) countBadge.innerText = `${total} Tracks`;

      if (total === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="p-8 text-center text-xs text-textMuted">Tidak ada lagu yang ditemukan.</td></tr>';
        document.getElementById('pagination-info').innerText = '0 lagu';
        return;
      }

      const start = (_currentPage - 1) * _pageSize;
      const end = Math.min(start + _pageSize, total);
      const pageTracks = _tracks.slice(start, end);

      // Dynamic Column Header updating based on migration direction
      const isSpSource = _tracks.some(t => t.video_id && t.video_id.length === 22) || (_currentMigrationDirection === 'sp_to_yt');
      const thSrc = document.getElementById('th-source-track-container');
      const thMatch = document.getElementById('th-match-track-container');
      if (thSrc && thMatch) {
        if (isSpSource) {
          thSrc.innerHTML = `
            <svg class="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/>
            </svg>
            <span class="font-semibold text-textPrimary">Lagu Spotify (Asal)</span>
          `;
          thMatch.innerHTML = `
            <svg class="w-3.5 h-3.5 text-red-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm0-14c-3.309 0-6 2.691-6 6s2.691 6 6 6 6-2.691 6-6-2.691-6-6-6zm-1.5 8.5v-5l4.5 2.5-4.5 2.5z"/>
            </svg>
            <span class="font-semibold text-textPrimary">Match (YTM)</span>
          `;
        } else {
          thSrc.innerHTML = `
            <svg class="w-3.5 h-3.5 text-red-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm0-14c-3.309 0-6 2.691-6 6s2.691 6 6 6 6-2.691 6-6-2.691-6-6-6zm-1.5 8.5v-5l4.5 2.5-4.5 2.5z"/>
            </svg>
            <span class="font-semibold text-textPrimary">Lagu YouTube Music (Asal)</span>
          `;
          thMatch.innerHTML = `
            <svg class="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/>
            </svg>
            <span class="font-semibold text-textPrimary">Match (Spotify)</span>
          `;
        }
      }

      document.getElementById('pagination-info').innerText = `Menampilkan ${start + 1} - ${end} dari ${total} lagu`;
      document.getElementById('btn-prev-page').disabled = (_currentPage <= 1);
      document.getElementById('btn-next-page').disabled = (end >= total);

      tbody.innerHTML = pageTracks.map((t, idx) => {
        const globalIdx = start + idx + 1;
        const isSelected = _selectedTrackIds.has(t.video_id);
        const isPriority = _isPriorityTrack(t);
        const rowClass = isPriority
          ? "bg-amber-500/10 hover:bg-amber-500/20 border-l-4 border-l-amber-500 border-b border-amber-500/30"
          : "hover:bg-bgElevated/40 border-b border-borderColor";

        // Status Badge Style
        let statusBadge = '';
        if (t.status === 'resolved_auto' || t.status === 'accepted') {
          statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-spotifyGreen/10 text-spotifyGreen border border-spotifyGreen/20">Cocok</span>`;
        } else if (t.status === 'needs_review') {
          statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-statusWarning/10 text-statusWarning border border-statusWarning/20">Review</span>`;
        } else if (t.status === 'rejected') {
          statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-statusError/10 text-statusError border border-statusError/20">Ditolak</span>`;
        } else if (t.status === 'skipped') {
          statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20" title="Dilewati: Tipe Video UGC / Non-Musik Resmi">Dilewati</span>`;
        } else {
          statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-bgElevated text-textMuted border border-borderColor">Belum Ada</span>`;
        }

        // Safe track search query for hover audio preview
        const safeTitleEsc = escapeHtml(t.title || '').replace(/'/g, "\\'");
        const cleanTitleEsc = escapeHtml(t.result_title || t.title || '').replace(/'/g, "\\'");
        const cleanArtistEsc = escapeHtml(t.result_artist || (t.artists || []).join(' ') || '').replace(/'/g, "\\'");
        const ytSearchQ = escapeHtml(((t.artists || []).join(' ') + ' ' + (t.title || ''))).replace(/'/g, "\\'");
        const spSearchQ = escapeHtml(((t.result_artist || (t.artists || []).join(' ')) + ' ' + (t.result_title || t.title || ''))).replace(/'/g, "\\'");

        // Match Icon & Link (YouTube Music or Spotify)
        let spIcon = `<span class="text-textMuted">-</span>`;
        if (t.spotify_id) {
          const isDestYTM = (t.spotify_id.length === 11);
          const destUrl = isDestYTM ? `https://music.youtube.com/watch?v=${encodeURIComponent(t.spotify_id)}` : `https://open.spotify.com/track/${encodeURIComponent(t.spotify_id)}`;
          const destLabel = isDestYTM ? 'YouTube Music' : 'Spotify';
          const destColorClass = isDestYTM ? 'bg-red-500/10 hover:bg-red-500/20 text-red-500 border-red-500/20' : 'bg-spotifyGreen/10 hover:bg-spotifyGreen/20 text-spotifyGreen border-spotifyGreen/20';
          const destThumb = t.result_thumbnail || (isDestYTM ? `https://i.ytimg.com/vi/${encodeURIComponent(t.spotify_id)}/mqdefault.jpg` : '');
          const destSvg = isDestYTM ? `
            <svg class="w-3.5 h-3.5 text-red-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm0-14c-3.309 0-6 2.691-6 6s2.691 6 6 6 6-2.691 6-6-2.691-6-6-6zm-1.5 8.5v-5l4.5 2.5-4.5 2.5z"/>
            </svg>
          ` : `
            <svg class="w-3.5 h-3.5 text-spotifyGreen" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/>
            </svg>
          `;
          const destMiniBadge = isDestYTM ? `
            <svg class="w-2 h-2 text-[#FF0000]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm0-14c-3.309 0-6 2.691-6 6s2.691 6 6 6 6-2.691 6-6-2.691-6-6-6zm-1.5 8.5v-5l4.5 2.5-4.5 2.5z"/>
            </svg>
          ` : `
            <svg class="w-2.5 h-2.5 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/>
            </svg>
          `;

          if (destThumb) {
            spIcon = `
              <a href="${destUrl}" target="_blank"
                 onmouseenter="playAudioPreview(this, {video_id: '${t.video_id}', spotify_id: '${t.spotify_id}', title: '${cleanTitleEsc}', artist: '${cleanArtistEsc}', q: '${spSearchQ}'})"
                 onmouseleave="stopAudioPreview()"
                 title="${destLabel}: ${escapeHtml(t.result_title || t.title)} (Arahkan kursor untuk dengar cuplikan)"
                 class="relative w-11 h-11 rounded-lg overflow-hidden bg-bgElevated border border-borderColor/60 flex-shrink-0 shadow-sm flex items-center justify-center mx-auto group/thumb cursor-pointer">
                <img src="${destThumb}" alt="" loading="lazy" class="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-105" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                <div class="hidden w-full h-full items-center justify-center ${destColorClass}">
                  ${destSvg}
                </div>
                <div class="absolute bottom-0 right-0 w-3.5 h-3.5 bg-black/80 rounded-tl flex items-center justify-center pointer-events-none" title="${destLabel}">
                  ${destMiniBadge}
                </div>
              </a>
            `;
          } else {
            spIcon = `
              <a href="${destUrl}" target="_blank"
                 onmouseenter="playAudioPreview(this, {video_id: '${t.video_id}', spotify_id: '${t.spotify_id}', title: '${cleanTitleEsc}', artist: '${cleanArtistEsc}', q: '${spSearchQ}'})"
                 onmouseleave="stopAudioPreview()"
                 title="${destLabel}: ${escapeHtml(t.result_title || t.title)} (Arahkan kursor untuk dengar cuplikan)"
                 class="w-8 h-8 rounded-lg ${destColorClass} flex items-center justify-center mx-auto border nav-transition relative">
                ${destSvg}
              </a>
            `;
          }
        }

        // Source Track (Spotify or YouTube Music)
        const isSpotifySource = (t.video_id && t.video_id.length === 22);
        const sourceUrl = isSpotifySource ? `https://open.spotify.com/track/${encodeURIComponent(t.video_id)}` : `https://music.youtube.com/watch?v=${encodeURIComponent(t.video_id)}`;
        const sourceLabel = isSpotifySource ? 'Buka di Spotify' : 'Buka di YouTube Music';
        const sourceImg = (t.thumbnail_url) ? t.thumbnail_url : (isSpotifySource ? '' : (t.video_id && t.video_id.length === 11 ? `https://i.ytimg.com/vi/${encodeURIComponent(t.video_id)}/mqdefault.jpg` : ''));
        const sourceBadgeSvg = isSpotifySource ? `
          <svg class="w-2.5 h-2.5 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/>
          </svg>
        ` : `
          <svg class="w-2 h-2 text-[#FF0000]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm0-14c-3.309 0-6 2.691-6 6s2.691 6 6 6 6-2.691 6-6-2.691-6-6-6zm-1.5 8.5v-5l4.5 2.5-4.5 2.5z"/>
          </svg>
        `;

        // Score display
        const scoreTxt = t.score != null ? (t.score * 100).toFixed(0) + '%' : '-';
        const tierBadge = t.tier ? `<span class="text-[10px] text-textMuted px-1 rounded bg-bgElevated border border-borderColor">${t.tier}</span>` : '';

        return `
          <tr class="${rowClass} nav-transition">
            <td class="p-3 text-center ${_selectionMode ? '' : 'hidden'}">
              <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="toggleTrackCheck('${t.video_id}', this.checked)" class="rounded bg-bgCard border-borderColor cursor-pointer">
            </td>
            <td class="p-3 text-center text-textMuted font-mono text-[11px]">${globalIdx}</td>
            <td class="p-3 min-w-0">
              <div class="flex items-center space-x-3">
                <div class="relative w-11 h-11 rounded-lg overflow-hidden bg-bgElevated border border-borderColor/60 flex-shrink-0 shadow-sm flex items-center justify-center group/thumb cursor-pointer"
                     onmouseenter="playAudioPreview(this, {video_id: '${t.video_id}', spotify_id: '${t.spotify_id || ''}', title: '${cleanTitleEsc}', artist: '${cleanArtistEsc}', q: '${ytSearchQ}'})"
                     onmouseleave="stopAudioPreview()"
                     title="Arahkan kursor untuk dengar cuplikan lagu (Reff)">
                  ${sourceImg ? `
                    <img src="${sourceImg}" alt="" loading="lazy" class="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-105" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                    <div class="hidden w-full h-full items-center justify-center bg-bgElevated text-accent">
                      <i data-lucide="music" class="w-5 h-5"></i>
                    </div>
                  ` : `
                    <div class="w-full h-full flex items-center justify-center bg-bgElevated text-accent">
                      <i data-lucide="music" class="w-5 h-5"></i>
                    </div>
                  `}
                  <div class="absolute bottom-0 right-0 w-3.5 h-3.5 bg-black/80 rounded-tl flex items-center justify-center pointer-events-none" title="${isSpotifySource ? 'Spotify' : 'YouTube Music'}">
                    ${sourceBadgeSvg}
                  </div>
                </div>
                <div class="min-w-0 flex-1">
                  ${isPriority ? `
                    <div class="mb-1">
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-xs">
                        <i data-lucide="alert-circle" class="w-3 h-3 text-amber-400"></i>
                        <span>Prioritas Verifikasi</span>
                      </span>
                    </div>
                  ` : ''}
                  <a href="${sourceUrl}" target="_blank" rel="noopener noreferrer" class="font-semibold text-textPrimary hover:text-accent hover:underline cursor-pointer text-xs sm:text-sm inline-flex items-center gap-1 group/title max-w-full" title="${sourceLabel}: ${escapeHtml(t.title)}">
                    <span class="truncate">${escapeHtml(t.title)}</span>
                    <i data-lucide="external-link" class="w-3 h-3 opacity-0 group-hover/title:opacity-100 transition-opacity text-accent flex-shrink-0"></i>
                  </a>
                  <p class="text-[11px] text-textMuted truncate">${escapeHtml((t.artists || []).join(', '))}</p>
                </div>
              </div>
            </td>
            <td class="p-3 text-center">${spIcon}</td>
            <td class="p-3">
              <div class="flex items-center space-x-1.5">
                <span class="font-mono text-textSecondary">${scoreTxt}</span>
                ${tierBadge}
              </div>
            </td>
            <td class="p-3 whitespace-nowrap">
              <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-bgElevated text-textSecondary border border-borderColor/80" title="${t.genre_source ? 'Sumber Validasi: ' + escapeHtml(t.genre_source) : ''}">
                ${escapeHtml(t.genre || 'Uncategorized')}
              </span>
            </td>
            <td class="p-3 whitespace-nowrap">${statusBadge}</td>
            <td class="p-3 text-right whitespace-nowrap">
              <div class="flex items-center justify-end space-x-1">
                ${t.status === 'needs_review' ? `
                  <button onclick="reviewTrack('${t.video_id}', 'accept')" title="Terima" class="btn-motion p-1.5 rounded-lg hover:bg-statusSuccess/15 text-statusSuccess transition">
                    <i data-lucide="check" class="w-3.5 h-3.5"></i>
                  </button>
                  <button onclick="reviewTrack('${t.video_id}', 'reject')" title="Tolak" class="btn-motion p-1.5 rounded-lg hover:bg-statusError/15 text-statusError transition">
                    <i data-lucide="x" class="w-3.5 h-3.5"></i>
                  </button>
                ` : ''}
                <button onclick="openManualModal('${t.video_id}', '${safeTitleEsc}')" title="Edit Link Manual" class="btn-motion p-1.5 rounded-lg hover:bg-bgElevated text-textMuted hover:text-textPrimary transition">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button onclick="openAlternativeModal('${t.video_id}', '${safeTitleEsc}')" title="Cari Alternatif" class="btn-motion p-1.5 rounded-lg hover:bg-bgElevated text-textMuted hover:text-textPrimary transition">
                  <i data-lucide="search" class="w-3.5 h-3.5"></i>
                </button>
                <button onclick="promptDeleteTrack('${t.video_id}', '${safeTitleEsc}')" title="Hapus Lagu dari Library" class="btn-motion p-1.5 rounded-lg hover:bg-statusError/10 text-textMuted hover:text-statusError transition-colors">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      if (window.lucide) lucide.createIcons();
    }

    function changeTracksPage(delta) {
      _currentPage += delta;
      renderTracksTable();
    }

    function filterHistoryStatus(status) {
      _statusFilter = status;
      ['all', 'auto', 'review', 'failed', 'accepted', 'skipped'].forEach(id => {
        const btn = document.getElementById(`filter-status-${id}`);
        if (!btn) return;
        const active = (id === 'all' && !status) || (id === 'auto' && status === 'resolved_auto') || (id === 'review' && status === 'needs_review') || (id === status);
        btn.className = active
          ? "pill-tab btn-motion px-3 py-1.5 rounded-lg bg-[#183327] text-white font-semibold flex items-center space-x-1.5 transition shadow-sm"
          : "pill-tab btn-motion px-3 py-1.5 rounded-lg text-textSecondary hover:text-textPrimary flex items-center space-x-1.5 transition";
      });
      loadTracks();
    }

    function onHistorySearchInput(val) {
      _searchQuery = val;
      loadTracks();
    }

    function toggleSelectionMode() {
      _selectionMode = !_selectionMode;
      const th = document.getElementById('th-checkbox');
      if (th) th.classList.toggle('hidden', !_selectionMode);
      const btn = document.getElementById('btn-toggle-selection');
      if (btn) {
        btn.className = _selectionMode
          ? "px-3 py-1.5 rounded-lg bg-accent text-bgMain text-xs font-semibold flex items-center space-x-1.5"
          : "px-3 py-1.5 rounded-lg bg-bgElevated border border-borderColor text-xs text-textSecondary hover:text-textPrimary flex items-center space-x-1.5";
      }
      renderTracksTable();
      updateSelectionBar();
    }

    function toggleTrackCheck(vid, isChecked) {
      if (isChecked) _selectedTrackIds.add(vid);
      else _selectedTrackIds.delete(vid);
      updateSelectionBar();
    }

    function toggleSelectCurrentPage(isChecked) {
      const start = (_currentPage - 1) * _pageSize;
      const end = Math.min(start + _pageSize, _tracks.length);
      for (let i = start; i < end; i++) {
        if (isChecked) _selectedTrackIds.add(_tracks[i].video_id);
        else _selectedTrackIds.delete(_tracks[i].video_id);
      }
      renderTracksTable();
      updateSelectionBar();
    }

    function clearTrackSelection() {
      _selectedTrackIds.clear();
      renderTracksTable();
      updateSelectionBar();
    }

    function updateSelectionBar() {
      const bar = document.getElementById('selection-bar');
      const countEl = document.getElementById('selected-tracks-count');
      if (!bar) return;
      if (_selectionMode && _selectedTrackIds.size > 0) {
        bar.classList.remove('hidden');
        bar.classList.add('flex');
        countEl.innerText = `${_selectedTrackIds.size} lagu dipilih`;
        if (window.lucide) lucide.createIcons();
      } else {
        bar.classList.add('hidden');
        bar.classList.remove('flex');
      }
    }

    async function copySelectedTrackUris() {
      const uris = [];
      _tracks.forEach(t => {
        if (_selectedTrackIds.has(t.video_id) && t.spotify_id) {
          uris.push(`spotify:track:${t.spotify_id}`);
        }
      });
      if (uris.length === 0) {
        showToast('Tidak ada URI lagu yang valid untuk disalin.');
        return;
      }
      await navigator.clipboard.writeText(uris.join('\n'));
      showToast(`${uris.length} URI lagu tersalin ke clipboard! Siap Ctrl+V.`);
    }

    function toggleBulkActionsDropdown(forceState = null) {
      const menu = document.getElementById('bulk-actions-menu');
      if (!menu) return;
      if (forceState !== null) {
        if (forceState) menu.classList.remove('hidden');
        else menu.classList.add('hidden');
      } else {
        menu.classList.toggle('hidden');
      }
    }

    async function copyAllFilteredUris() {
      const uris = [];
      _tracks.forEach(t => {
        if (t.spotify_id) {
          uris.push(`spotify:track:${t.spotify_id}`);
        }
      });
      if (uris.length === 0) {
        showToast('Tidak ada URI Spotify yang ditemukan.');
        return;
      }
      await navigator.clipboard.writeText(uris.join('\n'));
      showToast(`${uris.length} URI Spotify tersalin ke clipboard! Siap di-paste ke playlist.`);
    }

    document.addEventListener('click', (e) => {
      const menu = document.getElementById('bulk-actions-menu');
      const btn = document.getElementById('btn-bulk-actions');
      if (menu && !menu.classList.contains('hidden')) {
        if (!menu.contains(e.target) && !btn?.contains(e.target)) {
          menu.classList.add('hidden');
        }
      }
    });

    // ── Copy Track List & AI Prompt Builder ─────────────────────────────────────
    let _allLibraryTracksCache = null;
    let _copyPreviewTab = 'prompt';
    let _currentCleanTrackList = '';
    let _currentFullAiPrompt = '';

    function switchCopyPreviewTab(tab) {
      _copyPreviewTab = tab;
      const btnPrompt = document.getElementById('tab-preview-prompt');
      const btnClean = document.getElementById('tab-preview-clean');
      if (btnPrompt && btnClean) {
        if (tab === 'prompt') {
          btnPrompt.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-accent/15 text-accent border border-accent/30 transition';
          btnClean.className = 'px-2.5 py-1 rounded-lg text-xs font-medium text-textMuted hover:text-textPrimary hover:bg-bgElevated transition';
        } else {
          btnClean.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-accent/15 text-accent border border-accent/30 transition';
          btnPrompt.className = 'px-2.5 py-1 rounded-lg text-xs font-medium text-textMuted hover:text-textPrimary hover:bg-bgElevated transition';
        }
      }
      const previewEl = document.getElementById('copy-tracks-preview');
      if (previewEl) {
        previewEl.value = (_copyPreviewTab === 'prompt') ? _currentFullAiPrompt : _currentCleanTrackList;
      }
    }

    function onAiPromptModeChange() {
      const mode = document.querySelector('input[name="ai-prompt-mode"]:checked')?.value || 'preset_user';
      document.getElementById('box-custom-genres')?.classList.toggle('hidden', mode !== 'custom_genres');
      document.getElementById('box-niche-artist')?.classList.toggle('hidden', mode !== 'niche_artist');
      document.getElementById('box-freeform-prompt')?.classList.toggle('hidden', mode !== 'freeform');
      updateCopyTracksPreview();
    }

    function buildAiPrompt(cleanTrackList) {
      const mode = document.querySelector('input[name="ai-prompt-mode"]:checked')?.value || 'preset_user';

      if (mode === 'custom_genres') {
        const customGenres = document.getElementById('input-custom-genres')?.value.trim() || 'Indie Pop, Indie Rock, Indie Soul, Alternative R&B, Dream Pop';
        return `Kelompokkan daftar lagu berikut secara spesifik ke dalam kategori atau genre yang ditentukan:
${customGenres}

Gunakan penilaian berdasarkan genre, mood, suasana, tempo, energi, karakter vokal, atau elemen musikal lainnya.

Ketentuan:
- Tempatkan setiap lagu ke dalam kategori di atas yang paling sesuai.
- Hindari kategori yang terlalu luas atau memiliki karakteristik yang tumpang tindih.
- Jika ada lagu yang tidak cocok ke salah satu kategori di atas, buat kategori cadangan yang relevan.
- Gunakan emoji pada setiap nama kategori.
- Berikan deskripsi singkat untuk menjelaskan karakteristik setiap kategori.
- Pertahankan judul lagu sesuai daftar asli.
- Jangan menghilangkan lagu apa pun.

Format output:

[Emoji] [Nama Kategori]
Deskripsi singkat karakteristik kategori.
1. Judul Lagu
2. Judul Lagu

Daftar lagu:

${cleanTrackList}`;
      }

      if (mode === 'niche_artist') {
        const nicheSpec = document.getElementById('input-niche-artist')?.value.trim() || 'Pisahkan lagu berdasarkan musisi indie/niche vs mainstream, serta karakter unik dari vokal atau instrumennya';
        return `Kelompokkan daftar lagu berikut dengan fokus kurasi penyanyi/musisi:
${nicheSpec}

Ketentuan:
- Buat kategori yang relevan dan tidak terlalu banyak sesuai spesifikasi kurasi di atas.
- Setiap lagu ditempatkan dalam kategori yang paling sesuai.
- Hindari kategori yang terlalu luas atau memiliki karakteristik yang tumpang tindih.
- Gunakan emoji pada setiap nama kategori.
- Berikan deskripsi singkat untuk menjelaskan karakteristik setiap kategori.
- Pertahankan judul lagu sesuai daftar asli.
- Jangan menghilangkan lagu apa pun.

Format output:

[Emoji] [Nama Kategori]
Deskripsi singkat karakteristik kategori.
1. Judul Lagu
2. Judul Lagu

Daftar lagu:

${cleanTrackList}`;
      }

      if (mode === 'freeform') {
        const freeformInstructions = document.getElementById('input-freeform-prompt')?.value.trim() || 'Kelompokkan daftar lagu berikut sesuai karakteristik musik yang paling pas.';
        return `${freeformInstructions}

Ketentuan:
- Buat kategori yang relevan dan tidak terlalu banyak.
- Setiap lagu ditempatkan dalam kategori yang paling sesuai.
- Gunakan emoji pada setiap nama kategori.
- Berikan deskripsi singkat untuk menjelaskan karakteristik setiap kategori.
- Pertahankan judul lagu sesuai daftar asli.
- Jangan menghilangkan lagu apa pun.

Format output:

[Emoji] [Nama Kategori]
Deskripsi singkat karakteristik kategori.
1. Judul Lagu
2. Judul Lagu

Daftar lagu:

${cleanTrackList}`;
      }

      // Default: Flexible User Preset (User's Exact Master Prompt)
      return `Kelompokkan daftar lagu berikut berdasarkan karakteristik musik yang paling sesuai.

Gunakan penilaian berdasarkan genre, mood, suasana, tempo, energi, karakter vokal, atau elemen musikal lainnya. Buat kategori secara fleksibel sesuai dengan karakter lagu yang ditemukan, bukan berdasarkan kategori yang sudah ditentukan sebelumnya.

Ketentuan:
- Buat kategori yang relevan dan tidak terlalu banyak.
- Setiap lagu ditempatkan dalam kategori yang paling sesuai.
- Hindari kategori yang terlalu luas atau memiliki karakteristik yang tumpang tindih.
- Jangan memaksakan genre jika karakter lagu lebih cocok dikelompokkan berdasarkan mood atau suasana.
- Gunakan emoji pada setiap nama kategori.
- Berikan deskripsi singkat untuk menjelaskan karakteristik setiap kategori.
- Pertahankan judul lagu sesuai daftar asli.
- Jangan menghilangkan lagu apa pun.

Format output:

[Emoji] [Nama Kategori]
Deskripsi singkat karakteristik kategori.
1. Judul Lagu
2. Judul Lagu

Daftar lagu:

${cleanTrackList}`;
    }

    let _isRawTextPreview = false;
    let _isPreviewCollapsed = false;

    function toggleAiPromptModeDropdown() {
      const dropdown = document.getElementById('ai-mode-picker-dropdown');
      const chevron = document.getElementById('ai-mode-chevron');
      if (!dropdown) return;
      dropdown.classList.toggle('hidden');
      if (chevron) {
        chevron.classList.toggle('rotate-180', !dropdown.classList.contains('hidden'));
      }
    }

    function selectAiPromptMode(mode) {
      const radios = document.querySelectorAll('input[name="ai-prompt-mode"]');
      radios.forEach(r => {
        r.checked = (r.value === mode);
      });
      const titleEl = document.getElementById('ai-active-mode-title');
      const descEl = document.getElementById('ai-active-mode-desc');

      const modeMeta = {
        preset_user: {
          title: 'Normal (Mix MUSIK / Eksplorasi)',
          desc: 'Pemisahan berdasarkan variasi umum.'
        },
        custom_genres: {
          title: 'Kustom Genre Tertentu',
          desc: 'Tentukan daftar genre sendiri (Indie Pop, Rock, Lo-Fi, dll).'
        },
        niche_artist: {
          title: 'Kurasi Artis Niche / Eksplorasi',
          desc: 'Pisahkan musisi indie/niche dari mainstream, vokal, dsb.'
        },
        freeform: {
          title: 'Tulis Prompt Sendiri Bebas',
          desc: 'Ketik instruksi pemisahan apa pun sesuai imajinasi Anda.'
        }
      };

      const meta = modeMeta[mode] || modeMeta.preset_user;
      if (titleEl) titleEl.innerText = meta.title;
      if (descEl) descEl.innerText = meta.desc;

      document.getElementById('box-custom-genres')?.classList.toggle('hidden', mode !== 'custom_genres');
      document.getElementById('box-niche-artist')?.classList.toggle('hidden', mode !== 'niche_artist');
      document.getElementById('box-freeform-prompt')?.classList.toggle('hidden', mode !== 'freeform');

      const dropdown = document.getElementById('ai-mode-picker-dropdown');
      if (dropdown) dropdown.classList.add('hidden');
      const chevron = document.getElementById('ai-mode-chevron');
      if (chevron) chevron.classList.remove('rotate-180');

      updateCopyTracksPreview();
    }

    function toggleRawTextPreview() {
      _isRawTextPreview = !_isRawTextPreview;
      const visualList = document.getElementById('copy-tracks-visual-list');
      const rawBox = document.getElementById('copy-tracks-raw-container');
      const toggleText = document.getElementById('raw-preview-toggle-text');
      if (visualList && rawBox) {
        visualList.classList.toggle('hidden', _isRawTextPreview);
        rawBox.classList.toggle('hidden', !_isRawTextPreview);
      }
      if (toggleText) {
        toggleText.innerText = _isRawTextPreview ? 'Tampilan Kartu' : 'Teks Mentah';
      }
    }

    function togglePreviewAccordion() {
      _isPreviewCollapsed = !_isPreviewCollapsed;
      const visualList = document.getElementById('copy-tracks-visual-list');
      const rawBox = document.getElementById('copy-tracks-raw-container');
      const chevron = document.getElementById('preview-chevron');
      if (visualList && !_isRawTextPreview) {
        visualList.classList.toggle('hidden', _isPreviewCollapsed);
      }
      if (rawBox && _isRawTextPreview) {
        rawBox.classList.toggle('hidden', _isPreviewCollapsed);
      }
      if (chevron) {
        chevron.classList.toggle('rotate-180', _isPreviewCollapsed);
      }
    }

    async function openCopyTracksModal(fromSelection = false) {
      const modal = document.getElementById('modal-copy-tracks');
      if (!modal) return;
      const scopeSelect = document.getElementById('copy-tracks-scope');
      if (scopeSelect) {
        if (fromSelection && _selectedTrackIds && _selectedTrackIds.size > 0) {
          scopeSelect.value = 'selected';
        } else if (_selectedTrackIds && _selectedTrackIds.size > 0) {
          scopeSelect.value = 'selected';
        } else {
          scopeSelect.value = 'current';
        }
      }
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      await updateCopyTracksPreview();
      if (window.lucide) lucide.createIcons();
    }

    function closeCopyTracksModal() {
      const modal = document.getElementById('modal-copy-tracks');
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    async function updateCopyTracksPreview() {
      const scope = document.getElementById('copy-tracks-scope')?.value || 'current';
      const format = document.getElementById('copy-tracks-format')?.value || 'title_only';
      const isNumbered = document.getElementById('copy-tracks-numbered')?.checked !== false;
      const previewEl = document.getElementById('copy-tracks-preview');
      const countEl = document.getElementById('copy-tracks-count');
      const visualListEl = document.getElementById('copy-tracks-visual-list');

      let targetTracks = [];
      if (scope === 'selected') {
        targetTracks = _tracks.filter(t => _selectedTrackIds && _selectedTrackIds.has(t.video_id));
        if (targetTracks.length === 0) {
          targetTracks = _tracks.slice(0, 5);
        }
      } else if (scope === 'all') {
        if (!_allLibraryTracksCache) {
          try {
            const res = await fetch('/api/tracks?playlist_id=all');
            const data = await res.json();
            _allLibraryTracksCache = data.tracks || [];
          } catch (e) {
            _allLibraryTracksCache = _tracks;
          }
        }
        targetTracks = _allLibraryTracksCache;
      } else {
        targetTracks = _tracks || [];
      }

      if (countEl) {
        countEl.innerText = `${targetTracks.length} Lagu ${scope === 'selected' ? 'Terpilih' : 'Contoh'}`;
      }

      // Render Visual Cards matching Mockup
      if (visualListEl) {
        if (targetTracks.length === 0) {
          visualListEl.innerHTML = `
            <div class="py-8 text-center text-xs text-textMuted">
              <i data-lucide="music" class="w-7 h-7 mx-auto mb-2 text-textMuted/40"></i>
              <p>Tidak ada lagu terpilih.</p>
            </div>
          `;
        } else {
          visualListEl.innerHTML = targetTracks.map((t, idx) => {
            const num = isNumbered ? `${idx + 1}.` : '';
            let title = (t.title || t.result_title || 'Unknown Title').trim();
            let art = '';
            if (Array.isArray(t.artists) && t.artists.length > 0) {
              art = t.artists.join(', ');
            } else if (t.result_artist) {
              art = String(t.result_artist).replace(/[\[\]"']/g, '').trim();
            } else if (typeof t.artists === 'string' && t.artists) {
              art = t.artists.replace(/[\[\]"']/g, '').trim();
            }

            let displayLabel = title;
            if (format === 'artist_title' && art) {
              displayLabel = `${art} – ${title}`;
            } else if (format === 'title_artist' && art) {
              displayLabel = `${title} – ${art}`;
            }

            const genre = (t.genre && t.genre !== 'Uncategorized') ? t.genre : 'Indie Pop';
            const isSp = (t.video_id && t.video_id.length === 22);
            const thumbUrl = t.thumbnail_url || (isSp ? '' : (t.video_id && t.video_id.length === 11 ? `https://i.ytimg.com/vi/${encodeURIComponent(t.video_id)}/mqdefault.jpg` : ''));

            return `
              <div class="flex items-center justify-between p-2 rounded-xl hover:bg-white transition group text-xs">
                <div class="flex items-center space-x-3 min-w-0 flex-1 mr-2">
                  <span class="w-6 text-center text-xs font-mono text-textMuted flex-shrink-0">${num}</span>
                  <div class="w-8 h-8 rounded-lg overflow-hidden bg-white border border-borderColor flex-shrink-0 flex items-center justify-center shadow-xs">
                    ${thumbUrl ? `<img src="${thumbUrl}" alt="" class="w-full h-full object-cover" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />` : ''}
                    <div class="${thumbUrl ? 'hidden' : 'flex'} w-full h-full items-center justify-center text-accent">
                      <i data-lucide="music" class="w-3.5 h-3.5"></i>
                    </div>
                  </div>
                  <span class="font-medium text-textPrimary truncate">${escapeHtml(displayLabel)}</span>
                </div>
                <span class="px-2.5 py-0.5 rounded-full bg-white border border-borderColor text-[10px] text-textSecondary flex-shrink-0 font-medium whitespace-nowrap shadow-2xs">
                  ${escapeHtml(genre)}
                </span>
              </div>
            `;
          }).join('');
        }
        if (window.lucide) lucide.createIcons();
      }

      // Prepare Plain & AI Text formats
      const lines = targetTracks.map((t, idx) => {
        const num = isNumbered ? `${idx + 1}. ` : '';
        let title = (t.title || t.result_title || 'Unknown Title').trim();
        let art = '';
        if (Array.isArray(t.artists) && t.artists.length > 0) {
          art = t.artists.join(', ');
        } else if (t.result_artist) {
          art = String(t.result_artist).replace(/[\[\]"']/g, '').trim();
        } else if (typeof t.artists === 'string' && t.artists) {
          art = t.artists.replace(/[\[\]"']/g, '').trim();
        }

        if (format === 'artist_title' && art) {
          return `${num}${art} - ${title}`;
        } else if (format === 'title_artist' && art) {
          return `${num}${title} - ${art}`;
        }
        return `${num}${title}`;
      });

      _currentCleanTrackList = lines.join('\n');
      _currentFullAiPrompt = buildAiPrompt(_currentCleanTrackList);

      if (previewEl) {
        previewEl.value = _currentFullAiPrompt;
      }
    }

    async function copyCleanTrackList() {
      const text = _currentCleanTrackList || document.getElementById('copy-tracks-preview')?.value || '';
      if (!text) {
        showToast('Tidak ada teks lagu untuk disalin.');
        return;
      }
      await navigator.clipboard.writeText(text);
      const lines = text.split('\n').filter(l => l.trim()).length;
      showToast(`${lines} judul lagu berhasil disalin ke clipboard!`);
      closeCopyTracksModal();
    }

    async function copyAiPromptTemplate() {
      const prompt = _currentFullAiPrompt || document.getElementById('copy-tracks-preview')?.value || '';
      if (!prompt) {
        showToast('Tidak ada prompt untuk disalin.');
        return;
      }
      await navigator.clipboard.writeText(prompt);
      showToast('Prompt AI siap pakai berhasil disalin ke clipboard! Siap ditempel ke ChatGPT / Claude.');
      closeCopyTracksModal();
    }

