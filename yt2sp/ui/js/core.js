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

