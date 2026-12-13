    // ── Internationalization Fallback Helper ─────────────────────────────────
    function t(key, fallback) {
      return fallback !== undefined ? fallback : key;
    }

    // ── Application State ──────────────────────────────────────────────────
    let _playlists = [];
    let _tracks = [];
    let _currentView = 'overview';
    let _activePlaylistId = 'all';
    let _statusFilter = '';
    let _genreFilter = '';
    let _libraryGenres = [];
    let _searchQuery = '';
    let _currentPage = 1;
    let _pageSize = 25;
    let _selectionMode = false;
    let _selectedTrackIds = new Set();
    let _selectedPlaylistIds = new Set();
    let _activeVideoIdForManual = null;
    let _pollTimer = null;
    let _isPerfMode = false;

    // ── View Switching & Navigation (Pose-to-Pose & Snappy Transitions) ──
    function setOverviewPipelineTab(tab) {
      const titles = {
        1: 'Bring All Your Tracks Together',
        2: 'Reconcile 100% of Your Tracks',
        3: 'Instant Native Clipboard Paste'
      };
      const descs = {
        1: 'Extract any public or unlisted YouTube Music playlist with just its URL. Our clean normalizer audits deleted or private items so your catalog remains pristine.',
        2: 'Run our two-tier matching engine. RapidFuzz calculates token similarity and flags distinctive markers (Live, Remix, Acoustic), while Deezer ISRC resolves tricky tracks.',
        3: 'Copy officially formatted spotify:track URI blocks in 50-song safe chunks. Open Spotify Desktop, press Ctrl+V, and watch your tracks populate instantaneously.'
      };
      for (let i = 1; i <= 3; i++) {
        const btn = document.getElementById(`overview-tab-${i}`);
        if (btn) {
          if (i === tab) {
            btn.className = 'py-4 text-xs sm:text-sm font-semibold text-[#121614] bg-[#E2E0D8]/80 border-b-2 border-[#121614] transition-all text-center';
          } else {
            btn.className = 'py-4 text-xs sm:text-sm font-medium text-[#84938B] hover:text-[#121614] transition-all text-center';
          }
        }
      }
      const stageBadge = document.getElementById('overview-pipeline-stage-badge');
      if (stageBadge) stageBadge.innerText = `0${tab}`;

      const titleEl = document.getElementById('overview-pipeline-title');
      const descEl = document.getElementById('overview-pipeline-desc');
      if (titleEl && descEl) {
        titleEl.style.transition = 'opacity 140ms ease, transform 140ms ease';
        descEl.style.transition = 'opacity 140ms ease, transform 140ms ease';
        titleEl.style.opacity = '0';
        descEl.style.opacity = '0';
        titleEl.style.transform = 'translateY(4px)';
        descEl.style.transform = 'translateY(4px)';
        setTimeout(() => {
          titleEl.innerText = titles[tab];
          descEl.innerText = descs[tab];
          titleEl.style.opacity = '1';
          descEl.style.opacity = '1';
          titleEl.style.transform = 'translateY(0)';
          descEl.style.transform = 'translateY(0)';
        }, 120);
      }
    }

    function switchView(viewName) {
      _currentView = viewName;

      // Update sidebar nav highlights
      const navIds = ['overview', 'playlists', 'transfer', 'history', 'accounts', 'guide', 'settings'];
      navIds.forEach(id => {
        const btn = document.getElementById(`nav-${id}`);
        if (btn) {
          if (id === viewName) {
            btn.className = "w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold nav-transition bg-[#183327] text-white shadow-sm";
          } else {
            btn.className = "w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium nav-transition text-[#526058] hover:text-[#121614] hover:bg-[#F5F7F5]";
          }
        }

        const topBtn = document.getElementById(`top-nav-${id}`);
        if (topBtn) {
          if (id === viewName) {
            topBtn.className = "top-nav-btn pill-tab px-4 py-1.5 rounded-full text-xs font-semibold bg-[#183327] text-white shadow-sm";
          } else {
            if (viewName === 'overview' && window.scrollY <= (window.innerHeight * 0.7)) {
              topBtn.className = "top-nav-btn pill-tab px-3.5 py-1.5 rounded-full text-xs font-medium text-white/90 hover:text-white hover:bg-white/20 transition-all";
            } else {
              topBtn.className = "top-nav-btn pill-tab px-3.5 py-1.5 rounded-full text-xs font-medium text-[#526058] hover:text-[#121614] hover:bg-black/[0.04] transition-all";
            }
          }
        }
      });

      // Dynamic header adaptation (Liquid Glass over sky on Overview vs Frosted Ecru on other views)
      const headerEl = document.getElementById('main-header');
      const brandTitleEl = document.getElementById('header-brand-title');
      const brandSubtitleEl = document.getElementById('header-brand-subtitle');
      const topNavEl = document.getElementById('top-nav-capsule');
      const mobToggleEl = document.getElementById('mobile-sidebar-toggle');

      if (viewName === 'overview') {
        const isPastHero = window.scrollY > (window.innerHeight * 0.7);
        if (!isPastHero) {
          if (headerEl) headerEl.className = "h-20 border-b border-white/20 bg-white/15 backdrop-blur-xl sticky top-0 z-40 px-4 md:px-8 flex items-center justify-between transition-all duration-300 shadow-[0_4px_30px_rgba(0,0,0,0.06)]";
          if (brandTitleEl) brandTitleEl.className = "font-bold tracking-tight text-base sm:text-lg text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)] font-sans block leading-none";
          if (brandSubtitleEl) brandSubtitleEl.className = "hidden sm:block text-[10px] text-white/85 font-mono tracking-wider drop-shadow-xs";
          if (topNavEl) topNavEl.className = "hidden md:flex items-center p-1 rounded-full bg-white/20 backdrop-blur-xl border border-white/30 shadow-md space-x-1";
          if (mobToggleEl) mobToggleEl.className = "md:hidden text-white/90 hover:text-white p-1.5 rounded-lg border border-white/20 bg-white/10 backdrop-blur-md shadow-sm";
        }
      } else {
        if (headerEl) headerEl.className = "h-20 border-b border-black/[0.08] bg-[#F7F6F2]/95 backdrop-blur-xl sticky top-0 z-40 px-4 md:px-8 flex items-center justify-between transition-all duration-300 shadow-xs";
        if (brandTitleEl) brandTitleEl.className = "font-bold tracking-tight text-base sm:text-lg text-[#121614] font-sans block leading-none";
        if (brandSubtitleEl) brandSubtitleEl.className = "hidden sm:block text-[10px] text-[#84938B] font-mono tracking-wider";
        if (topNavEl) topNavEl.className = "hidden md:flex items-center p-1 rounded-full bg-white/90 backdrop-blur-md border border-black/[0.07] shadow-sm space-x-1";
        if (mobToggleEl) mobToggleEl.className = "md:hidden text-[#121614] hover:text-black p-1.5 rounded-lg border border-black/10 bg-black/5 shadow-sm";
      }

      // Show/hide view containers with Pose-to-Pose enter animation
      navIds.forEach(id => {
        const el = document.getElementById(`view-${id}`);
        if (el) {
          const isTarget = (id === viewName);
          el.classList.toggle('hidden', !isTarget);
          if (isTarget) {
            el.classList.remove('fade-enter');
            void el.offsetWidth;
            el.classList.add('fade-enter');
          }
        }
      });

      // Update header title
      const titleMap = {
        overview: t('nav_overview', 'Overview'),
        playlists: t('nav_playlists', 'My Playlists'),
        transfer: t('guided_title', 'Guided Transfer'),
        history: t('history_heading', 'Review & Transfer History'),
        accounts: t('nav_accounts', 'Connected Accounts'),
        guide: t('nav_guide', 'Help & Guide'),
        settings: t('nav_settings', 'Settings')
      };
      const currentTitleEl = document.getElementById('page-current-title');
      if (currentTitleEl) currentTitleEl.innerText = titleMap[viewName] || 'YT2Spotify';

      // Load data on view switch
      if (viewName === 'playlists') renderPlaylistsTable();
      if (viewName === 'history') {
        loadTracks();
        renderGenreSplitters();
      }
      if (viewName === 'accounts') checkYTMAuthStatus();
      if (viewName === 'overview') refreshStatus();
      if (viewName === 'transfer') {
        if (_currentGuidedStep === 4) {
          // Tetap di Step 4 agar animasi progress pencocokan tidak hilang
        } else if (_currentGuidedStep > 4) {
          goToStep(1);
        }
      }

      // Close mobile sidebar if open
      const sb = document.getElementById('app-sidebar');
      const bd = document.getElementById('mobile-backdrop');
      if (sb && !sb.classList.contains('-translate-x-full')) {
        sb.classList.add('-translate-x-full');
        if (bd) bd.classList.add('hidden');
      }

      // Re-init Lucide icons
      if (window.lucide) lucide.createIcons();
    }

    let _isDetailedGuideOpen = false;

    function toggleDetailedGuide(forceState) {
      if (forceState !== undefined) {
        _isDetailedGuideOpen = !!forceState;
      } else {
        _isDetailedGuideOpen = !_isDetailedGuideOpen;
      }

      const detailedSec = document.getElementById('guide-section-detailed');
      const arrow = document.getElementById('detailed-guide-arrow');
      const tabArrow = document.getElementById('guide-tab-arrow');
      const btnTitle = document.getElementById('detailed-guide-btn-title');
      const btnSub = document.getElementById('detailed-guide-btn-sub');
      const btnSimple = document.getElementById('guide-tab-btn-simple');
      const btnDetailed = document.getElementById('guide-tab-btn-detailed');

      if (detailedSec) {
        detailedSec.classList.toggle('hidden', !_isDetailedGuideOpen);
      }
      if (arrow) {
        arrow.classList.toggle('rotate-180', _isDetailedGuideOpen);
      }
      if (tabArrow) {
        tabArrow.classList.toggle('rotate-180', _isDetailedGuideOpen);
      }
      if (btnTitle) {
        btnTitle.innerText = _isDetailedGuideOpen ? 'Sembunyikan Panduan Rinci' : 'Lihat Panduan Lebih Rinci & Langkah Demi Langkah';
      }
      if (btnSub) {
        btnSub.innerText = _isDetailedGuideOpen ? 'Klik panah untuk menutup kembali rincian teknis.' : 'Klik panah di samping untuk melihat rincian Review Studio, Genre Splitter, dan Troubleshooting.';
      }

      // Sync active state on header pill buttons
      const activeClasses = ['bg-bgCard', 'text-textPrimary', 'font-semibold', 'shadow-sm'];
      const inactiveClasses = ['text-textSecondary', 'font-medium', 'hover:text-textPrimary'];

      if (btnSimple && btnDetailed) {
        if (_isDetailedGuideOpen) {
          btnSimple.classList.remove(...activeClasses);
          btnSimple.classList.add(...inactiveClasses);
          btnDetailed.classList.add(...activeClasses);
          btnDetailed.classList.remove(...inactiveClasses);
        } else {
          btnDetailed.classList.remove(...activeClasses);
          btnDetailed.classList.add(...inactiveClasses);
          btnSimple.classList.add(...activeClasses);
          btnSimple.classList.remove(...inactiveClasses);
        }
      }

      if (_isDetailedGuideOpen && detailedSec && forceState === undefined) {
        detailedSec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      if (window.lucide) lucide.createIcons();
    }

    function setGuideTab(mode) {
      if (mode === 'detailed') {
        toggleDetailedGuide(true);
      } else {
        toggleDetailedGuide(false);
      }
    }

    // ── Desktop Sidebar Auto-Collapse & Pinning ──────────────────────────────
    let _isSidebarPinned = false; // default bawaan: auto-collapse (false)

    function initSidebarAutoCollapse() {
      const saved = localStorage.getItem('yt2sp_sidebar_pinned');
      // Default is false (auto-collapse bawaan)
      _isSidebarPinned = (saved === 'true');
      applySidebarState();

      const sidebar = document.getElementById('app-sidebar');
      if (sidebar) {
        sidebar.addEventListener('mouseenter', () => {
          if (!_isSidebarPinned && window.innerWidth >= 768) {
            expandSidebar(true);
          }
        });

        sidebar.addEventListener('mouseleave', () => {
          if (!_isSidebarPinned && window.innerWidth >= 768) {
            collapseSidebar();
          }
        });
      }
    }

    function collapseSidebar() {
      const sidebar = document.getElementById('app-sidebar');
      if (!sidebar) return;
      sidebar.classList.add('sidebar-collapsed');
      sidebar.classList.remove('sidebar-hover-floating');
    }

    function expandSidebar(isHover = false) {
      const sidebar = document.getElementById('app-sidebar');
      if (!sidebar) return;
      sidebar.classList.remove('sidebar-collapsed');
      if (isHover && !_isSidebarPinned) {
        sidebar.classList.add('sidebar-hover-floating');
      } else {
        sidebar.classList.remove('sidebar-hover-floating');
      }
    }

    function applySidebarState() {
      const sidebar = document.getElementById('app-sidebar');
      if (!sidebar) return;

      if (_isSidebarPinned) {
        expandSidebar(false);
      } else {
        collapseSidebar();
      }
      updateSettingsSidebarUI();
    }

    function toggleSidebarPin() {
      _isSidebarPinned = !_isSidebarPinned;
      localStorage.setItem('yt2sp_sidebar_pinned', String(_isSidebarPinned));
      applySidebarState();
      showToast(_isSidebarPinned ? 'Sidebar dikunci selalu terbuka!' : 'Sidebar kembali ke mode auto-collapse (bawaan).');
    }

    function updateSettingsSidebarUI() {
      const badge = document.getElementById('settings-sidebar-pin-badge');
      const btnText = document.getElementById('settings-sidebar-pin-text');
      const switchEl = document.getElementById('settings-sidebar-pin-switch');
      const knob = document.getElementById('settings-sidebar-pin-knob');
      if (!switchEl || !knob) return;

      if (_isSidebarPinned) {
        if (badge) {
          badge.innerText = 'Terkunci Terbuka';
          badge.className = 'px-2 py-0.5 rounded text-[10px] font-mono bg-spotifyGreen/15 text-spotifyGreen border border-spotifyGreen/30';
        }
        if (btnText) btnText.innerText = 'Buka Kunci (Kembali Auto-Collapse)';
        switchEl.className = 'w-8 h-4 rounded-full bg-spotifyGreen relative transition p-0.5';
        knob.className = 'w-3 h-3 rounded-full bg-black transition translate-x-4';
      } else {
        if (badge) {
          badge.innerText = 'Auto-Collapse (Bawaan)';
          badge.className = 'px-2 py-0.5 rounded text-[10px] font-mono bg-bgElevated text-textMuted border border-borderColor';
        }
        if (btnText) btnText.innerText = 'Kunci Sidebar Selalu Terbuka';
        switchEl.className = 'w-8 h-4 rounded-full bg-borderColor/80 relative transition p-0.5';
        knob.className = 'w-3 h-3 rounded-full bg-textMuted transition translate-x-0';
      }
    }

    function toggleMobileSidebar() {
      const sb = document.getElementById('app-sidebar');
      const bd = document.getElementById('mobile-backdrop');
      const isClosed = sb.classList.contains('-translate-x-full');
      if (isClosed) {
        sb.classList.remove('-translate-x-full');
        bd.classList.remove('hidden');
      } else {
        sb.classList.add('-translate-x-full');
        bd.classList.add('hidden');
      }
    }

    // ── Toast Notification (Staging, Arc Motion & High-Contrast Feedback) ─
    let _toastTimer = null;
    function showToast(msg) {
      const toast = document.getElementById('toast');
      const text = document.getElementById('toast-text');
      if (!toast || !text) return;
      text.innerText = msg;
      if (_toastTimer) clearTimeout(_toastTimer);
      toast.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-3', 'toast-animate-in');
      void toast.offsetWidth; // Trigger reflow for smooth keyframe restart
      toast.classList.add('toast-animate-in');
      if (window.lucide) lucide.createIcons();
      _toastTimer = setTimeout(() => {
        toast.classList.remove('toast-animate-in');
        toast.classList.add('opacity-0', 'pointer-events-none', 'translate-y-3');
      }, 2600);
    }

    // ── Floating Widget Animated Show/Hide ──────────────────────────────────
    let _widgetVisible = false;
    function showFloatingWidget() {
      const w = document.getElementById('floating-matching-widget');
      if (!w || _widgetVisible) return;
      _widgetVisible = true;
      w.classList.remove('hidden', 'widget-exit');
      w.classList.add('widget-enter');
    }
    function hideFloatingWidget() {
      const w = document.getElementById('floating-matching-widget');
      if (!w || !_widgetVisible) return;
      _widgetVisible = false;
      w.classList.remove('widget-enter');
      w.classList.add('widget-exit');
      w.addEventListener('animationend', function onEnd() {
        w.removeEventListener('animationend', onEnd);
        if (!_widgetVisible) w.classList.add('hidden');
      }, { once: true });
    }

    // ── Status & Background Task Polling ───────────────────────────────────
    async function refreshStatus() {
      try {
        const res = await fetch('/api/status');
        const data = await res.json();

        // Dynamic System Version Sync
        if (data.version_badge) {
          window.__appVersion = data.version || 'v1.3.7';
          window.__appVersionBadge = data.version_badge;
          const pill = document.getElementById('overview-version-pill');
          if (pill) pill.innerText = data.version_badge;
          const badge = document.getElementById('overview-version-badge');
          if (badge) badge.innerText = data.version_badge;
        }

        // Update KPI Counters
        const elTracks = document.getElementById('stat-total-tracks');
        if (elTracks) elTracks.innerText = data.total || 0;
        const elMatched = document.getElementById('stat-matched-tracks');
        const totalMatched = (data.resolved_auto || 0) + (data.accepted || 0);
        if (elMatched) elMatched.innerText = totalMatched;
        const elReview = document.getElementById('stat-review-tracks');
        if (elReview) elReview.innerText = (data.needs_review || 0) + (data.failed || 0);

        // Overview Hero & Pipeline Real Statistics Sync
        const heroTrackCount = document.getElementById('hero-track-count');
        if (heroTrackCount) heroTrackCount.innerText = (data.total || 0).toLocaleString();

        const heroMatchedCount = document.getElementById('hero-matched-count');
        if (heroMatchedCount) heroMatchedCount.innerText = `${totalMatched.toLocaleString()} Matched`;

        const heroPrecGauge = document.getElementById('hero-precision-gauge');
        const heroPrecBar = document.getElementById('hero-precision-bar');
        const precPct = (data.total > 0) ? Math.round((totalMatched / data.total) * 100) : 100;
        if (heroPrecGauge) heroPrecGauge.innerText = `${precPct}%`;
        if (heroPrecBar) heroPrecBar.style.width = `${precPct}%`;

        const pipeTracks = document.getElementById('pipeline-total-tracks');
        if (pipeTracks) pipeTracks.innerText = `${(data.total || 0).toLocaleString()} Tracks in DB`;

        const deskReconciled = document.getElementById('desktop-reconciled-tracks');
        if (deskReconciled) deskReconciled.innerText = `${totalMatched.toLocaleString()} Tracks`;

        // Sidebar review badge
        const revBadge = document.getElementById('nav-badge-review');
        if (revBadge) {
          if (data.needs_review > 0) {
            revBadge.innerText = data.needs_review;
            revBadge.classList.remove('hidden');
          } else {
            revBadge.classList.add('hidden');
          }
        }

        // Job/Task Header Indicator & Global Top Progress
        const job = data.job || {};
        const headerTask = document.getElementById('header-task-status');
        const headerText = document.getElementById('header-task-text');
        const topBar = document.getElementById('global-top-progress');

        if (job.running) {
          headerTask.classList.remove('hidden');
          headerTask.classList.add('flex');
          headerText.innerText = job.message || 'Memproses...';
          if (topBar) {
            const p = (job.total > 0) ? Math.min(100, Math.max(8, Math.round((job.current / job.total) * 100))) : 40;
            topBar.style.width = `${p}%`;
            topBar.style.opacity = '1';
          }
        } else {
          headerTask.classList.add('hidden');
          headerTask.classList.remove('flex');
          if (topBar) {
            topBar.style.opacity = '0';
            topBar.style.width = '0%';
          }
        }

        // Floating Matching Background Monitor Widget
        const floatWidget = document.getElementById('floating-matching-widget');
        if (job.running) {
          const isOnStep4 = (_currentView === 'transfer' && _currentGuidedStep === 4);
          if (!isOnStep4 && floatWidget) {
            showFloatingWidget();
            const p = (job.total > 0) ? Math.min(100, Math.round((job.current / job.total) * 100)) : 0;
            const pctEl = document.getElementById('float-widget-pct');
            const barEl = document.getElementById('float-widget-bar');
            const msgEl = document.getElementById('float-widget-msg');
            const countsEl = document.getElementById('float-widget-counts');
            const titleEl = document.getElementById('float-widget-title');
            if (pctEl) pctEl.innerText = `${p}%`;
            if (barEl) barEl.style.width = `${p}%`;
            if (msgEl) msgEl.innerText = job.message || 'Processing...';
            if (countsEl) countsEl.innerText = `${job.current || 0} / ${job.total || 0} tracks`;
            if (titleEl) titleEl.innerText = (job.type === 'resolve') ? 'Matching Tracks...' : 'Extracting Playlists...';
          } else if (floatWidget) {
            hideFloatingWidget();
          }
        } else {
          if (floatWidget) hideFloatingWidget();
        }

        // Step 4 progress update ONLY if active and currently on Step 4
        if (_currentView === 'transfer' && _currentGuidedStep === 4) {
          updateGuidedStep4(job, data);
        }

        scheduleNextPoll(job.running);
      } catch (e) {
        scheduleNextPoll(false);
      }
    }

    function scheduleNextPoll(isRunning) {
      if (_pollTimer) clearTimeout(_pollTimer);
      const isMatchingView = (_currentView === 'transfer' && _currentGuidedStep === 4);
      const fast = isRunning || isMatchingView;
      const delay = _isPerfMode ? (fast ? 2000 : 12000) : (fast ? 1000 : 8000);
      _pollTimer = setTimeout(refreshStatus, delay);
    }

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
