    // ── Playlists API & Rendering ──────────────────────────────────────────
    async function loadPlaylists() {
      try {
        const res = await fetch('/api/playlists');
        const data = await res.json();
        _playlists = data.playlists || [];
        _libraryGenres = (data.library && data.library.genres) || [];

        const elPls = document.getElementById('stat-total-playlists');
        if (elPls) elPls.innerText = _playlists.length;
        const navPlBadge = document.getElementById('nav-badge-playlists');
        if (navPlBadge) navPlBadge.innerText = _playlists.length;

        // Hero and Desktop Real Stats Sync
        const heroPlCount = document.getElementById('hero-playlist-count');
        if (heroPlCount) heroPlCount.innerText = `${_playlists.length} Playlists`;

        const heroExSource = document.getElementById('hero-exchange-source-tracks');
        const heroExName = document.getElementById('hero-exchange-playlist-name');
        const heroExCount = document.getElementById('hero-exchange-badge-count');
        const heroExDest = document.getElementById('hero-exchange-badge-dest');
        const mockPlTitle = document.getElementById('mockup-playlist-title');

        if (_playlists.length > 0) {
          const firstPl = _playlists[0];
          const countStr = `${firstPl.track_count || 0} Tracks`;
          if (heroExSource) heroExSource.innerText = countStr;
          if (heroExName) heroExName.innerText = firstPl.title || 'Playlist';
          if (heroExCount) heroExCount.innerText = `${firstPl.track_count || 0}`;
          if (heroExDest) heroExDest.innerText = `${firstPl.track_count || 0}`;
          if (mockPlTitle) mockPlTitle.innerText = firstPl.title || 'Desktop Clipboard';
        } else {
          if (heroExSource) heroExSource.innerText = '0 Tracks';
          if (heroExName) heroExName.innerText = 'Select a Playlist';
          if (heroExCount) heroExCount.innerText = '0';
          if (heroExDest) heroExDest.innerText = '0';
          if (mockPlTitle) mockPlTitle.innerText = 'Desktop Clipboard';
        }

        renderOverviewRecent();
        updateHeroCenterCard();
        renderPlaylistsTable();
        renderGenreSplitters();
        if (!_isDraggingActive) {
          renderStep2Playlists();
        }
      } catch (e) {
        console.error('Gagal load playlists:', e);
      }
    }

    // ── Curated Procedural Vinyl Album Artwork & 2x2 Collage Generator ───
    function getPlaylistArtworkHtml(p, size = 'md') {
      const vids = Array.isArray(p.sample_video_ids) ? p.sample_video_ids.filter(Boolean) : [];
      const title = p.title || 'Playlist';
      const id = Number(p.id) || 1;
      let hash = 0;
      for (let i = 0; i < title.length; i++) {
        hash = (hash << 5) - hash + title.charCodeAt(i);
        hash |= 0;
      }
      const paletteIndex = Math.abs(hash + id) % 6;

      const themes = [
        { bg: 'from-[#2e173b] via-[#1b0d24] to-[#0d0612]', border: 'border-fuchsia-500/30', accent: '#d946ef', badge: 'bg-fuchsia-500/10 text-fuchsia-300' },
        { bg: 'from-[#0d3320] via-[#081e13] to-[#030f09]', border: 'border-emerald-500/30', accent: '#10b981', badge: 'bg-emerald-500/10 text-emerald-300' },
        { bg: 'from-[#3b220e] via-[#241407] to-[#120a03]', border: 'border-amber-500/30', accent: '#f59e0b', badge: 'bg-amber-500/10 text-amber-300' },
        { bg: 'from-[#0e233d] via-[#081524] to-[#030a12]', border: 'border-sky-500/30', accent: '#0ea5e9', badge: 'bg-sky-500/10 text-sky-300' },
        { bg: 'from-[#3b1219] via-[#240a0f] to-[#120407]', border: 'border-rose-500/30', accent: '#f43f5e', badge: 'bg-rose-500/10 text-rose-300' },
        { bg: 'from-[#212733] via-[#151921] to-[#0b0d12]', border: 'border-slate-500/30', accent: '#94a3b8', badge: 'bg-slate-500/10 text-slate-300' }
      ];
      const theme = themes[paletteIndex];
      const initials = title.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || 'PL';

      let innerCoverHtml = '';
      if (p.thumbnail_url) {
        innerCoverHtml = `
          <div class="relative w-full h-full overflow-hidden bg-bgElevated">
            <img src="${escapeHtml(p.thumbnail_url)}" alt="" class="w-full h-full object-cover pointer-events-none" loading="lazy" onerror="this.style.display='none';">
          </div>
        `;
      } else {
        const sampleThumbs = (Array.isArray(p.sample_thumbnails) && p.sample_thumbnails.length > 0)
          ? p.sample_thumbnails.filter(Boolean)
          : vids.map(vid => (vid && vid.length === 11) ? `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/mqdefault.jpg` : '').filter(Boolean);

        if (sampleThumbs.length >= 2) {
          const tiles = sampleThumbs.length >= 4 
            ? sampleThumbs.slice(0, 4) 
            : [sampleThumbs[0], sampleThumbs[1 % sampleThumbs.length], sampleThumbs[2 % sampleThumbs.length], sampleThumbs[3 % sampleThumbs.length]];
          innerCoverHtml = `
            <div class="grid grid-cols-2 grid-rows-2 w-full h-full bg-bgCard">
              ${tiles.map(url => `
                <div class="relative w-full h-full overflow-hidden bg-bgElevated">
                  <img src="${escapeHtml(url)}" alt="" class="w-full h-full object-cover pointer-events-none" loading="lazy" onerror="this.style.display='none';">
                </div>
              `).join('')}
            </div>
          `;
        } else if (sampleThumbs.length === 1) {
          innerCoverHtml = `
            <div class="relative w-full h-full overflow-hidden bg-bgElevated">
              <img src="${escapeHtml(sampleThumbs[0])}" alt="" class="w-full h-full object-cover pointer-events-none" loading="lazy" onerror="this.style.display='none';">
            </div>
          `;
        }
      }

      if (size === 'lg') {
        const coverBody = innerCoverHtml || `
          <div class="flex justify-between items-center opacity-70">
            <span class="text-[7px] font-mono font-bold tracking-widest text-white/80">VINYL</span>
            <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${theme.accent};"></span>
          </div>
          <span class="text-xs font-black tracking-tight text-white/90 drop-shadow">${escapeHtml(initials)}</span>
        `;
        const coverClasses = innerCoverHtml
          ? 'relative w-14 h-14 rounded-xl border border-borderColor/80 shadow-md overflow-hidden z-10 bg-bgCard'
          : `relative w-14 h-14 rounded-xl bg-gradient-to-br ${theme.bg} border ${theme.border} p-1.5 shadow-md flex flex-col justify-between overflow-hidden z-10`;

        return `
          <div class="relative w-14 h-14 flex-shrink-0 vinyl-sleeve cursor-pointer select-none">
            <!-- Vinyl disc peeking out -->
            <div class="absolute inset-y-0.5 right-0 w-13 h-13 rounded-full bg-[#111317] border border-white/10 shadow-lg vinyl-grooves vinyl-disc flex items-center justify-center">
              <div class="w-4 h-4 rounded-full" style="background-color: ${theme.accent}; opacity: 0.85;"></div>
              <div class="w-1.5 h-1.5 rounded-full bg-black absolute"></div>
            </div>
            <!-- Sleeve Cover -->
            <div class="${coverClasses}">
              ${coverBody}
            </div>
          </div>
        `;
      }

      // Default md / sm size
      if (innerCoverHtml) {
        return `
          <div class="w-9 h-9 rounded-lg border border-borderColor/80 shadow-sm overflow-hidden flex-shrink-0 select-none relative bg-bgCard">
            ${innerCoverHtml}
          </div>
        `;
      }

      return `
        <div class="w-9 h-9 rounded-lg bg-gradient-to-br ${theme.bg} border ${theme.border} p-1 shadow-sm flex flex-col justify-between flex-shrink-0 select-none overflow-hidden relative">
          <div class="flex justify-between items-center opacity-60">
            <span class="text-[6px] font-mono font-semibold text-white/70">LP</span>
            <span class="w-1 h-1 rounded-full" style="background-color: ${theme.accent};"></span>
          </div>
          <span class="text-[9px] font-bold text-white/90 truncate">${escapeHtml(initials)}</span>
        </div>
      `;
    }


    function renderOverviewRecent() {
      const el = document.getElementById('overview-recent-list');
      if (!el) return;
      if (_playlists.length === 0) {
        el.innerHTML = `<div class="p-8 text-center text-xs text-textMuted border border-dashed border-borderColor rounded-xl">${t('overview_empty_recent', 'Belum ada playlist yang diekstrak. Mulai transfer baru untuk menambahkan playlist.')}</div>`;
        return;
      }
      el.innerHTML = _playlists.slice(0, 5).map(p => `
        <div class="playlist-card-item p-3.5 flex items-center justify-between rounded-xl group shadow-sm">
          <div class="flex items-center space-x-3.5 min-w-0">
            ${getPlaylistArtworkHtml(p, 'lg')}
            <div class="min-w-0">
              <div class="flex items-center space-x-2">
                <p class="text-sm font-semibold text-textPrimary group-hover:text-[#183327] transition-colors truncate">${escapeHtml(p.title)}</p>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-bgElevated text-textMuted border border-borderColor">${p.track_count || 0} ${t('count_songs_suffix', 'lagu')}</span>
              </div>
              <p class="text-xs text-textMuted mt-0.5 truncate">${(() => {
                const glist = (p.genres || []).map(g => (typeof g === 'object' && g ? g.genre : g)).filter(Boolean);
                return glist.length > 0 ? escapeHtml(glist.slice(0, 2).join(' • ')) : escapeHtml(t('yt_music_collection', 'YouTube Music Collection'));
              })()}</p>
            </div>
          </div>
          <button onclick="openPlaylistHistory('${p.id}')" class="px-3.5 py-1.5 rounded-lg bg-bgElevated hover:bg-borderColor text-textPrimary text-xs font-semibold border border-borderColor flex items-center space-x-1.5 shadow-sm nav-transition flex-shrink-0">
            <span>${escapeHtml(t('btn_open_tracks', 'Open Tracks'))}</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-textMuted group-hover:translate-x-0.5 transition-transform"></i>
          </button>
        </div>
      `).join('');
      if (window.lucide) lucide.createIcons();
    }

    function updateHeroCenterCard() {
      const artworkEl = document.getElementById('hero-center-artwork');
      const titleEl = document.getElementById('hero-center-title');
      const artistEl = document.getElementById('hero-center-artist');
      const pillEl = document.getElementById('hero-center-pill');

      if (_playlists.length === 0) {
        if (titleEl) titleEl.textContent = 'Curated Vinyl Studio';
        if (artistEl) artistEl.textContent = 'Master Collection • 30s Audio Preview';
        if (pillEl) pillEl.textContent = 'Vinyl Collection • Studio Preview';
        if (artworkEl) {
          const bgDiv = artworkEl.querySelector('.absolute.inset-0:first-child');
          if (bgDiv) {
            bgDiv.className = 'absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105';
            bgDiv.style.backgroundImage = "url('/assets/album_cover.webp')";
          }
        }
        return;
      }

      const p = _playlists[0];
      const vids = Array.isArray(p.sample_video_ids) ? p.sample_video_ids.filter(Boolean) : [];
      const isSp = (p.source_provider === 'spotify');
      if (titleEl) titleEl.textContent = p.title || 'Playlist';
      if (artistEl) artistEl.textContent = `${p.track_count || 0} tracks • ${isSp ? 'Spotify' : 'YouTube Music'}`;
      if (pillEl) pillEl.textContent = `${p.title?.substring(0,20) || 'Library'} • Preview`;
      const heroCover = p.thumbnail_url || (Array.isArray(p.sample_thumbnails) && p.sample_thumbnails[0]) || (vids.length > 0 && vids[0].length === 11 ? `https://i.ytimg.com/vi/${vids[0]}/mqdefault.jpg` : '/assets/album_cover.jpg');
      if (artworkEl && heroCover) {
        const bgDiv = artworkEl.querySelector('.absolute.inset-0:first-child');
        if (bgDiv) {
          bgDiv.className = 'absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105';
          bgDiv.style.backgroundImage = `url('${heroCover}')`;
        }
      }
    }

    let _isHeroAudioPlaying = false;
    let _heroAudioEl = null;

    function toggleHeroCenterPreview() {
      if (_isPerfMode) {
        showToast('Potato Mode Active: Audio preview disabled to conserve resources.');
        return;
      }
      const iconEl = document.getElementById('hero-center-play-icon');
      const pulseEl = document.getElementById('hero-center-pulse');
      if (_isHeroAudioPlaying) {
        if (_heroAudioEl) {
          _heroAudioEl.pause();
          _heroAudioEl = null;
        }
        _isHeroAudioPlaying = false;
        if (iconEl) {
          iconEl.setAttribute('data-lucide', 'play');
          iconEl.classList.remove('text-statusSuccess');
        }
        if (pulseEl) pulseEl.classList.remove('animate-ping');
        showToast('Audio preview paused.');
      } else {
        _isHeroAudioPlaying = true;
        if (iconEl) {
          iconEl.setAttribute('data-lucide', 'pause');
          iconEl.classList.add('text-statusSuccess');
        }
        if (pulseEl) pulseEl.classList.add('animate-ping');
        try {
          _heroAudioEl = new Audio('https://cdns-preview-d.dzcdn.net/stream/c-d8b344791b10a2fef53123b36ab2bfa9-6.mp3');
          _heroAudioEl.volume = 0.5;
          _heroAudioEl.onended = () => {
            _isHeroAudioPlaying = false;
            if (iconEl) iconEl.setAttribute('data-lucide', 'play');
            if (pulseEl) pulseEl.classList.remove('animate-ping');
            if (window.lucide) lucide.createIcons();
          };
          _heroAudioEl.play().catch(e => {
            console.log('Hero audio play handled:', e);
          });
        } catch (e) {}
        showToast('Now Playing: 30s Studio Preview sample.');
      }
      if (window.lucide) lucide.createIcons();
    }

    function renderPlaylistsTable() {
      const tbody = document.getElementById('playlists-table-body');
      if (!tbody) return;

      const q = (document.getElementById('playlist-search')?.value || '').toLowerCase();
      const filtered = _playlists.filter(p => !q || p.title.toLowerCase().includes(q));

      if (filtered.length === 0) {
        tbody.innerHTML = '<div class="p-8 text-center text-xs text-textMuted">Tidak ada playlist yang cocok.</div>';
        return;
      }

      tbody.innerHTML = filtered.map(p => {
        const isChecked = _selectedPlaylistIds.has(p.id);
        const dateStr = p.extracted_at ? p.extracted_at.substring(0, 10) : '-';
        const glist = (p.genres || []).map(g => (typeof g === 'object' && g ? g.genre : g)).filter(Boolean);
        const genreStr = glist.length > 0 ? glist.slice(0, 2).join(', ') : 'Music';
        const isSp2Yt = (p.source_provider === 'spotify' || p.destination_provider === 'ytm');
        const dirBadge = isSp2Yt
          ? '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Spotify → YTM</span>'
          : '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">YTM → Spotify</span>';
        return `
          <div class="px-4 py-3 grid grid-cols-12 gap-3 items-center hover:bg-bgElevated/50 text-xs nav-transition">
            <div class="col-span-1 text-center">
              <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleSelectPlaylist(${p.id}, this.checked)" class="rounded bg-bgCard border-borderColor cursor-pointer">
            </div>
            <div class="col-span-5 md:col-span-4 flex items-center space-x-3 min-w-0">
              ${getPlaylistArtworkHtml(p, 'md')}
              <div class="min-w-0 space-y-0.5">
                <div class="flex items-center space-x-1.5 truncate">
                  <span class="font-semibold text-textPrimary truncate">${escapeHtml(p.title)}</span>
                </div>
                <div class="flex items-center space-x-1.5">
                  ${dirBadge}
                  <span class="text-[10px] text-textMuted truncate">${escapeHtml(genreStr)}</span>
                </div>
              </div>
            </div>
            <div class="col-span-3 text-center text-textSecondary font-medium font-mono">
              <div>${p.track_count || 0} ${t('count_songs_suffix', 'lagu')}</div>
              ${p.unavailable_count > 0 ? `<div class="text-[10px] text-amber-400 font-sans mt-0.5 font-normal" title="${p.unavailable_count} ${escapeHtml(t('unavailable_video_tooltip', 'video removed or private'))}">(${p.unavailable_count} ${escapeHtml(t('private_deleted_suffix', 'private/removed'))})</div>` : ''}
            </div>
            <div class="col-span-2 hidden md:block text-textMuted font-mono text-[11px]">${dateStr}</div>
            <div class="col-span-3 md:col-span-2 text-right flex items-center justify-end space-x-1.5">
              <button onclick="openPlaylistHistory('${p.id}')" title="${escapeHtml(t('btn_view_tracks_tip', 'View Tracks'))}" class="btn-motion p-1.5 rounded-lg hover:bg-bgElevated text-textSecondary hover:text-textPrimary transition">
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              </button>
              <button onclick="confirmDeletePlaylist(${p.id})" title="${escapeHtml(t('btn_delete_playlist_tip', 'Delete Playlist'))}" class="btn-motion p-1.5 rounded-lg hover:bg-statusError/10 text-textMuted hover:text-statusError transition">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');
      if (window.lucide) lucide.createIcons();
    }

    function updatePlaylistSelectionUI() {
      const countEl = document.getElementById('playlist-selected-count');
      const delBtn = document.getElementById('btn-delete-selected-playlists');
      const count = _selectedPlaylistIds.size;
      if (countEl) countEl.innerText = `${count} ${t('count_selected_suffix', 'selected')}`;
      if (delBtn) {
        if (count > 0) {
          delBtn.classList.remove('hidden');
          delBtn.classList.add('inline-flex');
          const span = delBtn.querySelector('span');
          if (span) span.innerText = `${t('btn_delete_selected', 'Delete')} (${count})`;
        } else {
          delBtn.classList.add('hidden');
          delBtn.classList.remove('inline-flex');
        }
        if (window.lucide) lucide.createIcons();
      }
    }

    function toggleSelectPlaylist(id, isChecked) {
      if (isChecked) _selectedPlaylistIds.add(id);
      else _selectedPlaylistIds.delete(id);
      updatePlaylistSelectionUI();
    }

    function toggleSelectAllPlaylists(selectAll) {
      if (selectAll) {
        _playlists.forEach(p => _selectedPlaylistIds.add(p.id));
      } else {
        _selectedPlaylistIds.clear();
      }
      updatePlaylistSelectionUI();
      renderPlaylistsTable();
    }

    async function confirmDeleteSelectedPlaylists() {
      const count = _selectedPlaylistIds.size;
      if (count === 0) return;
      if (!confirm(`Hapus ${count} playlist yang dipilih beserta semua lagu di dalamnya dari database?`)) return;
      try {
        const res = await fetch('/api/delete-playlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playlist_ids: Array.from(_selectedPlaylistIds) })
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message || `${count} playlist berhasil dihapus.`);
          _selectedPlaylistIds.clear();
          updatePlaylistSelectionUI();
          await loadPlaylists();
          await refreshStatus();
          await loadTracks();
        } else {
          showToast(data.error || 'Gagal menghapus playlist terpilih.');
        }
      } catch (err) {
        showToast('Terjadi kesalahan saat menghapus playlist.');
      }
    }

    function onPlaylistSearchInput(q) {
      renderPlaylistsTable();
    }

    function openPlaylistHistory(plId) {
      _activePlaylistId = plId;
      _genreFilter = '';
      _statusFilter = '';
      _searchQuery = '';
      _isSkippedBannerDismissed = false;
      _isUnavailableBannerDismissed = false;
      const sInput = document.getElementById('history-search');
      if (sInput) sInput.value = '';
      switchView('history');
      filterHistoryStatus('');
    }

    function filterHistoryPlaylist(plId) {
      _activePlaylistId = plId;
      _genreFilter = '';
      _statusFilter = '';
      _searchQuery = '';
      _isSkippedBannerDismissed = false;
      _isUnavailableBannerDismissed = false;
      const sInput = document.getElementById('history-search');
      if (sInput) sInput.value = '';
      filterHistoryStatus('');
    }

    // ── Guided Transfer Step Flow ──────────────────────────────────────────
    let _currentGuidedStep = 1;

    function startNewTransferFlow() {
      _step2Queue = [];
      const link1 = document.getElementById('step1-playlist-link');
      if (link1) link1.value = '';
      const link2 = document.getElementById('step2-custom-link');
      if (link2) link2.value = '';
      switchView('transfer');
      goToStep(1);
    }

    function goToStep(stepNum) {
      _currentGuidedStep = stepNum;
      [1, 2, 3, 4, 5].forEach(s => {
        const content = document.getElementById(`step-content-${s}`);
        const bar = document.getElementById(`step-bar-${s}`);
        if (content) {
          const isCurrent = (s === stepNum);
          content.classList.toggle('hidden', !isCurrent);
          if (isCurrent) {
            content.classList.remove('fade-enter');
            void content.offsetWidth;
            content.classList.add('fade-enter');
          }
        }
        if (bar) {
          if (s === stepNum) {
            bar.className = "py-3 sm:py-4 px-2 text-center transition-all border-b-2 border-[#121614] bg-white/90 text-[#121614] font-semibold";
          } else if (s < stepNum) {
            bar.className = "py-3 sm:py-4 px-2 text-center transition-all border-b-2 border-transparent text-[#121614] hover:bg-black/[0.02]";
          } else {
            bar.className = "py-3 sm:py-4 px-2 text-center transition-all border-b-2 border-transparent text-[#84938B] hover:bg-black/[0.02]";
          }
        }
      });
      if (stepNum === 2) renderStep2Playlists();
      if (stepNum === 3) {
        loadStep3TrackPreview();
      } else {
        clearStep3Inspection();
      }
      if (window.lucide) lucide.createIcons();
    }

    // ── Drag & Drop State & Safety Resets ──────────────────────────────────
    let _step2Queue = [];
    let _draggedPlaylistId = null;
    let _dragSourceZone = null;
    let _isDraggingActive = false;

    function cleanupAllDragStates() {
      _isDraggingActive = false;
      _draggedPlaylistId = null;
      _dragSourceZone = null;
      document.body.classList.remove('is-dragging-active');
      document.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
      document.querySelectorAll('.dropzone-highlight').forEach(el => el.classList.remove('dropzone-highlight'));
      document.querySelectorAll('.drag-target-top').forEach(el => el.classList.remove('drag-target-top'));
      document.querySelectorAll('.drag-target-bottom').forEach(el => el.classList.remove('drag-target-bottom'));
    }

    // Safety net listeners to ensure drag state can never get stuck ("nyangkut")
    window.addEventListener('dragend', cleanupAllDragStates);
    window.addEventListener('drop', cleanupAllDragStates);
    window.addEventListener('mouseup', cleanupAllDragStates);
    window.addEventListener('blur', cleanupAllDragStates);

    function onPlaylistDragStart(e, id, zone) {
      _isDraggingActive = true;
      _draggedPlaylistId = Number(id);
      _dragSourceZone = zone;
      document.body.classList.add('is-dragging-active');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(id));
      setTimeout(() => {
        if (e.target && e.target.classList) {
          e.target.classList.add('is-dragging');
        }
      }, 0);
    }

    function onZoneDragOver(e, zone) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const zoneEl = document.getElementById(zone === 'queue' ? 'step-queue-zone' : 'step-available-zone');
      if (zoneEl) zoneEl.classList.add('dropzone-highlight');
    }

    function onZoneDragLeave(e, zone) {
      const zoneEl = document.getElementById(zone === 'queue' ? 'step-queue-zone' : 'step-available-zone');
      if (zoneEl && !zoneEl.contains(e.relatedTarget)) {
        zoneEl.classList.remove('dropzone-highlight');
      }
    }

    function onZoneDrop(e, zone) {
      e.preventDefault();
      const id = _draggedPlaylistId;
      cleanupAllDragStates();
      if (id == null) return;

      if (zone === 'queue') {
        addPlaylistToStep2Queue(id);
      } else {
        removePlaylistFromStep2Queue(id);
      }
    }

    function onQueueItemDragOver(e, targetId) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const card = e.currentTarget;
      const rect = card.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) {
        card.classList.add('drag-target-top');
        card.classList.remove('drag-target-bottom');
      } else {
        card.classList.add('drag-target-bottom');
        card.classList.remove('drag-target-top');
      }
    }

    function onQueueItemDragLeave(e) {
      e.currentTarget.classList.remove('drag-target-top', 'drag-target-bottom');
    }

    function onQueueItemDrop(e, targetId) {
      e.preventDefault();
      e.stopPropagation();
      const card = e.currentTarget;
      const rect = card.getBoundingClientRect();
      const insertBefore = e.clientY < (rect.top + rect.height / 2);
      const sourceId = _draggedPlaylistId;
      cleanupAllDragStates();

      if (sourceId == null || sourceId === targetId) return;

      const fromIdx = _step2Queue.indexOf(sourceId);
      if (fromIdx !== -1) {
        _step2Queue.splice(fromIdx, 1);
      }
      let toIdx = _step2Queue.indexOf(targetId);
      if (toIdx === -1) toIdx = _step2Queue.length;
      else if (!insertBefore) toIdx++;

      _step2Queue.splice(toIdx, 0, sourceId);
      renderStep2Playlists();
    }

    function addPlaylistToStep2Queue(id) {
      id = Number(id);
      if (!_step2Queue.includes(id)) {
        _step2Queue.push(id);
        renderStep2Playlists();
      }
    }

    function removePlaylistFromStep2Queue(id) {
      id = Number(id);
      const idx = _step2Queue.indexOf(id);
      if (idx !== -1) {
        _step2Queue.splice(idx, 1);
        renderStep2Playlists();
      }
    }

    function clearStep2Queue() {
      _step2Queue = [];
      renderStep2Playlists();
    }

    function onLinkDropzoneOver(e) {
      e.preventDefault();
      const el = document.getElementById('step2-link-dropzone');
      if (el) el.classList.add('dropzone-highlight');
    }

    function onLinkDropzoneLeave(e) {
      const el = document.getElementById('step2-link-dropzone');
      if (el && !el.contains(e.relatedTarget)) {
        el.classList.remove('dropzone-highlight');
      }
    }

    function onLinkDropzoneDrop(e) {
      e.preventDefault();
      const el = document.getElementById('step2-link-dropzone');
      if (el) el.classList.remove('dropzone-highlight');
      const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
      if (text) {
        const input = document.getElementById('step2-custom-link');
        if (input) {
          input.value = text.trim();
          showToast('Link playlist terdeteksi dari drag & drop!');
        }
      }
    }

    function renderStep2Playlists() {
      const availZone = document.getElementById('step-available-zone');
      const queueZone = document.getElementById('step-queue-zone');
      const availCountEl = document.getElementById('step2-available-count');
      const queueCountEl = document.getElementById('step2-queue-count');

      if (!availZone || !queueZone) return;

      const availablePlaylists = _playlists.filter(p => !_step2Queue.includes(p.id));
      const queuePlaylists = _step2Queue.map(id => _playlists.find(p => p.id === id)).filter(Boolean);

      if (availCountEl) availCountEl.innerText = `${availablePlaylists.length} playlist`;
      if (queueCountEl) queueCountEl.innerText = `${queuePlaylists.length} antrian`;

      // Render Available Zone
      if (availablePlaylists.length === 0) {
        availZone.innerHTML = `
          <div class="h-32 flex flex-col items-center justify-center text-center p-4 text-xs text-textMuted">
            <i data-lucide="check-circle" class="w-6 h-6 text-statusSuccess mb-1"></i>
            <span>All playlists have been added to the transfer queue.</span>
          </div>
        `;
      } else {
        availZone.innerHTML = availablePlaylists.map(p => `
          <div draggable="true" ondragstart="onPlaylistDragStart(event, ${p.id}, 'available')" class="draggable-card flex items-center justify-between p-3 rounded-2xl bg-white hover:bg-[#F7F6F2] border border-black/5 hover:border-black/15 cursor-grab active:cursor-grabbing group shadow-sm transition-all">
            <div class="flex items-center space-x-3 min-w-0 pointer-events-none">
              <span class="text-[#84938B] group-hover:text-[#183327] flex-shrink-0 drag-handle">
                <i data-lucide="grip-vertical" class="w-4 h-4"></i>
              </span>
              ${getPlaylistArtworkHtml(p, 'md')}
              <div class="min-w-0">
                <p class="text-xs font-semibold text-textPrimary truncate">${escapeHtml(p.title)}</p>
                <div class="flex items-center space-x-1.5 text-[11px] font-mono">
                  <span class="text-textMuted">${p.track_count || 0} ${t('count_songs_suffix', 'lagu')}</span>
                  ${p.unavailable_count > 0 ? `<span class="px-1.5 py-0.2 rounded text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 font-sans" title="${p.unavailable_count} lagu di YouTube dihapus/privat oleh uploader">${p.unavailable_count} privat/dihapus</span>` : ''}
                </div>
              </div>
            </div>
            <button onclick="addPlaylistToStep2Queue(${p.id})" title="Tambahkan ke antrian" class="px-2.5 py-1 rounded-lg bg-bgElevated hover:bg-borderColor text-textSecondary hover:text-textPrimary text-xs font-medium border border-borderColor flex items-center space-x-1 flex-shrink-0">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span class="text-[11px]">Pilih</span>
            </button>
          </div>
        `).join('');
      }

      // Render Queue Zone
      if (queuePlaylists.length === 0) {
        queueZone.innerHTML = `
          <div class="h-32 flex flex-col items-center justify-center text-center p-4 text-xs text-textMuted border border-dashed border-borderColor rounded-lg">
            <i data-lucide="arrow-down-to-dot" class="w-6 h-6 text-accent mb-1 animate-bounce"></i>
            <span class="font-medium text-textSecondary">Tarik & Lepas Playlist ke Sini</span>
            <span class="text-[11px] text-textMuted mt-0.5">atau klik tombol "+ Pilih" di sebelah kiri</span>
          </div>
        `;
      } else {
        queueZone.innerHTML = queuePlaylists.map((p, idx) => `
          <div draggable="true" ondragstart="onPlaylistDragStart(event, ${p.id}, 'queue')" ondragover="onQueueItemDragOver(event, ${p.id})" ondragleave="onQueueItemDragLeave(event)" ondrop="onQueueItemDrop(event, ${p.id})" class="draggable-card flex items-center justify-between p-3 rounded-2xl bg-white hover:bg-[#F7F6F2] border border-black/5 hover:border-black/15 cursor-grab active:cursor-grabbing group shadow-sm transition-all">
            <div class="flex items-center space-x-3 min-w-0 pointer-events-none">
              <span class="text-[#84938B] group-hover:text-[#183327] flex-shrink-0 drag-handle">
                <i data-lucide="grip-vertical" class="w-4 h-4"></i>
              </span>
              <span class="w-5 h-5 rounded-md bg-accent/20 text-accent flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                #${idx + 1}
              </span>
              ${getPlaylistArtworkHtml(p, 'md')}
              <div class="min-w-0">
                <p class="text-xs font-semibold text-textPrimary truncate">${escapeHtml(p.title)}</p>
                <div class="flex items-center space-x-1.5 text-[11px] font-mono">
                  <span class="text-spotifyGreen font-medium">${p.track_count || 0} ${t('count_songs_suffix', 'lagu')} siap</span>
                  ${p.unavailable_count > 0 ? `<span class="px-1.5 py-0.2 rounded text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 font-sans" title="${p.unavailable_count} lagu di YouTube dihapus/privat oleh uploader">${p.unavailable_count} privat/dihapus</span>` : ''}
                </div>
              </div>
            </div>
            <button onclick="removePlaylistFromStep2Queue(${p.id})" title="Keluarkan dari antrian" class="p-1 rounded-md text-textMuted hover:text-statusError hover:bg-statusError/10 flex-shrink-0">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        `).join('');
      }

      if (window.lucide) lucide.createIcons();
    }

    async function proceedFromStep2ToStep3() {
      // If user typed a link into the box but hasn't clicked "Tarik Playlist", extract it first
      const pendingInput = (document.getElementById('step2-custom-link')?.value || '').trim();
      if (pendingInput) {
        showToast('Menarik playlist dari link yang dimasukkan...');
        await extractFromStep2();
        return;
      }

      if (_step2Queue.length === 0) {
        showToast('Silakan pilih minimal 1 playlist dari daftar atau masukkan link playlist terlebih dahulu.');
        return;
      }

      _activePlaylistId = _step2Queue[0];

      // Update Step 3 Summary
      const namesEl = document.getElementById('step3-selected-names');
      if (namesEl) {
        const queuePlaylists = _step2Queue.map(id => _playlists.find(p => p.id === id)).filter(Boolean);
        namesEl.innerHTML = queuePlaylists.map((p, idx) => `
          <div class="flex items-center space-x-2 text-xs">
            <span class="w-4 h-4 rounded-full bg-accent/20 text-accent flex items-center justify-center text-[10px] font-bold">${idx + 1}</span>
            <span class="text-textPrimary font-semibold">${escapeHtml(p.title)}</span>
            <span class="text-textMuted font-mono text-[11px]">(${p.track_count} lagu)</span>
          </div>
        `).join('');
      }

      goToStep(3);
    }

