    // ── YouTube Music Playlist Exporter ──────────────────────────────────
    async function exportToYouTubeMusic() {
      showToast('Menghubungi YouTube Music untuk membuat playlist...', 'info');
      try {
        const res = await fetch('/api/export-ytm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playlist_id: _activePlaylistId })
        });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 401) {
            showToast(data.error || 'Autentikasi YouTube Music diperlukan.', 'error');
            openYTMAuthModal();
            return;
          }
          showToast(data.error || 'Gagal mengekspor ke YouTube Music.', 'error');
          return;
        }
        showToast(`Sukses! ${data.total_added} lagu berhasil dimasukkan ke playlist YouTube Music!`, 'success');
        if (data.playlist_url) {
          setTimeout(() => {
            window.open(data.playlist_url, '_blank');
          }, 800);
        }
      } catch (err) {
        showToast('Error mengekspor ke YouTube Music: ' + err.message, 'error');
      }
    }

    // ── YouTube Music Auth Handlers ─────────────────────────────────────────
    function openYTMAuthModal() {
      const modal = document.getElementById('modal-ytm-auth');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
    }

    function closeYTMAuthModal() {
      const modal = document.getElementById('modal-ytm-auth');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function submitYTMAuth() {
      const input = document.getElementById('ytm-auth-headers-input');
      const val = (input?.value || '').trim();
      if (!val) {
        showToast('Teks headers/cURL tidak boleh kosong.', 'error');
        return;
      }
      try {
        const res = await fetch('/api/save-ytm-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ headers: val })
        });
        const data = await res.json();
        if (res.ok) {
          showToast('Autentikasi YouTube Music berhasil disimpan!', 'success');
          closeYTMAuthModal();
          checkYTMAuthStatus();
        } else {
          showToast(data.error || 'Gagal menyimpan autentikasi.', 'error');
        }
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
    }

    async function checkYTMAuthStatus() {
      try {
        const res = await fetch('/api/ytm-auth-status');
        const data = await res.json();
        const badge = document.getElementById('accounts-badge-ytm');
        if (badge) {
          if (data.authenticated) {
            badge.innerHTML = `<span class="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E8F2EC] text-[#1E5638] border border-emerald-200"><span class="w-1.5 h-1.5 rounded-full bg-[#2B8A57]"></span><span>Terhubung (Siap Ekspor)</span></span>`;
          } else {
            badge.innerHTML = `<span class="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span><span>Belum Terhubung</span></span>`;
          }
        }
      } catch (e) {}
    }

    // ── Bidirectional Migration Direction Manager ─────────────────────────
    let _currentMigrationDirection = localStorage.getItem('mig_direction') || 'yt_to_sp';

    function setMigrationDirection(dir) {
      _currentMigrationDirection = dir;
      try { localStorage.setItem('mig_direction', dir); } catch (e) {}
      updateMigrationDirectionUI();
    }

    function onPlaylistInputChanged(val) {
      const s = (val || '').trim();
      if (!s) return;
      if (s.includes('open.spotify.com') || s.startsWith('spotify:')) {
        setMigrationDirection('sp_to_yt');
      } else if (s.includes('music.youtube.com') || s.includes('youtube.com') || s.includes('youtu.be') || s.startsWith('PL') || s.startsWith('RD') || s.startsWith('OLAK')) {
        setMigrationDirection('yt_to_sp');
      }
    }

    function updateMigrationDirectionUI() {
      const isSp2Yt = (_currentMigrationDirection === 'sp_to_yt');
      const pillYt2Sp = document.getElementById('dir-pill-yt2sp');
      const pillSp2Yt = document.getElementById('dir-pill-sp2yt');
      const step1Input = document.getElementById('step1-playlist-link');
      const extractInput = document.getElementById('extract-input-link');
      const step2Input = document.getElementById('step2-custom-link');
      const step1Label = document.getElementById('step1-input-label-text');
      const step1Desc = document.getElementById('step1-provider-desc');

      if (pillYt2Sp && pillSp2Yt) {
        if (isSp2Yt) {
          pillSp2Yt.className = 'btn-motion cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 bg-[#183327] text-white shadow-sm';
          pillYt2Sp.className = 'btn-motion cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 text-textSecondary hover:text-textPrimary';
        } else {
          pillYt2Sp.className = 'btn-motion cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 bg-[#183327] text-white shadow-sm';
          pillSp2Yt.className = 'btn-motion cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center space-x-1.5 text-textSecondary hover:text-textPrimary';
        }
      }

      if (isSp2Yt) {
        if (step1Input) step1Input.placeholder = 'Paste link playlist Spotify (https://open.spotify.com/playlist/... atau spotify:playlist:...)';
        if (extractInput) extractInput.placeholder = 'Paste link playlist Spotify...';
        if (step2Input) step2Input.placeholder = 'Paste link playlist Spotify...';
        if (step1Label) step1Label.innerText = 'Masukkan Link Playlist Spotify:';
        if (step1Desc) step1Desc.innerText = 'Hasil pencocokan akan diekspor langsung ke akun YouTube Music Anda.';
      } else {
        if (step1Input) step1Input.placeholder = 'Paste link playlist YouTube Music (https://music.youtube.com/playlist?list=...)';
        if (extractInput) extractInput.placeholder = 'Paste link playlist YouTube Music...';
        if (step2Input) step2Input.placeholder = 'Paste link playlist YouTube Music...';
        if (step1Label) step1Label.innerText = 'Masukkan Link Playlist YouTube Music:';
        if (step1Desc) step1Desc.innerText = 'Hasil pencocokan akan disalin ke clipboard sebagai blok URI resmi Spotify, siap di-paste (Ctrl+V) langsung ke Spotify Desktop.';
      }
    }

    // ── Extraction Triggers ────────────────────────────────────────────────
    async function triggerExtract() {
      const input = document.getElementById('extract-input-link');
      const val = (input?.value || '').trim();
      if (!val) {
        showToast('Masukkan link atau ID playlist terlebih dahulu.');
        return;
      }
      onPlaylistInputChanged(val);
      await triggerExtractWithUrl(val);
      input.value = '';
    }

    async function triggerExtractWithUrl(url, autoQueue = false) {
      try {
        onPlaylistInputChanged(url);
        const res = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playlist_id: url, direction: _currentMigrationDirection })
        });
        const data = await res.json();
        if (data && data.error) {
          showToast(`Gagal: ${data.error}`);
          return;
        }
        showToast(`Sedang menarik playlist (${_currentMigrationDirection === 'sp_to_yt' ? 'Spotify → YTM' : 'YTM → Spotify'})...`);
        refreshStatus();

        // Reactive job polling: monitor extraction progress until completed
        const startTime = Date.now();
        const pollInterval = setInterval(async () => {
          try {
            const sRes = await fetch('/api/status');
            const sData = await sRes.json();
            const job = sData.job || {};
            refreshStatus();

            if (!job.running || Date.now() - startTime > 35000) {
              clearInterval(pollInterval);
              await loadPlaylists();
              if (job.error) {
                showToast(`Gagal: ${job.error}`);
                return;
              }
              if (autoQueue && _playlists.length > 0) {
                const newest = _playlists[0];
                if (newest && !_step2Queue.includes(newest.id)) {
                  _step2Queue = [newest.id];
                }
                goToStep(2);
                showToast(`Playlist "${newest ? newest.title : ''}" siap di Step 2!`);
              } else {
                showToast(job.message || 'Ekstraksi playlist selesai!');
              }
            }
          } catch (pollErr) {
            console.error('Extraction poll error:', pollErr);
          }
        }, 1000);
      } catch (e) {
        console.error(e);
        showToast('Terjadi kesalahan saat memproses playlist.');
      }
    }

    async function confirmDeletePlaylist(plId, title) {
      const pl = _playlists.find(p => p.id === Number(plId));
      const displayTitle = title || (pl ? pl.title : 'Playlist');
      if (!confirm(`Hapus playlist "${displayTitle}" dari database?`)) return;
      const deleteRemote = confirm(`Hapus juga playlist "${displayTitle}" dari akun YouTube Music Anda?\n\n(Klik 'OK' untuk hapus dari YTM, atau 'Batal' untuk hapus dari database lokal saja)`);
      try {
        const res = await fetch('/api/delete-playlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playlist_id: plId, delete_remote: deleteRemote })
        });
        const data = await res.json();
        showToast(data.message || `Playlist berhasil dihapus${deleteRemote ? ' (termasuk dari YouTube Music)' : ''}.`);
        loadPlaylists();
        refreshStatus();
      } catch (e) {
        console.error(e);
      }
    }

    function openResetDatabaseModal() {
      const modal = document.getElementById('modal-reset-db');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        if (window.lucide) lucide.createIcons();
      }
    }

    function closeResetDatabaseModal() {
      const modal = document.getElementById('modal-reset-db');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function executeResetDatabase() {
      const btn = document.getElementById('btn-execute-reset-db');
      const deleteRemote = document.getElementById('reset-db-remote-chk')?.checked || false;
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span><span>Mengosongkan...</span>';
      }
      try {
        const res = await fetch('/api/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clear_cache: true, delete_remote: deleteRemote })
        });
        const data = await res.json();
        closeResetDatabaseModal();
        showToast(data.message || 'Database berhasil dikosongkan!');
        _selectedTrackIds.clear();
        _selectedPlaylistIds.clear();
        await loadPlaylists();
        await loadTracks();
        refreshStatus();
        goToStep(1);
      } catch (err) {
        console.error('Reset error:', err);
        showToast('Gagal mereset database: ' + err.message, 'error');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span>Ya, Kosongkan Database</span>';
          if (window.lucide) lucide.createIcons();
        }
      }
    }

    async function confirmResetAll() {
      openResetDatabaseModal();
    }

    // ── Theme Management (Transactify Unified Luxury Theme) ─────────────────
    function setTheme(theme) {
      document.documentElement.setAttribute('data-theme', 'transactify');
      document.documentElement.classList.remove('dark');
      localStorage.removeItem('yt2sp_theme');
    }

    // ── Detail Statistik & Performa Modal (View Detail) ───────────────────
    function toggleStatsModal(show) {
      const modal = document.getElementById('modal-stats');
      if (!modal) return;
      if (show) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        refreshStatus();
      } else {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
      if (window.lucide) lucide.createIcons();
    }

    function openStatsModal() {
      toggleStatsModal(true);
    }

    function closeStatsModal() {
      toggleStatsModal(false);
    }

    // ── Theme Popover & Switcher Stubs (Unified Luxury Theme) ──────────────
    function toggleThemePopover() {}
    function toggleThemeModal() {}
    function closeAllThemePopovers() {}
    function resetThemePreview() {}
    function previewThemeHover() {}
    function updateThemeCompactUI() {}
    function updateThemeNodesActiveState() {}
    function selectThemeCompact() {}
    function selectThemeWithAnimation() {}

    // ── Smart Genre Splitter & Auto-Tag API ─────────────────────────────────
    async function copyGenreUris(genreName) {
      try {
        const plId = _activePlaylistId || 'all';
        const res = await fetch(`/api/uris?playlist_id=${plId}&genre=${encodeURIComponent(genreName)}`);
        const data = await res.json();
        if (data.uris && data.uris.length > 0) {
          await navigator.clipboard.writeText(data.uris.join('\n'));
          showToast(`Tersalin ${data.uris.length} URI Spotify untuk genre "${genreName}"!`);
        } else {
          showToast(`Belum ada URI Spotify yang cocok untuk genre "${genreName}".`);
        }
      } catch (err) {
        showToast('Gagal menyalin URI: ' + err.message);
      }
    }

    async function tagGenreAuto() {
      try {
        showToast('Memulai validasi & deteksi genre multi-sumber (iTunes + Deezer + Heuristik)...');
        await fetch('/api/tag-genre', { method: 'POST' });
        refreshStatus();
        setTimeout(async () => {
          await loadPlaylists();
          await loadTracks();
          renderGenreSplitters();
        }, 1500);
      } catch (err) {
        showToast('Gagal memulai tag genre: ' + err.message);
      }
    }

    let _isGenreSplitterOpen = false;

    function toggleGenreSplitter(forceState = null) {
      const body = document.getElementById('history-genre-splitter-body');
      const arrow = document.getElementById('genre-splitter-arrow');
      const hint = document.getElementById('genre-splitter-toggle-hint');
      if (!body) return;

      _isGenreSplitterOpen = (forceState !== null) ? forceState : !_isGenreSplitterOpen;

      if (_isGenreSplitterOpen) {
        body.classList.remove('hidden');
        if (arrow) arrow.style.transform = 'rotate(180deg)';
        if (hint) hint.innerText = 'Tutup Menu';
      } else {
        body.classList.add('hidden');
        if (arrow) arrow.style.transform = 'rotate(0deg)';
        if (hint) hint.innerText = 'Buka Menu';
      }
      if (window.lucide) lucide.createIcons();
    }

    function renderGenreSplitters() {
      let genres = [];
      if (_activePlaylistId && _activePlaylistId !== 'all') {
        if (_tracks && _tracks.length > 0) {
          const map = {};
          _tracks.forEach(t => {
            const gName = (t.genre && t.genre.trim()) ? t.genre.trim() : 'Uncategorized';
            map[gName] = (map[gName] || 0) + 1;
          });
          genres = Object.entries(map).map(([genre, count]) => ({ genre, count })).sort((a, b) => b.count - a.count);
        } else {
          const pl = _playlists.find(p => p.id === Number(_activePlaylistId) || String(p.id) === String(_activePlaylistId) || p.yt_playlist_id === String(_activePlaylistId));
          if (pl && pl.genres && pl.genres.length > 0) genres = pl.genres;
        }
      } else {
        if (_libraryGenres && _libraryGenres.length > 0) {
          genres = _libraryGenres;
        } else if (_tracks && _tracks.length > 0) {
          const map = {};
          _tracks.forEach(t => {
            const gName = (t.genre && t.genre.trim()) ? t.genre.trim() : 'Uncategorized';
            map[gName] = (map[gName] || 0) + 1;
          });
          genres = Object.entries(map).map(([genre, count]) => ({ genre, count })).sort((a, b) => b.count - a.count);
        }
      }

      genres = genres.map(g => {
        if (typeof g === 'object' && g !== null) {
          return {
            genre: g.genre || 'Uncategorized',
            count: Number(g.count || g.track_count || 0)
          };
        }
        return { genre: String(g), count: 0 };
      }).filter(g => g.genre);

      const badge = document.getElementById('genre-splitter-count-badge');
      if (badge) badge.innerText = `${genres.length} ${t('count_genres_suffix', 'Genres')}`;

      // 1. History Filter Dropdown (Milihin Genre)
      const filterEl = document.getElementById('history-genre-filter');
      if (filterEl) {
        filterEl.innerHTML = `<option value="" class="bg-bgCard text-textPrimary">${escapeHtml(t('opt_all_genres_label', 'All Genres'))}</option>` + genres.map(g => `
          <option value="${escapeHtml(g.genre)}" class="bg-bgCard text-textPrimary" ${_genreFilter === g.genre ? 'selected' : ''}>
            ${escapeHtml(g.genre)} (${g.count})
          </option>
        `).join('');
      }

      // 2. History Playlist Filter Dropdown (Milihin Playlist)
      const plFilterEl = document.getElementById('history-playlist-filter');
      if (plFilterEl && _playlists && _playlists.length > 0) {
        plFilterEl.innerHTML = `<option value="all" class="bg-bgCard text-textPrimary">${escapeHtml(t('opt_all_library_tracks', 'All Tracks (Library)'))}</option>` + _playlists.map(p => `
          <option value="${p.id}" class="bg-bgCard text-textPrimary" ${String(_activePlaylistId) === String(p.id) ? 'selected' : ''}>
            ${escapeHtml(p.title)} (${p.track_count || 0})
          </option>
        `).join('');
      }

      // 2. History Genre Splitter Cards (Spotify Playlist Style)
      const chipsEl = document.getElementById('history-genre-chips');
      if (chipsEl) {
        if (genres.length === 0) {
          chipsEl.innerHTML = `
            <div class="col-span-full p-6 text-center rounded-xl bg-bgElevated/40 border border-borderColor/60 text-xs text-textMuted space-y-1.5">
              <i data-lucide="tag" class="w-6 h-6 text-textMuted/60 mx-auto"></i>
              <p class="font-medium text-textSecondary">Belum ada label genre untuk playlist ini.</p>
              <p class="text-[11px] text-textMuted">Klik tombol "Auto-Tag Genre" di atas untuk mendeteksi genre otomatis via iTunes API.</p>
            </div>
          `;
        } else {
          const spotifyGradients = [
            { bg: 'from-[#0d3822] via-[#081e13] to-[#040f09]', border: 'border-emerald-500/30', accent: '#10b981' },
            { bg: 'from-[#2d124d] via-[#1a0a2e] to-[#0d0517]', border: 'border-purple-500/30', accent: '#a855f7' },
            { bg: 'from-[#0f2d4e] via-[#091a2e] to-[#040d17]', border: 'border-sky-500/30', accent: '#38bdf8' },
            { bg: 'from-[#4a1220] via-[#2d0a13] to-[#170509]', border: 'border-rose-500/30', accent: '#fb7185' },
            { bg: 'from-[#45220a] via-[#2a1406] to-[#140a03]', border: 'border-amber-500/30', accent: '#fb923c' },
            { bg: 'from-[#0d3836] via-[#082120] to-[#041010]', border: 'border-teal-500/30', accent: '#2dd4bf' },
            { bg: 'from-[#1c1d4d] via-[#10112e] to-[#080817]', border: 'border-indigo-500/30', accent: '#818cf8' },
            { bg: 'from-[#242933] via-[#161a20] to-[#0b0d10]', border: 'border-slate-500/30', accent: '#94a3b8' }
          ];

          chipsEl.innerHTML = genres.map((g, idx) => {
            const theme = spotifyGradients[idx % spotifyGradients.length];
            const isFilterActive = (_genreFilter === g.genre);
            const initials = g.genre.trim().substring(0, 2).toUpperCase() || 'PL';

            return `
              <div onclick="filterHistoryGenre('${escapeHtml(g.genre)}')" class="group relative flex items-center p-3 rounded-2xl bg-white hover:bg-[#F7F6F2] border ${isFilterActive ? 'border-spotifyGreen ring-2 ring-spotifyGreen/20' : 'border-black/[0.06] hover:border-black/15'} transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md select-none">
                <!-- Mini Spotify Album / Playlist Cover -->
                <div class="relative w-11 h-11 rounded-lg bg-gradient-to-br ${theme.bg} border ${theme.border} p-1 shadow-md flex flex-col justify-between overflow-hidden flex-shrink-0">
                  <div class="flex justify-between items-center opacity-70">
                    <span class="text-[6px] font-mono font-bold tracking-widest text-white/80">GENRE</span>
                    <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${theme.accent};"></span>
                  </div>
                  <span class="text-[10px] font-black tracking-tight text-white/90 truncate">${escapeHtml(initials)}</span>
                </div>

                <!-- Playlist / Genre Details -->
                <div class="ml-2.5 min-w-0 flex-1">
                  <div class="flex items-center space-x-1.5">
                    <span class="text-xs font-bold text-textPrimary truncate group-hover:text-spotifyGreen transition-colors" title="${escapeHtml(g.genre)}">${escapeHtml(g.genre)}</span>
                    ${isFilterActive ? '<span class="w-1.5 h-1.5 rounded-full bg-spotifyGreen animate-pulse"></span>' : ''}
                  </div>
                  <p class="text-[10px] text-textMuted font-mono mt-0.5">${g.count} lagu Spotify</p>
                </div>

                <!-- Spotify 1-Click Copy Button -->
                <button onclick="event.stopPropagation(); copyGenreUris('${escapeHtml(g.genre)}')" title="Salin URI Spotify untuk genre ${escapeHtml(g.genre)}" class="ml-1.5 px-2.5 py-1.5 rounded-lg bg-spotifyGreen/15 hover:bg-spotifyGreen text-spotifyGreen hover:text-black border border-spotifyGreen/30 text-[11px] font-semibold flex items-center space-x-1 transition shadow-sm flex-shrink-0">
                  <i data-lucide="copy" class="w-3 h-3"></i>
                  <span class="text-[10px] hidden xs:inline">Salin URI</span>
                </button>
              </div>
            `;
          }).join('');
        }
      }

      // 3. Step 5 Genre Splitter Cards
      const step5El = document.getElementById('step5-genre-splitter-container');
      if (step5El) {
        if (genres.length === 0) {
          step5El.innerHTML = '<p class="col-span-full text-xs text-textMuted">Seluruh lagu telah dimigrasikan.</p>';
        } else {
          step5El.innerHTML = genres.map(g => `
            <div class="p-3 rounded-xl bg-bgCard border border-borderColor flex items-center justify-between space-x-2 shadow-sm">
              <div class="min-w-0">
                <p class="text-xs font-semibold text-textPrimary truncate">${escapeHtml(g.genre)}</p>
                <p class="text-[10px] text-textMuted font-mono">${g.count} lagu siap salin</p>
              </div>
              <button onclick="copyGenreUris('${escapeHtml(g.genre)}')" class="px-2.5 py-1.5 rounded-lg bg-spotifyGreen hover:bg-spotifyGreen/90 text-black text-xs font-semibold flex items-center space-x-1 shadow-sm flex-shrink-0">
                <i data-lucide="copy" class="w-3 h-3"></i>
                <span>Salin</span>
              </button>
            </div>
          `).join('');
        }
      }

      if (window.lucide) lucide.createIcons();
    }

    // ── Helper Functions ───────────────────────────────────────────────

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // ── Low-Spec / Potato Laptop Performance Mode Functions ────────────────
    function setPerformanceMode(enabled, notify = true) {
      _isPerfMode = !!enabled;
      document.documentElement.setAttribute('data-performance-mode', _isPerfMode ? 'true' : 'false');
      localStorage.setItem('yt2sp_perf_mode', _isPerfMode ? 'true' : 'false');

      // 1. Sidebar indicators
      const sideStatus = document.getElementById('sidebar-perf-status');
      const sideDot = document.getElementById('sidebar-perf-dot');
      const sideIcon = document.getElementById('sidebar-perf-icon');
      if (sideStatus) {
        sideStatus.innerText = _isPerfMode ? 'Aktif' : 'Off';
        sideStatus.className = _isPerfMode ? 'text-[11px] font-bold text-statusSuccess' : 'text-[11px] font-semibold text-textMuted';
      }
      if (sideDot) {
        sideDot.className = _isPerfMode ? 'w-2 h-2 rounded-full bg-statusSuccess ring-2 ring-statusSuccess/30' : 'w-2 h-2 rounded-full bg-borderColor';
      }
      if (sideIcon) {
        sideIcon.className = _isPerfMode ? 'w-3.5 h-3.5 text-statusSuccess' : 'w-3.5 h-3.5 text-textMuted';
      }

      // 2. Settings card indicators
      const setBadge = document.getElementById('settings-perf-badge');
      const setText = document.getElementById('settings-perf-toggle-text');
      const setSwitch = document.getElementById('settings-perf-switch');
      const setKnob = document.getElementById('settings-perf-knob');
      if (setBadge) setBadge.classList.toggle('hidden', !_isPerfMode);
      if (setText) setText.innerText = _isPerfMode ? 'Nonaktifkan Mode Kentang' : 'Aktifkan Mode Kentang';
      if (setSwitch) {
        setSwitch.className = _isPerfMode ? 'w-8 h-4 rounded-full bg-statusSuccess relative transition p-0.5' : 'w-8 h-4 rounded-full bg-borderColor/80 relative transition p-0.5';
      }
      if (setKnob) {
        setKnob.className = _isPerfMode ? 'w-3 h-3 rounded-full bg-black transition translate-x-4' : 'w-3 h-3 rounded-full bg-textMuted transition translate-x-0';
      }

      if (notify) {
        showToast(_isPerfMode ? '⚡ Mode Kentang Aktif: Animasi & blur dimatikan, web super ringan!' : 'Mode Normal Aktif: Efek grafis & animasi dipulihkan.');
      }
      if (window.lucide) lucide.createIcons();
    }

    function togglePerformanceMode() {
      setPerformanceMode(!_isPerfMode, true);
    }

    // ── App Initialization ─────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', () => {
      if (window.lucide) {
        try { lucide.createIcons(); } catch (e) { console.warn('Lucide initial init error:', e); }
      }
      try {
        const savedTheme = localStorage.getItem('yt2sp_theme') || 'dark';
        setTheme(savedTheme);
        const savedPerf = localStorage.getItem('yt2sp_perf_mode') === 'true';
        setPerformanceMode(savedPerf, false);
        const savedLang = localStorage.getItem('yt2sp_lang') || 'en';
        changeLanguage(savedLang);
        updateMigrationDirectionUI();
        initSidebarAutoCollapse();
        // Scroll listener for liquid glass header transition on Overview
        window.addEventListener('scroll', () => {
          if (_currentView === 'overview') {
            const headerEl = document.getElementById('main-header');
            const brandTitleEl = document.getElementById('header-brand-title');
            const brandSubtitleEl = document.getElementById('header-brand-subtitle');
            const topNavEl = document.getElementById('top-nav-capsule');
            const mobToggleEl = document.getElementById('mobile-sidebar-toggle');
            const isPastHero = window.scrollY > (window.innerHeight * 0.75);

            if (isPastHero) {
              if (headerEl) headerEl.className = "h-20 border-b border-black/[0.08] bg-[#F7F6F2]/95 backdrop-blur-xl sticky top-0 z-40 px-4 md:px-8 flex items-center justify-between transition-all duration-300 shadow-xs";
              if (brandTitleEl) brandTitleEl.className = "font-bold tracking-tight text-base sm:text-lg text-[#121614] font-sans block leading-none";
              if (brandSubtitleEl) brandSubtitleEl.className = "hidden sm:block text-[10px] text-[#84938B] font-mono tracking-wider";
              if (topNavEl) topNavEl.className = "hidden md:flex items-center p-1 rounded-full bg-white/90 backdrop-blur-md border border-black/[0.07] shadow-sm space-x-1";
              if (mobToggleEl) mobToggleEl.className = "md:hidden text-[#121614] hover:text-black p-1.5 rounded-lg border border-black/10 bg-black/5 shadow-sm";
              const navIds = ['overview', 'playlists', 'transfer', 'history', 'accounts', 'guide', 'settings'];
              navIds.forEach(id => {
                const btn = document.getElementById(`top-nav-${id}`);
                if (btn && id !== 'overview') btn.className = "top-nav-btn pill-tab btn-motion px-3.5 py-1.5 rounded-full text-xs font-medium text-[#526058] hover:text-[#121614] hover:bg-black/[0.04]";
              });
            } else {
              if (headerEl) headerEl.className = "h-20 border-b border-white/20 bg-white/15 backdrop-blur-xl sticky top-0 z-40 px-4 md:px-8 flex items-center justify-between transition-all duration-300 shadow-[0_4px_30px_rgba(0,0,0,0.06)]";
              if (brandTitleEl) brandTitleEl.className = "font-bold tracking-tight text-base sm:text-lg text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)] font-sans block leading-none";
              if (brandSubtitleEl) brandSubtitleEl.className = "hidden sm:block text-[10px] text-white/85 font-mono tracking-wider drop-shadow-xs";
              if (topNavEl) topNavEl.className = "hidden md:flex items-center p-1 rounded-full bg-white/20 backdrop-blur-xl border border-white/30 shadow-md space-x-1";
              if (mobToggleEl) mobToggleEl.className = "md:hidden text-white/90 hover:text-white p-1.5 rounded-lg border border-white/20 bg-white/10 backdrop-blur-md shadow-sm";
              const navIds = ['overview', 'playlists', 'transfer', 'history', 'accounts', 'guide', 'settings'];
              navIds.forEach(id => {
                const btn = document.getElementById(`top-nav-${id}`);
                if (btn && id !== 'overview') btn.className = "top-nav-btn pill-tab btn-motion px-3.5 py-1.5 rounded-full text-xs font-medium text-white/90 hover:text-white hover:bg-white/20";
              });
            }
          }
        });

        refreshStatus();
        loadPlaylists();
        checkYTMAuthStatus();
        const initialHash = window.location.hash.replace('#', '');
        if (initialHash && ['overview', 'playlists', 'transfer', 'history', 'accounts', 'guide', 'settings'].includes(initialHash)) {
          switchView(initialHash);
        }
      } catch (err) {
        console.error('Initialization error in DOMContentLoaded:', err);
      } finally {
        if (window.lucide) lucide.createIcons();
      }

      // Global Modal Dismissal: Escape key and backdrop clicks
      window.closeAllModals = function() {
        if (typeof toggleThemeModal === 'function') toggleThemeModal(false);
        if (typeof closeAllThemePopovers === 'function') closeAllThemePopovers();
        if (typeof toggleStatsModal === 'function') toggleStatsModal(false);
        if (typeof closeAlternativeModal === 'function') closeAlternativeModal();
        if (typeof closeManualModal === 'function') closeManualModal();
        if (typeof closeChunksModal === 'function') closeChunksModal();
        if (typeof closeDeleteTrackModal === 'function') closeDeleteTrackModal();
        if (typeof closeCopyTracksModal === 'function') closeCopyTracksModal();
        if (typeof closeGroupSplitterModal === 'function') closeGroupSplitterModal();
      };

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'Esc') {
          window.closeAllModals();
        }
      });

      // Global Backdrop click delegate: Exit modal when clicking dark overlay outside dialog card
      document.querySelectorAll('[id^="modal-"]').forEach(modalEl => {
        modalEl.addEventListener('click', (e) => {
          if (e.target === modalEl) {
            window.closeAllModals();
          }
        });
      });
    });
