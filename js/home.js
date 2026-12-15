/* ==========================================================================
   비단뿌리 SILK ROOT — Homepage Interactions
   - Product Filtering
   - Farmer QR Story Modal
   - "나의 한 뿌리 찾기" Interactive Recommendation Demo
   ========================================================================== */

(function () {
  const data = window.SILK_ROOT_DATA;
  if (!data) return;

  // ------------------------------------------------------------------------
  // 1. Header Scroll State & Mobile Navigation
  // ------------------------------------------------------------------------
  const header = document.getElementById('site-header');
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');

  window.addEventListener('scroll', () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 18);
  }, { passive: true });

  if (menuBtn && mobileDrawer) {
    menuBtn.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileDrawer.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ------------------------------------------------------------------------
  // 2. Scroll Reveal
  // ------------------------------------------------------------------------
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // ------------------------------------------------------------------------
  // 3. Render Product Cards & Filtering
  // ------------------------------------------------------------------------
  const productsGrid = document.getElementById('products-grid');
  const filterTabs = document.querySelectorAll('.filter-tab');

  function renderProducts() {
    if (!productsGrid) return;
    productsGrid.innerHTML = data.products.map((prod) => `
      <article class="product-card" data-category="${prod.category}">
        <div class="product-media">
          <img src="${prod.image}" alt="${prod.imageAlt}" loading="lazy">
          <span class="product-theme-pill">
            <span class="line-swatch" style="background:${prod.lineColor};"></span>
            ${prod.themeValue}
          </span>
        </div>
        <div class="product-body">
          <span class="product-kicker">${prod.categoryLabel}</span>
          <div class="product-name-row">
            <h3 class="product-name">${prod.name}</h3>
            <span class="product-sub">${prod.subtitle}</span>
          </div>
          <p class="product-copy">“${prod.copy}”</p>
          <p class="product-desc">${prod.story[0]}</p>
          <div class="product-footer">
            <span class="product-spec">${prod.spec}</span>
            <button class="btn btn-outline btn-sm" type="button" data-open-product="${prod.id}">
              농가 QR 스토리
            </button>
          </div>
        </div>
      </article>
    `).join('');
  }

  renderProducts();

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const cat = tab.dataset.filter;
      filterTabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      document.querySelectorAll('.product-card').forEach((card) => {
        const show = cat === 'all' || card.dataset.category === cat;
        card.classList.toggle('is-hidden', !show);
      });
    });
  });

  // ------------------------------------------------------------------------
  // 4. Farmer QR Story Modal
  // ------------------------------------------------------------------------
  const modal = document.getElementById('product-modal');
  const modalContent = document.getElementById('product-modal-content');
  const modalCloseBtn = document.getElementById('product-modal-close');

  function createDeterministicQrSvg(seedText) {
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i += 1) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const size = 9;
    const cells = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const isCorner =
          (r < 3 && c < 3) ||
          (r < 3 && c >= size - 3) ||
          (r >= size - 3 && c < 3);
        const bit = ((hash >>> ((r * size + c) % 29)) & 1) === 1;
        if (isCorner || bit) {
          cells.push(`<rect x="${c * 8 + 4}" y="${r * 8 + 4}" width="6.5" height="6.5" rx="1" fill="#2D2117"/>`);
        }
      }
    }
    return `<svg viewBox="0 0 80 80" width="100%" height="100%" aria-hidden="true">${cells.join('')}</svg>`;
  }

  function openProductModal(productId) {
    const prod = data.products.find((p) => p.id === productId);
    if (!prod || !modal || !modalContent) return;

    modalContent.innerHTML = `
      <div class="modal-grid">
        <div class="modal-media">
          <img src="${prod.image}" alt="${prod.imageAlt}">
        </div>
        <div class="modal-body">
          <span class="eyebrow">${prod.categoryLabel} · ${prod.themeValue}</span>
          <h2 class="modal-title">${prod.name}</h2>
          <div class="modal-sub">${prod.subtitle} · ${prod.spec}</div>
          <div class="modal-copy">“${prod.copy}”</div>
          <div class="modal-story-text">
            ${prod.story.map((p) => `<p>${p}</p>`).join('')}
          </div>
          <div class="modal-package-box">
            <strong>패키지 스토리:</strong> ${prod.packageDetail}
          </div>
          <div class="farmer-qr-card">
            <div class="qr-svg-box">${createDeterministicQrSvg(prod.farmerCard.qrCodeId)}</div>
            <div class="farmer-qr-meta">
              <strong>농부의 한 페이지 · ${prod.farmerCard.farmerName}</strong>
              <small>${prod.farmerCard.fieldLocation} (${prod.farmerCard.harvestYear})</small>
              <div class="quote">${prod.farmerCard.quote}</div>
              <small>QR ID: ${prod.farmerCard.qrCodeId} · ${prod.farmerCard.aiNote}</small>
            </div>
          </div>
        </div>
      </div>
    `;

    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-product]');
    if (trigger) {
      openProductModal(trigger.dataset.openProduct);
    }
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeProductModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeProductModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) {
      closeProductModal();
    }
  });

  // ------------------------------------------------------------------------
  // 5. "나의 한 뿌리 찾기" Interactive Recommendation Widget
  // ------------------------------------------------------------------------
  const finderState = {
    time: 'morning',
    taste: 'deep',
    purpose: 'self'
  };

  const recommendationRules = {
    'six-years': {
      badge: '시간의 루틴 추천',
      reason: '바쁜 하루 속에서도 여섯 해의 깊이를 흔들림 없이 이어가는 루틴에 가장 잘 어울립니다.',
      tip: '아침 출근 전이나 점심 식후, 6×5 달력 한 칸을 비우듯 가볍게 한 포씩 즐겨보세요.'
    },
    'three-berries': {
      badge: '산뜻한 전설 추천',
      reason: '무겁지 않고 청량하게 인삼 열매의 이야기를 경험하고 싶은 순간에 잘 맞습니다.',
      tip: '차갑게 보관한 세 알 슬림캔을 세 개 나란히 놓고 벼랑 일러스트와 함께 가볍게 따서 마셔보세요.'
    },
    'jeonggwa': {
      badge: '정성 가득 선물 추천',
      reason: '은은한 달콤함과 오래 조린 정성으로 마음을 전하거나 나를 대접하는 시간에 어울립니다.',
      tip: '한지 상자의 비단 매듭을 풀고 따뜻한 차 한 잔과 함께 천천히 음미해 보세요.'
    },
    'seasons-tea': {
      badge: '사계절 쉼표 추천',
      reason: '진악산과 적벽강의 풍경처럼 조용히 숨을 고르고 싶은 휴식 시간에 딱 맞습니다.',
      tip: '오늘 기분에 맞춰 봄(진악 새벽)·여름(적벽 물빛)·가을(인삼골 노을)·겨울(서대산 눈길) 중 한 잔을 골라보세요.'
    },
    'first-root': {
      badge: '직접 기르는 시작 추천',
      reason: '눈으로 초록 잎이 자라는 과정을 지켜보며 내 책상 위 작은 쉼터를 만들고 싶을 때 좋습니다.',
      tip: '창가 은은한 빛 아래 두고 물을 갈아 주면, 몇 주 만에 여린 다섯 잎이 올라옵니다.'
    }
  };

  function pickRecommendedProduct() {
    if (finderState.time === 'grow' || finderState.taste === 'grow') {
      return 'first-root';
    }
    if (finderState.taste === 'sparkling') {
      return 'three-berries';
    }
    if (finderState.taste === 'sweet' || finderState.purpose === 'gift') {
      return finderState.taste === 'deep' ? 'six-years' : 'jeonggwa';
    }
    if (finderState.taste === 'tea' || finderState.time === 'evening') {
      return 'seasons-tea';
    }
    return 'six-years';
  }

  function renderFinderResult() {
    const resultContainer = document.getElementById('finder-result');
    if (!resultContainer) return;

    const prodId = pickRecommendedProduct();
    const prod = data.products.find((p) => p.id === prodId) || data.products[0];
    const meta = recommendationRules[prod.id];

    resultContainer.innerHTML = `
      <div class="finder-result-media">
        <img src="${prod.image}" alt="${prod.imageAlt}">
        <span class="finder-result-badge">${meta.badge}</span>
      </div>
      <div class="finder-result-body">
        <span class="eyebrow">${prod.categoryLabel} · ${prod.themeValue}</span>
        <h3>${prod.name} — ${prod.subtitle}</h3>
        <p style="margin:0;color:var(--soil);font-size:0.93rem;line-height:1.62;">${meta.reason}</p>
        <div class="finder-routine-tip">
          <strong>비단뿌리 즐기는 법:</strong> ${meta.tip}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:auto;">
          <button class="btn btn-primary btn-sm" type="button" data-open-product="${prod.id}">
            농가 스토리 · QR 보기
          </button>
          <a class="btn btn-outline btn-sm" href="game.html">
            이 원료 패로 사천성 플레이 →
          </a>
        </div>
      </div>
    `;
  }

  document.querySelectorAll('.choice-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const group = chip.dataset.group;
      const val = chip.dataset.value;
      if (!group || !val) return;
      finderState[group] = val;
      document.querySelectorAll(`.choice-chip[data-group="${group}"]`).forEach((btn) => {
        btn.classList.toggle('is-selected', btn === chip);
      });
      renderFinderResult();
    });
  });

  renderFinderResult();
})();
