    // ── Smart Group Playlist Builder (Pemisah Kategori / Mood) ──────────────────
    let _parsedGroups = [];
    let _groupDebounceTimer = null;
    let _manualLinkedTrackUris = {};
    window._priorityReviewTrackIds = new Set();
    window._priorityReviewTitles = new Set();

    function _extractSpotifyId(input) {
      if (!input) return '';
      const s = String(input).trim();
      const m1 = s.match(/track[\/:]([a-zA-Z0-9]{22})/);
      if (m1) return m1[1];
      const m2 = s.match(/^[a-zA-Z0-9]{22}$/);
      if (m2) return m2[0];
      return '';
    }

    function openGroupSplitterModal() {
      const modal = document.getElementById('modal-group-splitter');
      if (!modal) return;
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      if (document.getElementById('group-splitter-input')?.value.trim()) {
        processGroupedText();
      }
      if (window.lucide) lucide.createIcons();
    }

    function closeGroupSplitterModal() {
      const modal = document.getElementById('modal-group-splitter');
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function clearGroupInput() {
      const input = document.getElementById('group-splitter-input');
      if (input) input.value = '';
      processGroupedText();
    }

    function loadGroupExample(type) {
      const input = document.getElementById('group-splitter-input');
      if (!input) return;
      if (type === 'genre') {
        input.value = `🎸 Indie Pop / Alternative Pop
1. Penelope
2. Elvis (feat. Brendan Yates)
3. Handsome
4. Hannah Montana
5. Boyfriend

🎹 Indie Rock
1. Iron Man
2. Empty Stage
3. Grandma Song

🎧 Indie Soul / Alternative R&B
1. Indecision (feat. Daniel Caesar)
2. The Colosseum (feat. Mustafa)

🌙 Alternative Pop / Dream Pop
1. Roleplay
2. Dream Fatigue`;
      } else if (type === 'mood') {
        input.value = `🌙 Slow / Relaxed
Lagu yang cenderung santai, mellow, atau tidak terlalu agresif temponya.
1. Penelope
2. Grandma Song
3. Hannah Montana
4. Boyfriend
5. Indecision (feat. Daniel Caesar)
6. Dream Fatigue

💓 Upbeat / Energetic
Lagu yang terasa lebih hidup, punya dorongan ritme, atau lebih bikin kepala ikut bergerak.
1. Elvis (feat. Brendan Yates)
2. Handsome
3. Iron Man
4. The Colosseum (feat. Mustafa)
5. Empty Stage
6. Roleplay`;
      }
      processGroupedText();
    }

    function debounceProcessGroups() {
      clearTimeout(_groupDebounceTimer);
      _groupDebounceTimer = setTimeout(processGroupedText, 250);
    }

    const TRACK_PREFIX_REGEX = /^(?:no\.?|#|track)?\s*\d+(?:\.|\)|(?:\s*[\—\–\-]\s*)|\s+(?!\d{1,2}(?:am|pm|\:)))\s*/i;

    function _cleanTrackLine(line) {
      if (!line) return '';
      return line.replace(TRACK_PREFIX_REGEX, '').trim();
    }

    function _normalizeTrackString(str) {
      return (str || '')
        .toLowerCase()
        .replace(/\[.*?\]|\(.*?\)/g, '')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function _strMatch(a, b) {
      if (!a || !b) return false;
      if (a === b) return true;
      if (a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a))) return true;
      return false;
    }

    function _extractTitleAndArtist(line) {
      const clean = _cleanTrackLine(line);
      if (!clean) return { title: '', artist: '' };
      // Standard track separators only: —, –, -, |
      const parts = clean.split(/\s*[\—\–\-\|]\s*/).filter(Boolean);
      if (parts.length >= 2) {
        return {
          title: parts[0].trim(),
          artist: parts.slice(1).join(' ').trim()
        };
      }
      return { title: clean, artist: '' };
    }

    function _findTrackInLibrary(rawName, library) {
      if (!rawName || !library || library.length === 0) return null;
      const clean = _cleanTrackLine(rawName);
      const normRaw = _normalizeTrackString(clean);
      const rawLower = clean.toLowerCase();

      // 1. Direct exact or lowercase match
      let found = library.find(t => {
        const tLower = (t.title || '').toLowerCase();
        const rLower = (t.result_title || '').toLowerCase();
        return (tLower && tLower === rawLower) || (rLower && rLower === rawLower);
      });
      if (found) return found;

      // 2. Title & Artist split with separators: —, –, -, =, :, ;, ,, .
      const { title, artist } = _extractTitleAndArtist(rawName);
      const pTitle = _normalizeTrackString(title);
      const pArtist = _normalizeTrackString(artist);

      if (pTitle && pTitle.length >= 2) {
        found = library.find(t => {
          const nt = _normalizeTrackString(t.title);
          const nr = _normalizeTrackString(t.result_title);
          const na = _normalizeTrackString(t.ascii_title);
          const nra = _normalizeTrackString(t.ascii_result);
          if (nt === pTitle || nr === pTitle || na === pTitle || nra === pTitle) return true;
          if (_strMatch(pTitle, nt) || _strMatch(pTitle, nr) || _strMatch(pTitle, na) || _strMatch(pTitle, nra)) return true;
          return false;
        });
        if (found) return found;
      }

      // Check inverted: if pArtist was entered as title
      if (pArtist && pArtist.length >= 2) {
        found = library.find(t => {
          const nt = _normalizeTrackString(t.title);
          const nr = _normalizeTrackString(t.result_title);
          const na = _normalizeTrackString(t.ascii_title);
          const nra = _normalizeTrackString(t.ascii_result);
          if (nt === pArtist || nr === pArtist || na === pArtist || nra === pArtist) return true;
          if (_strMatch(pArtist, nt) || _strMatch(pArtist, nr) || _strMatch(pArtist, na) || _strMatch(pArtist, nra)) return true;
          return false;
        });
        if (found) return found;
      }

      // 3. Normalized full title match (strip brackets, punctuation)
      if (normRaw && normRaw.length >= 3) {
        found = library.find(t => {
          const nt = _normalizeTrackString(t.title);
          const nr = _normalizeTrackString(t.result_title);
          const na = _normalizeTrackString(t.ascii_title);
          return _strMatch(normRaw, nt) || _strMatch(normRaw, nr) || _strMatch(normRaw, na);
        });
        if (found) return found;
      }

      // 4. Token overlap (if at least 2 words match)
      const rawTokens = normRaw.split(' ').filter(w => w.length >= 2);
      if (rawTokens.length >= 2) {
        let bestT = null;
        let bestOverlap = 0;
        library.forEach(t => {
          const tTokens = new Set(_normalizeTrackString(t.title + ' ' + (t.ascii_title || '')).split(' ').filter(w => w.length >= 2));
          let overlap = 0;
          rawTokens.forEach(w => { if (tTokens.has(w)) overlap++; });
          if (overlap >= 2 && overlap > bestOverlap) {
            bestOverlap = overlap;
            bestT = t;
          }
        });
        if (bestT) return bestT;
      }

      return null;
    }

    function parseGroupedPlaylistText(rawText, library = []) {
      const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
      const groups = [];
      let current = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        const hasTrackSeparator = /[\—\–\-\|]/.test(line);
        const hasNumberPrefix = TRACK_PREFIX_REGEX.test(line);

        const isExplicitHeader = (!hasTrackSeparator && !hasNumberPrefix) && (
          /^#{1,6}\s+/.test(line) ||
          line.endsWith(':') ||
          /^\p{Extended_Pictographic}/u.test(line)
        );

        const matchedTrack = _findTrackInLibrary(line, library);
        const isTrack = Boolean(matchedTrack) || hasNumberPrefix || hasTrackSeparator;

        const isFirstLineTitle = (i === 0 && !isTrack && lines.length > 1);

        if (isExplicitHeader || isFirstLineTitle) {
          const cleanTitle = line.replace(/^#{1,6}\s+/, '').replace(/:$/, '').trim();
          current = {
            title: cleanTitle,
            description: '',
            rawTracks: []
          };
          groups.push(current);
          continue;
        }

        if (!current) {
          current = {
            title: '🎵 Playlist Kustom',
            description: '',
            rawTracks: []
          };
          groups.push(current);
        }

        const cleanTrack = _cleanTrackLine(line);
        current.rawTracks.push(cleanTrack || line);
      }

      return groups;
    }

    async function processGroupedText() {
      const text = document.getElementById('group-splitter-input')?.value || '';
      const listEl = document.getElementById('group-splitter-results-list');
      const badgeEl = document.getElementById('group-splitter-summary-badge');
      if (!listEl) return;

      if (!text.trim()) {
        _parsedGroups = [];
        if (badgeEl) badgeEl.innerText = '0 grup terdeteksi';
        listEl.innerHTML = `
          <div class="p-6 text-center text-xs text-textMuted border border-dashed border-borderColor rounded-xl space-y-1">
            <i data-lucide="layers" class="w-5 h-5 mx-auto text-textMuted/60 mb-1"></i>
            <p>Tempel daftar lagu per kategori di atas untuk melihat pratinjau playlist otomatis.</p>
          </div>
        `;
        if (window.lucide) lucide.createIcons();
        return;
      }

      // Ensure library pool is available
      if (!_allLibraryTracksCache || _allLibraryTracksCache.length === 0) {
        try {
          const res = await fetch('/api/tracks?playlist_id=all');
          const data = await res.json();
          _allLibraryTracksCache = data.tracks || _tracks || [];
        } catch (e) {
          _allLibraryTracksCache = _tracks || [];
        }
      }

      const library = (_allLibraryTracksCache && _allLibraryTracksCache.length > 0) ? _allLibraryTracksCache : (_tracks || []);
      const parsed = parseGroupedPlaylistText(text, library);

      // Match tracks against library with manual links support
      _parsedGroups = parsed.map(g => {
        const matchedItems = g.rawTracks.map(rawName => {
          const found = _findTrackInLibrary(rawName, library);
          const { title: extTitle, artist: extArtist } = _extractTitleAndArtist(rawName);
          const tTitle = found?.title || found?.result_title || extTitle || rawName;
          const tArtist = found ? (Array.isArray(found.artists) ? found.artists.join(', ') : (found.result_artist || '')) : extArtist;

          const normT = _normalizeTrackString(tTitle);
          const normR = _normalizeTrackString(rawName);
          const manualSpId = _manualLinkedTrackUris[normT] || _manualLinkedTrackUris[normR] || '';

          const spotifyId = manualSpId || found?.spotify_id || '';

          return {
            rawName,
            track: found || null,
            video_id: found?.video_id || null,
            title: tTitle,
            artist: tArtist,
            spotify_id: spotifyId,
            spotify_uri: spotifyId ? `spotify:track:${spotifyId}` : null
          };
        });

        const validUris = matchedItems.filter(item => item.spotify_uri).map(item => item.spotify_uri);
        const validVideoIds = matchedItems.filter(item => item.video_id).map(item => item.video_id);

        return {
          title: g.title,
          description: g.description,
          items: matchedItems,
          uris: validUris,
          video_ids: validVideoIds,
          total: matchedItems.length,
          matchedCount: validUris.length
        };
      });

      // Synchronize priority review set with all unmatched tracks
      if (!window._priorityReviewTrackIds) window._priorityReviewTrackIds = new Set();
      if (!window._priorityReviewTitles) window._priorityReviewTitles = new Set();
      _parsedGroups.forEach(g => {
        g.items.forEach(it => {
          if (!it.spotify_uri) {
            if (it.video_id) window._priorityReviewTrackIds.add(it.video_id);
            const nt = _normalizeTrackString(it.title);
            if (nt) window._priorityReviewTitles.add(nt);
            const nr = _normalizeTrackString(it.rawName);
            if (nr) window._priorityReviewTitles.add(nr);
          }
        });
      });

      renderGroupSplitterResults();
    }

    function renderGroupSplitterResults() {
      const listEl = document.getElementById('group-splitter-results-list');
      const badgeEl = document.getElementById('group-splitter-summary-badge');
      if (!listEl) return;

      let totalMatchedAll = 0;
      let totalTracksAll = 0;
      _parsedGroups.forEach(g => {
        g.uris = g.items.filter(it => it.spotify_uri).map(it => it.spotify_uri);
        g.video_ids = g.items.filter(it => it.video_id).map(it => it.video_id);
        g.matchedCount = g.uris.length;
        totalTracksAll += g.total;
        totalMatchedAll += g.matchedCount;
      });

      const totalUnmatchedAll = totalTracksAll - totalMatchedAll;

      if (badgeEl) {
        badgeEl.innerText = `${_parsedGroups.length} grup • ${totalTracksAll} lagu (${totalMatchedAll} URI Spotify Siap)`;
      }

      if (_parsedGroups.length === 0) {
        listEl.innerHTML = '<div class="p-6 text-center text-xs text-textMuted border border-dashed border-borderColor rounded-xl">Tidak ada grup atau lagu yang terdeteksi. Pastikan format ada judul grup atau baris nomor lagu.</div>';
        return;
      }

      const alertBannerHtml = totalUnmatchedAll > 0 ? `
        <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-200 shadow-sm">
          <div class="flex items-center space-x-2.5 min-w-0">
            <div class="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0 border border-amber-500/30">
              <i data-lucide="alert-circle" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <p class="font-semibold text-textPrimary text-xs">${totalUnmatchedAll} Lagu Belum Dicocokkan / Perlu Verifikasi</p>
              <p class="text-[11px] text-textSecondary">Tautkan link Spotify langsung di bawah tanpa keluar, atau buka tab Review Studio.</p>
            </div>
          </div>
          <button onclick="jumpToReviewForUnmatched()" class="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center space-x-1.5 transition flex-shrink-0 shadow-xs">
            <span>Buka di Tab Needs Review (${totalUnmatchedAll})</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      ` : '';

      const groupsHtml = _parsedGroups.map((group, gIdx) => {
        const isAllMatched = group.matchedCount === group.total && group.total > 0;
        const matchPct = group.total > 0 ? Math.round((group.matchedCount / group.total) * 100) : 0;
        const descHtml = group.description ? `
          <div class="px-3 py-1.5 rounded-lg bg-bgCard/60 border border-borderColor/40 text-[11px] text-textSecondary italic">
            “${escapeHtml(group.description)}”
          </div>
        ` : '';

        const itemsHtml = group.items.map((item, iIdx) => {
          const hasUri = Boolean(item.spotify_uri);
          return `
            <div class="rounded-lg ${hasUri ? 'bg-bgCard/40' : 'bg-amber-500/5 border border-amber-500/20'} p-2 text-xs nav-transition">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center space-x-2 min-w-0 pr-2">
                  <span class="text-[10px] font-mono text-textMuted w-4 flex-shrink-0">${iIdx + 1}.</span>
                  <div class="min-w-0">
                    <span class="font-medium text-textPrimary truncate block">${escapeHtml(item.title)}</span>
                    ${item.artist ? `<span class="text-[10px] text-textMuted truncate block">${escapeHtml(item.artist)}</span>` : ''}
                  </div>
                </div>
                <div class="flex items-center space-x-1.5 flex-shrink-0">
                  ${hasUri ? `
                    <span class="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-spotifyGreen/15 text-spotifyGreen border border-spotifyGreen/30 flex items-center space-x-1">
                      <i data-lucide="check" class="w-3.5 h-3.5"></i>
                      <span>Cocok Spotify</span>
                    </span>
                  ` : `
                    <button onclick="toggleInlineLinkBox(${gIdx}, ${iIdx})" class="px-2 py-0.5 rounded bg-spotifyGreen/15 hover:bg-spotifyGreen/25 text-spotifyGreen border border-spotifyGreen/30 text-[10px] font-medium flex items-center space-x-1 transition shadow-xs" title="Tautkan link Spotify langsung di sini">
                      <i data-lucide="link" class="w-3 h-3"></i>
                      <span>+ Tautkan Link</span>
                    </button>
                    <button onclick="jumpToReviewForTrack(${gIdx}, ${iIdx})" class="p-1 rounded hover:bg-bgCard text-textMuted hover:text-amber-400 transition" title="Buka dan verifikasi di Review Studio">
                      <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                    </button>
                  `}
                </div>
              </div>

              <!-- Inline Spotify Link Input Box -->
              <div id="inline-link-box-${gIdx}-${iIdx}" class="hidden mt-2 pt-2 border-t border-borderColor/60">
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div class="flex-1 flex items-center space-x-1.5 bg-bgElevated px-2 py-1.5 rounded-lg border border-borderColor focus-within:border-spotifyGreen/60">
                    <i data-lucide="link" class="w-3.5 h-3.5 text-spotifyGreen flex-shrink-0"></i>
                    <input type="text" id="inline-link-val-${gIdx}-${iIdx}" placeholder="Tempel link Spotify (https://open.spotify.com/track/...)" class="w-full bg-transparent text-xs text-textPrimary focus:outline-none" onkeydown="if(event.key==='Enter') saveInlineTrackLink(${gIdx}, ${iIdx})">
                  </div>
                  <div class="flex items-center space-x-1.5 justify-end">
                    <button onclick="saveInlineTrackLink(${gIdx}, ${iIdx})" class="px-2.5 py-1.5 text-xs rounded-lg bg-spotifyGreen text-black font-semibold hover:brightness-105 transition flex items-center space-x-1 shadow-xs">
                      <i data-lucide="check" class="w-3 h-3"></i>
                      <span>Simpan</span>
                    </button>
                    <button onclick="toggleInlineLinkBox(${gIdx}, ${iIdx})" class="px-2.5 py-1.5 text-xs rounded-lg hover:bg-bgCard text-textMuted transition">
                      Batal
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');

        return `
          <div class="p-4 rounded-xl bg-bgElevated border ${isAllMatched ? 'border-spotifyGreen/40' : 'border-borderColor'} space-y-3 shadow-sm nav-transition">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-borderColor/60 pb-2.5">
              <div class="space-y-0.5 min-w-0">
                <div class="flex items-center space-x-2">
                  <h4 class="text-xs md:text-sm font-bold text-textPrimary truncate">${escapeHtml(group.title)}</h4>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded-full ${isAllMatched ? 'bg-spotifyGreen/20 text-spotifyGreen border border-spotifyGreen/30' : 'bg-bgCard text-textMuted border border-borderColor'}">
                    ${group.matchedCount}/${group.total} Lagu Siap (${matchPct}%)
                  </span>
                </div>
              </div>
              <div class="flex items-center space-x-2 flex-shrink-0">
                <button onclick="copyGroupSpotifyUris(${gIdx})" class="px-2.5 py-1.5 rounded-lg bg-bgCard hover:bg-borderColor text-textPrimary border border-borderColor text-xs font-semibold flex items-center space-x-1.5 transition" title="Salin URI Spotify khusus untuk grup ini agar bisa langsung di Ctrl+V">
                  <svg class="w-3.5 h-3.5 text-spotifyGreen" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.494 17.306c-.215.353-.676.466-1.028.252-2.82-1.722-6.368-2.112-10.55-1.156-.402.092-.803-.16-.895-.562-.092-.403.16-.803.562-.896 4.582-1.047 8.508-.598 11.66 1.334.352.214.465.675.251 1.028zm1.467-3.26c-.27.44-.848.58-1.288.31-3.227-1.983-8.146-2.557-11.96-1.398-.498.15-1.024-.132-1.175-.63-.15-.499.132-1.025.63-1.176 4.364-1.324 9.782-.685 13.483 1.596.44.27.58.848.31 1.288zm.126-3.414c-3.87-2.298-10.254-2.51-13.934-1.393-.593.18-1.22-.162-1.4-.755-.18-.593.163-1.22.756-1.4 4.23-1.284 11.278-1.034 15.75 1.62.533.316.707 1.01.392 1.543-.316.534-1.01.708-1.564.385z"/></svg>
                  <span>Salin URI</span>
                </button>
                <button onclick="saveSingleGroupPlaylist(${gIdx})" class="px-2.5 py-1.5 rounded-lg bg-spotifyGreen text-black text-xs font-semibold flex items-center space-x-1 hover:brightness-105 transition" title="Simpan sebagai playlist di aplikasi ini">
                  <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                  <span>Buat di App</span>
                </button>
              </div>
            </div>
            ${descHtml}
            <div class="space-y-1.5 max-h-56 overflow-y-auto custom-scroll pr-1">
              ${itemsHtml}
            </div>
          </div>
        `;
      }).join('');

      listEl.innerHTML = alertBannerHtml ? `${alertBannerHtml}${groupsHtml}` : groupsHtml;

      if (window.lucide) lucide.createIcons();
    }

    function toggleInlineLinkBox(gIdx, iIdx) {
      const box = document.getElementById(`inline-link-box-${gIdx}-${iIdx}`);
      if (!box) return;
      box.classList.toggle('hidden');
      if (!box.classList.contains('hidden')) {
        const inp = document.getElementById(`inline-link-val-${gIdx}-${iIdx}`);
        if (inp) {
          inp.focus();
          inp.select();
        }
      }
      if (window.lucide) lucide.createIcons();
    }

    async function saveInlineTrackLink(gIdx, iIdx) {
      const inputEl = document.getElementById(`inline-link-val-${gIdx}-${iIdx}`);
      const val = inputEl ? inputEl.value.trim() : '';
      const spId = _extractSpotifyId(val);
      if (!spId) {
        showToast('Format link Spotify tidak valid. Gunakan URL https://open.spotify.com/track/... atau Spotify URI.');
        return;
      }

      const item = _parsedGroups[gIdx]?.items[iIdx];
      if (!item) return;

      item.spotify_id = spId;
      item.spotify_uri = `spotify:track:${spId}`;

      const normT = _normalizeTrackString(item.title);
      const normR = _normalizeTrackString(item.rawName);
      if (normT) _manualLinkedTrackUris[normT] = spId;
      if (normR) _manualLinkedTrackUris[normR] = spId;

      if (item.video_id && window._priorityReviewTrackIds) {
        window._priorityReviewTrackIds.delete(item.video_id);
      }
      if (normT && window._priorityReviewTitles) {
        window._priorityReviewTitles.delete(normT);
      }

      // If video_id exists in database, persist manual match to DB
      if (item.video_id) {
        try {
          await fetch('/api/review', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              video_id: item.video_id,
              action: 'manual',
              spotify_id: spId
            })
          });
        } catch (e) {
          console.warn('Gagal sync link ke database:', e);
        }
      }

      showToast(`Link Spotify untuk "${item.title}" berhasil ditautkan!`);
      renderGroupSplitterResults();
    }

    function jumpToReviewForUnmatched() {
      if (!window._priorityReviewTrackIds) window._priorityReviewTrackIds = new Set();
      if (!window._priorityReviewTitles) window._priorityReviewTitles = new Set();

      let unCount = 0;
      _parsedGroups.forEach(g => {
        g.items.forEach(it => {
          if (!it.spotify_uri) {
            unCount++;
            if (it.video_id) window._priorityReviewTrackIds.add(it.video_id);
            const nt = _normalizeTrackString(it.title);
            if (nt) window._priorityReviewTitles.add(nt);
            const nr = _normalizeTrackString(it.rawName);
            if (nr) window._priorityReviewTitles.add(nr);
          }
        });
      });

      closeGroupSplitterModal();
      switchView('history');
      filterHistoryStatus('needs_review');
      showToast(`${unCount} lagu belum dicocokkan diprioritaskan di baris paling atas.`);
    }

    function jumpToReviewForTrack(gIdx, iIdx) {
      const item = _parsedGroups[gIdx]?.items[iIdx];
      if (!item) return;

      if (!window._priorityReviewTrackIds) window._priorityReviewTrackIds = new Set();
      if (!window._priorityReviewTitles) window._priorityReviewTitles = new Set();
      if (item.video_id) window._priorityReviewTrackIds.add(item.video_id);
      const nt = _normalizeTrackString(item.title);
      if (nt) window._priorityReviewTitles.add(nt);
      const nr = _normalizeTrackString(item.rawName);
      if (nr) window._priorityReviewTitles.add(nr);

      closeGroupSplitterModal();
      switchView('history');
      filterHistoryStatus('needs_review');
      showToast(`Lagu "${item.title}" diprioritaskan di baris paling atas.`);
    }

    async function copyGroupSpotifyUris(gIdx) {
      const group = _parsedGroups[gIdx];
      if (!group || !group.uris || group.uris.length === 0) {
        showToast('Tidak ada URI Spotify yang cocok untuk grup ini.');
        return;
      }
      await navigator.clipboard.writeText(group.uris.join('\n'));
      showToast(`${group.uris.length} URI Spotify untuk "${group.title}" tersalin! Buka Spotify Desktop dan tekan Ctrl+V.`);
    }

    async function saveSingleGroupPlaylist(gIdx) {
      const group = _parsedGroups[gIdx];
      if (!group || !group.video_ids || group.video_ids.length === 0) {
        showToast('Belum ada lagu yang teridentifikasi di database untuk grup ini.');
        return;
      }
      try {
        const res = await fetch('/api/create-grouped-playlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: group.title,
            description: group.description,
            video_ids: group.video_ids
          })
        });
        const data = await res.json();
        if (data.status === 'ok') {
          showToast(`Playlist "${group.title}" (${group.video_ids.length} lagu) berhasil dibuat di app!`);
          loadPlaylists();
        } else {
          showToast(data.error || 'Gagal membuat playlist.');
        }
      } catch (err) {
        showToast('Error: ' + err.message);
      }
    }

    async function saveAllGroupPlaylists() {
      if (!_parsedGroups || _parsedGroups.length === 0) {
        showToast('Tidak ada grup playlist untuk dibuat.');
        return;
      }
      const validGroups = _parsedGroups.filter(g => g.video_ids && g.video_ids.length > 0);
      if (validGroups.length === 0) {
        showToast('Tidak ada grup dengan lagu yang cocok di database.');
        return;
      }
      try {
        const payload = validGroups.map(g => ({
          title: g.title,
          description: g.description,
          video_ids: g.video_ids
        }));
        const res = await fetch('/api/create-grouped-playlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ groups: payload })
        });
        const data = await res.json();
        if (data.status === 'ok') {
          showToast(`${data.created.length} playlist berhasil dibuat di aplikasi!`);
          await loadPlaylists();
          closeGroupSplitterModal();
          switchView('playlists');
        } else {
          showToast(data.error || 'Gagal membuat playlist.');
        }
      } catch (err) {
        showToast('Error: ' + err.message);
      }
    }

    async function copyAllGroupsFormatted() {
      if (!_parsedGroups || _parsedGroups.length === 0) {
        showToast('Tidak ada grup untuk disalin.');
        return;
      }
      const allUris = [];
      _parsedGroups.forEach(g => {
        if (g.uris && g.uris.length > 0) {
          allUris.push(...g.uris);
        }
      });
      if (allUris.length === 0) {
        showToast('Belum ada URI Spotify yang cocok untuk disalin.');
        return;
      }
      await navigator.clipboard.writeText(allUris.join('\n'));
      showToast(`Total ${allUris.length} URI Spotify dari ${_parsedGroups.length} grup berhasil disalin! Siap Ctrl+V di Spotify Desktop.`);
    }

    // ── Review Actions ─────────────────────────────────────────────────────
    async function reviewTrack(videoId, action) {
      try {
        await fetch('/api/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ video_id: videoId, action: action })
        });
        showToast(action === 'accept' ? 'Saran lagu diterima' : 'Saran lagu ditolak');
        loadTracks();
        refreshStatus();
      } catch (e) {
        console.error(e);
      }
    }

    // ── Alternative Versions Modal ─────────────────────────────────────────
    async function openAlternativeModal(videoId, title) {
      const modal = document.getElementById('modal-alternatives');
      const list = document.getElementById('alt-modal-list');
      const sub = document.getElementById('alt-modal-subtitle');
      const thumb = document.getElementById('alt-modal-track-thumb');
      if (!modal || !list) return;

      if (thumb) {
        const tr = (_tracks || []).find(x => x.video_id === videoId);
        const modalThumb = (tr && tr.thumbnail_url) ? tr.thumbnail_url : (videoId && videoId.length === 11 ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg` : '');
        if (modalThumb) {
          thumb.src = modalThumb;
          thumb.classList.remove('hidden');
        } else {
          thumb.classList.add('hidden');
        }
      }

      sub.innerText = `Mencari alternatif untuk "${title}"...`;
      list.innerHTML = '<div class="p-6 text-center text-xs text-textMuted">Mencari rekaman cover, live, dan remix di Spotify...</div>';
      modal.classList.remove('hidden');
      modal.classList.add('flex');

      try {
        const res = await fetch(`/api/alternatives?video_id=${encodeURIComponent(videoId)}`);
        const data = await res.json();
        const alts = data.alternatives || [];

        if (alts.length === 0) {
          list.innerHTML = '<div class="p-6 text-center text-xs text-textMuted">Tidak ditemukan versi alternatif di Spotify.</div>';
          return;
        }

        list.innerHTML = alts.map(a => `
          <div class="py-2.5 flex items-center justify-between hover:bg-bgElevated/50 px-2 rounded-lg text-xs nav-transition">
            <div class="min-w-0 pr-2">
              <p class="font-semibold text-textPrimary truncate">${escapeHtml(a.title)}</p>
              <p class="text-[11px] text-textMuted">${escapeHtml(a.artist)} &bull; ${a.tag}</p>
            </div>
            <button onclick="chooseAlternative('${videoId}', '${a.spotify_id}', '${escapeHtml(a.title)}', '${escapeHtml(a.artist)}', '${a.tag}')" class="px-3 py-1 rounded bg-bgElevated hover:bg-borderColor text-textPrimary border border-borderColor text-xs font-medium whitespace-nowrap">
              Pilih Versi Ini
            </button>
          </div>
        `).join('');
      } catch (e) {
        list.innerHTML = '<div class="p-4 text-center text-xs text-statusError">Gagal mencari alternatif.</div>';
      }
    }

        // ── FAQ Accordion Toggle ───────────────────────────────────────────────
    function toggleFaqAccordion(btn) {
      const card = btn.closest('.border');
      const body = btn.nextElementSibling;
      const icon = btn.querySelector('.accordion-chevron');
      if (!body) return;
      const isHidden = body.classList.contains('hidden');
      body.classList.toggle('hidden', !isHidden);
      if (icon) icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      if (card) card.classList.toggle('bg-[#F7F6F2]', isHidden);
    }

    function closeAlternativeModal() {
      const modal = document.getElementById('modal-alternatives');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function chooseAlternative(videoId, spotifyId, title, artist, tag) {
      try {
        await fetch('/api/choose-alternative', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            video_id: videoId,
            spotify_id: spotifyId,
            title: title,
            artist: artist,
            tag: tag
          })
        });
        showToast('Versi alternatif berhasil dipilih!');
        closeAlternativeModal();
        loadTracks();
        refreshStatus();
      } catch (e) {
        console.error(e);
      }
    }

    // ── Manual Spotify Input Modal ─────────────────────────────────────────
    function openManualModal(videoId, title) {
      _activeVideoIdForManual = videoId;
      const modal = document.getElementById('modal-manual');
      const name = document.getElementById('manual-modal-track-name');
      const input = document.getElementById('manual-spotify-input');
      const thumb = document.getElementById('manual-modal-track-thumb');
      if (name) name.innerText = `${title}`;
      if (input) input.value = '';
      if (thumb) {
        const tr = (_tracks || []).find(x => x.video_id === videoId);
        const modalThumb = (tr && tr.thumbnail_url) ? tr.thumbnail_url : (videoId && videoId.length === 11 ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg` : '');
        if (modalThumb) {
          thumb.src = modalThumb;
          thumb.classList.remove('hidden');
        } else {
          thumb.classList.add('hidden');
        }
      }
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
    }

    function closeManualModal() {
      const modal = document.getElementById('modal-manual');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function submitManualLink() {
      const input = document.getElementById('manual-spotify-input');
      const val = (input?.value || '').trim();
      if (!val || !_activeVideoIdForManual) return;

      try {
        const res = await fetch('/api/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            video_id: _activeVideoIdForManual,
            action: 'manual',
            spotify_id: val
          })
        });
        const data = await res.json();
        if (data.error) {
          showToast(data.error);
          return;
        }
        showToast('Link Spotify berhasil disimpan!');
        closeManualModal();
        loadTracks();
        refreshStatus();
      } catch (e) {
        console.error(e);
      }
    }

    // ── Chunks Modal (Copy 50 Tracks per Batch) ─────────────────────────────
    async function showChunksModal() {
      const modal = document.getElementById('modal-chunks');
      const list = document.getElementById('chunks-modal-list');
      if (!modal || !list) return;

      list.innerHTML = '<div class="p-4 text-center text-xs text-textMuted">Menyiapkan blok URI...</div>';
      modal.classList.remove('hidden');
      modal.classList.add('flex');

      try {
        const res = await fetch(`/api/uris?playlist_id=${_activePlaylistId}&chunk_size=50`);
        const data = await res.json();
        const chunks = data.chunks || [];

        if (chunks.length === 0) {
          list.innerHTML = '<div class="p-4 text-center text-xs text-textMuted">Belum ada lagu yang siap disalin.</div>';
          return;
        }

        list.innerHTML = chunks.map(c => `
          <div class="p-3 bg-bgElevated border border-borderColor rounded-lg flex items-center justify-between text-xs">
            <div>
              <p class="font-semibold text-textPrimary">Bagian ${c.part} (${c.count} Lagu)</p>
              <p class="text-[11px] text-textMuted">Klik salin lalu Ctrl+V ke Spotify</p>
            </div>
            <button onclick="copyChunkText('${encodeURIComponent(c.text)}', ${c.part})" class="px-4 py-1.5 rounded-full bg-[#183327] hover:bg-[#234939] text-white font-semibold text-xs shadow-sm">
              Salin Bagian ${c.part}
            </button>
          </div>
        `).join('');
      } catch (e) {
        list.innerHTML = '<div class="p-4 text-center text-xs text-statusError">Gagal memuat blok URI.</div>';
      }
    }

    function closeChunksModal() {
      const modal = document.getElementById('modal-chunks');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function copyChunkText(encodedText, partNum) {
      const text = decodeURIComponent(encodedText);
      await navigator.clipboard.writeText(text);
      showToast(`Bagian ${partNum} tersalin ke clipboard! Siap Ctrl+V di Spotify.`);
    }

    async function copyAllPlaylistUris() {
      try {
        const res = await fetch(`/api/uris?playlist_id=${_activePlaylistId}&chunk_size=5000`);
        const data = await res.json();
        const chunks = data.chunks || [];
        if (chunks.length === 0 || !chunks[0].text) {
          showToast('Tidak ada lagu yang siap disalin.');
          return;
        }
        await navigator.clipboard.writeText(chunks[0].text);
        showToast(`${data.total} link lagu tersalin ke clipboard!`);
      } catch (e) {
        console.error(e);
      }
    }

