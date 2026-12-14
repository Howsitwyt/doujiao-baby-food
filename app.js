(function () {
  const STORAGE_KEY = 'doujiao_baby_food_v1';
  const meals = window.DOUJIAO_MEALS || [];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { eaten: [], notes: {}, selectedDay: getDefaultDay() };
      const parsed = JSON.parse(raw);
      return {
        eaten: Array.isArray(parsed.eaten) ? parsed.eaten : [],
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        selectedDay: parsed.selectedDay >= 1 && parsed.selectedDay <= 31 ? parsed.selectedDay : getDefaultDay()
      };
    } catch {
      return { eaten: [], notes: {}, selectedDay: getDefaultDay() };
    }
  }

  function getDefaultDay() {
    const start = new Date(2026, 11, 15);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.floor((today - start) / 86400000) + 1;
    if (diff >= 1 && diff <= 31) return diff;
    return 1;
  }

  const saved = loadState();
  let eatenDays = new Set(saved.eaten);
  let dayNotes = saved.notes;
  let selectedDay = saved.selectedDay;
  let activeTab = 'recipes';
  let cookMode = 'fry';

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        eaten: Array.from(eatenDays),
        notes: dayNotes,
        selectedDay
      }));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  function getMealDate(day) {
    const d = new Date(2026, 11, 14 + day);
    const month = d.getMonth() + 1;
    const date = d.getDate();
    return {
      month,
      date,
      monthLabel: `${month}月`,
      shortLabel: `${month}/${date}`,
      fullLabel: `${month}月${date}日`
    };
  }

  function getStageInfo(day) {
    if (day <= 7) return { label: '第 1–7 天性状', text: '稠粥 (1:6–8) / 面 0.5cm · 肉细末 · 菜 1–2mm 细末' };
    if (day <= 14) return { label: '第 8–14 天性状', text: '更稠粥（筷子可立）/ 面 0.5–1cm · 肉菜 2–3mm 碎末' };
    if (day <= 21) return { label: '第 15–21 天性状', text: '稠粥/软烂饭轮换 / 面 1–2cm · 肉菜 3–5mm 软颗粒' };
    return { label: '第 22–31 天性状', text: '软烂饭 (1:4–5) / 面 2–3cm · 肉 5mm 丁 · 菜 5–10mm 块' };
  }

  function escapeAttr(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function getIngredientIcons(m) {
    const items = [];
    if (m.staple.includes('面')) items.push({ icon: '🍜', label: '碎碎面' });
    else if (m.staple.includes('软烂饭')) items.push({ icon: '🍚', label: '软烂饭' });
    else items.push({ icon: '🥣', label: '米粥' });

    const meatMap = {
      '牛肉': '🥩', '猪里脊': '🥩', '羊肉': '🍖', '鸡腿肉': '🍗',
      '真鳕鱼': '🐟', '三文鱼': '🐟', '龙利鱼': '🐟', '虾仁': '🦐',
      '猪肝': '🥘', '鸭肝': '🥘', '鹅肝': '🥘'
    };
    items.push({ icon: meatMap[m.meat] || '🥩', label: m.meat });

    const vegIconMap = [
      ['番茄', '🍅'], ['西兰花', '🥦'], ['洋葱', '🧅'], ['胡萝卜', '🥕'],
      ['小白菜', '🥬'], ['大白菜', '🥬'], ['油菜', '🥬'], ['菠菜', '🥬'], ['紫甘蓝', '🥬'],
      ['红彩椒', '🫑'], ['黄彩椒', '🫑'], ['西葫芦', '🥒'], ['玉米', '🌽'],
      ['南瓜', '🎃'], ['土豆', '🥔'], ['芦笋', '🌿'], ['菜花', '🥦'],
      ['豌豆', '🫛'], ['毛豆', '🫛'], ['鹰嘴豆', '🫛'], ['香菇', '🍄'],
      ['山药', '🍠'], ['红薯', '🍠'], ['秋葵', '🌿'], ['莲藕', '🪷'],
      ['冬瓜', '🍈'], ['茄子', '🍆']
    ];
    m.veg.split('+').forEach(raw => {
      const clean = raw.replace(/（.*?）/g, '').trim();
      const found = vegIconMap.find(([k]) => clean.includes(k));
      items.push({ icon: found ? found[1] : '🥬', label: clean });
    });

    if (!m.egg.includes('不加')) {
      items.push({ icon: '🥚', label: '鸡蛋' });
    }

    const fruitClean = m.fruit.replace(/\s*\d+.*$/, '').trim();
    const fruitMap = { '木瓜': '🥭', '牛油果': '🥑', '草莓': '🍓', '橙子': '🍊', '柚子': '🍊', '猕猴桃': '🥝' };
    items.push({ icon: fruitMap[fruitClean] || '🍎', label: fruitClean });

    if (m.snack) {
      if (m.snack.includes('酸奶')) items.push({ icon: '🥛', label: '酸奶' });
      else if (m.snack.includes('豆腐')) items.push({ icon: '🧈', label: '嫩豆腐' });
      else if (m.snack.includes('花生酱')) items.push({ icon: '🥜', label: '花生酱' });
      else if (m.snack.includes('芝麻酱')) items.push({ icon: '🌰', label: '芝麻酱' });
    }
    return items;
  }

  function getStepSvg(type) {
    const svgs = {
      prep: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <rect x="6" y="14" width="36" height="24" rx="5" fill="#F2E4D2" stroke="#C8A986" stroke-width="1.8"/>
        <circle cx="11" cy="26" r="2" fill="#FAF8F5" stroke="#C8A986" stroke-width="1.5"/>
        <path d="M22 22c2-3 7-3 9 0s2 7-1 9-7 2-9-1-1-6 1-8z" fill="#77A67F"/>
        <path d="M18 18l16-6-2 6-14 3z" fill="#8C8780"/>
        <rect x="33" y="10" width="7" height="3.5" rx="1.5" transform="rotate(-18 33 10)" fill="#5C564E"/>
      </svg>`,
      soak: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <path d="M8 22h32v4a14 14 0 0 1-14 14h-4A14 14 0 0 1 8 26v-4z" fill="#E6F1F8" stroke="#6B9AC4" stroke-width="1.8"/>
        <path d="M11 26c4-2 8 2 13 0s9 2 13 0" stroke="#6B9AC4" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M24 9c0 0-4 5-4 7.5a4 4 0 0 0 8 0C28 14 24 9 24 9z" fill="#8CBCE6"/>
      </svg>`,
      fry: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <ellipse cx="21" cy="28" rx="14" ry="8" fill="#4A453E"/>
        <ellipse cx="21" cy="27" rx="11.5" ry="5.5" fill="#635D54"/>
        <path d="M34 27h9" stroke="#4A453E" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="17" cy="27" r="2.6" fill="#E36D5B"/>
        <circle cx="24" cy="26" r="2.4" fill="#F2B84B"/>
        <circle cx="21" cy="29" r="2" fill="#81B28A"/>
        <path d="M16 18c0-2 1.5-3 1.5-5M22 17c0-2 1.5-3 1.5-5M28 18c0-2 1.5-3 1.5-5" stroke="#E09F5A" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`,
      pot: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <path d="M10 21h28v11a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V21z" fill="#DCEBDC" stroke="#4E7A5B" stroke-width="1.8"/>
        <path d="M6 23h4M38 23h4" stroke="#4E7A5B" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M9 21h30" stroke="#4E7A5B" stroke-width="2" stroke-linecap="round"/>
        <path d="M18 15c0-2 1.5-2.5 1.5-4.5M24 14c0-2 1.5-2.5 1.5-4.5M30 15c0-2 1.5-2.5 1.5-4.5" stroke="#85A88F" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="19" cy="29" r="2" fill="#E36D5B"/>
        <circle cx="26" cy="31" r="2" fill="#F2B84B"/>
        <circle cx="29" cy="27" r="2" fill="#6AA178"/>
      </svg>`,
      steam: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <rect x="10" y="23" width="28" height="14" rx="4" fill="#F5EBD8" stroke="#C49E66" stroke-width="1.8"/>
        <path d="M10 28h28M10 32h28" stroke="#D9BC8C" stroke-width="1.5"/>
        <path d="M12 23c2-5 22-5 24 0" fill="#EFE0C6" stroke="#C49E66" stroke-width="1.8"/>
        <path d="M18 15c0-2 1.5-2.5 1.5-4.5M24 13.5c0-2 1.5-2.5 1.5-4.5M30 15c0-2 1.5-2.5 1.5-4.5" stroke="#B8A99A" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`,
      serve: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <path d="M9 24h30v2a13 13 0 0 1-13 13h-4A13 13 0 0 1 9 26v-2z" fill="#FFFFFF" stroke="#4E7A5B" stroke-width="1.8"/>
        <ellipse cx="24" cy="24" rx="14" ry="4" fill="#F7E8C8" stroke="#4E7A5B" stroke-width="1.6"/>
        <path d="M24 10c0 0-3 4-3 6a3 3 0 0 0 6 0c0-2-3-6-3-6z" fill="#E6A832"/>
        <circle cx="19" cy="24" r="1.8" fill="#E36D5B"/>
        <circle cx="28" cy="24" r="1.8" fill="#6AA178"/>
      </svg>`
    };
    return svgs[type] || svgs.pot;
  }

  function renderProgress() {
    document.getElementById('progress-pill').textContent = `已吃 ${eatenDays.size}/31`;
  }

  function renderDayStrip() {
    const strip = document.getElementById('day-strip');
    strip.innerHTML = meals.map(m => {
      const isSelected = m.day === selectedDay;
      const isEaten = eatenDays.has(m.day);
      const dt = getMealDate(m.day);
      const dotColor = m.type === 'liver' ? 'var(--liver-dot)' : m.type === 'fish' ? 'var(--fish-dot)' : '';
      const classes = ['day-pill'];
      if (isEaten) classes.push('is-eaten');
      if (isSelected) classes.push('is-selected');
      return `
        <button class="${classes.join(' ')}" id="strip-day-${m.day}" data-day="${m.day}">
          <span class="m-label">${dt.monthLabel}</span>
          <span class="d-label">${dt.date}</span>
          <span class="dot-row">${dotColor ? `<span class="dot" style="background:${dotColor}"></span>` : ''}</span>
        </button>
      `;
    }).join('');
  }

  function renderDayDetail() {
    const m = meals.find(x => x.day === selectedDay);
    if (!m) return;
    const isEaten = eatenDays.has(m.day);
    const dt = getMealDate(m.day);
    const stage = getStageInfo(m.day);
    const badgeHtml = m.type === 'liver'
      ? '<span class="tag-liver">吃肝日</span>'
      : m.type === 'fish'
      ? '<span class="tag-fish">鱼虾日</span>'
      : '';

    const meatAmount = m.type === 'liver' ? '10–15g' : '25–30g';
    const stapleAmount = m.staple.includes('少放') ? '约 5g（生）' : '10g';
    const iconItems = getIngredientIcons(m);

    const hasFry = Boolean(m.frySteps);
    const activeMode = hasFry ? cookMode : 'boil';
    const activeSteps = activeMode === 'fry' ? m.frySteps : m.boilSteps;

    const methodControl = hasFry
      ? `
        <div class="method-switch">
          <button class="method-btn ${activeMode === 'fry' ? 'active' : ''}" data-mode="fry">先油煎/炒</button>
          <button class="method-btn ${activeMode === 'boil' ? 'active' : ''}" data-mode="boil">全部进锅煮</button>
        </div>
      `
      : '<span class="method-badge">直接全部进锅煮</span>';

    const stepsHtml = activeSteps.map((s, idx) => `
      <div class="step-card">
        <div class="step-art">
          ${getStepSvg(s.img)}
          <span class="step-num">${idx + 1}</span>
        </div>
        <div class="step-body">
          <div class="step-title">${s.title}</div>
          <p class="step-text">${s.text}</p>
        </div>
      </div>
    `).join('');

    const container = document.getElementById('recipe-scroll');
    container.innerHTML = `
      <section class="card">
        <div class="hero-top">
          <div style="min-width:0">
            <div class="hero-meta">
              <span class="hero-date">${dt.fullLabel} · 第${m.day}天</span>
              ${badgeHtml}
            </div>
            <h2 class="hero-title">${m.meat} · ${m.staple}</h2>
          </div>
          <button class="eaten-btn ${isEaten ? 'active' : ''}" id="toggle-eaten-btn" data-day="${m.day}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              ${isEaten ? '<polyline points="20 6 9 17 4 12"/>' : '<circle cx="12" cy="12" r="9"/>'}
            </svg>
            <span>${isEaten ? '已吃' : '标记已吃'}</span>
          </button>
        </div>
        <p class="hero-highlight">${m.highlight}</p>
      </section>

      <section class="note-card">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8A837A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">
          <path d="M12 20h9"/>
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
        </svg>
        <input
          id="daily-note-input"
          class="note-input"
          type="text"
          value="${escapeAttr(dayNotes[m.day] || '')}"
          placeholder="备注：记录吃了哪些、没吃哪些或宝宝反应…"
        />
      </section>

      <section class="card">
        <div class="card-header">
          <h3 class="card-title">今日食材</h3>
          <span class="card-sub">总量约 2/3 碗</span>
        </div>
        <div class="ing-list">
          <div class="ing-row">
            <span class="ing-key">主食</span>
            <span class="ing-val strong">${m.staple} <span class="unit">· ${stapleAmount}</span></span>
          </div>
          <div class="ing-row">
            <span class="ing-key">${m.type === 'liver' ? '肝脏' : '肉类'}</span>
            <span class="ing-val strong">${m.meat} <span class="unit">· ${meatAmount}</span></span>
          </div>
          <div class="ing-row">
            <span class="ing-key">蔬菜</span>
            <span class="ing-val">${m.veg} <span class="unit">· 共50–60g</span></span>
          </div>
          <div class="ing-row">
            <span class="ing-key">手指食物</span>
            <span class="ing-val">${m.finger}</span>
          </div>
          <div class="ing-row">
            <span class="ing-key">蛋</span>
            <span class="ing-val">${m.egg}</span>
          </div>
          <div class="ing-row">
            <span class="ing-key">辅食油</span>
            <span class="ing-val">${m.oil}</span>
          </div>
          <div class="ing-row">
            <span class="ing-key">水果</span>
            <span class="ing-val">${m.fruit}</span>
          </div>
          ${m.snack ? `
            <div class="ing-row snack-row">
              <span class="ing-key">加餐 / 过敏原</span>
              <span class="ing-val">${m.snack}</span>
            </div>
          ` : ''}
        </div>
        <div class="icon-strip-wrap">
          <div class="icon-strip no-scrollbar">
            ${iconItems.map(item => `
              <div class="ing-icon-tile">
                <span class="ing-icon-emoji">${item.icon}</span>
                <span class="ing-icon-label">${item.label}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="stage-tip">
        <span class="stage-label">${stage.label}</span>
        <span class="stage-text">${stage.text}</span>
      </section>

      <section class="card">
        <div class="card-header">
          <h3 class="card-title">详细做法</h3>
          ${methodControl}
        </div>
        <div class="steps-list">
          ${stepsHtml}
        </div>
      </section>
    `;

    // Bind interactive controls
    const eatenBtn = document.getElementById('toggle-eaten-btn');
    if (eatenBtn) {
      eatenBtn.addEventListener('click', () => toggleEaten(m.day));
    }
    const noteInput = document.getElementById('daily-note-input');
    if (noteInput) {
      noteInput.addEventListener('input', e => {
        dayNotes[m.day] = e.target.value;
        persistState();
      });
    }
    container.querySelectorAll('.method-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        cookMode = btn.dataset.mode;
        renderDayDetail();
      });
    });
  }

  function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    grid.innerHTML = meals.map(m => {
      const isEaten = eatenDays.has(m.day);
      const isSelected = m.day === selectedDay;
      const dt = getMealDate(m.day);
      const cls = ['cal-cell'];
      if (isEaten) cls.push('is-eaten');
      else if (m.type === 'liver') cls.push('is-liver');
      else if (m.type === 'fish') cls.push('is-fish');
      if (isSelected) cls.push('is-selected');
      const dot = m.type === 'liver'
        ? '<span class="cal-type-dot" style="background:var(--liver-dot)"></span>'
        : m.type === 'fish'
        ? '<span class="cal-type-dot" style="background:var(--fish-dot)"></span>'
        : '';
      return `
        <button class="${cls.join(' ')}" data-day="${m.day}">
          ${dot}
          <span class="cal-date">${dt.shortLabel}</span>
          <span class="cal-meat">${m.meat}</span>
        </button>
      `;
    }).join('');
  }

  function selectDay(day, shouldScrollStrip = true) {
    selectedDay = day;
    cookMode = 'fry';
    persistState();
    renderDayStrip();
    renderDayDetail();
    document.getElementById('recipe-scroll').scrollTop = 0;
    if (shouldScrollStrip) {
      const el = document.getElementById(`strip-day-${day}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  function toggleEaten(day) {
    if (eatenDays.has(day)) eatenDays.delete(day);
    else eatenDays.add(day);
    persistState();
    renderProgress();
    renderDayStrip();
    renderDayDetail();
  }

  function toggleCalendar(show) {
    const modal = document.getElementById('calendar-modal');
    if (show) {
      renderCalendar();
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    const vRecipes = document.getElementById('view-recipes');
    const vGuide = document.getElementById('view-guide');
    const tRecipes = document.getElementById('tab-recipes');
    const tGuide = document.getElementById('tab-guide');
    const title = document.getElementById('header-title');
    const calBtn = document.getElementById('calendar-btn');

    if (tab === 'recipes') {
      vRecipes.classList.remove('hidden');
      vGuide.classList.add('hidden');
      tRecipes.classList.add('active');
      tGuide.classList.remove('active');
      title.textContent = '豆角的辅食计划';
      calBtn.classList.remove('hidden-btn');
    } else {
      vRecipes.classList.add('hidden');
      vGuide.classList.remove('hidden');
      tGuide.classList.add('active');
      tRecipes.classList.remove('active');
      title.textContent = '喂养指南';
      calBtn.classList.add('hidden-btn');
    }
  }

  // Event delegation
  document.getElementById('day-strip').addEventListener('click', e => {
    const btn = e.target.closest('.day-pill');
    if (btn) selectDay(Number(btn.dataset.day));
  });

  document.getElementById('calendar-grid').addEventListener('click', e => {
    const btn = e.target.closest('.cal-cell');
    if (btn) {
      toggleCalendar(false);
      if (activeTab !== 'recipes') switchTab('recipes');
      selectDay(Number(btn.dataset.day));
    }
  });

  document.getElementById('calendar-btn').addEventListener('click', () => toggleCalendar(true));
  document.getElementById('calendar-done-btn').addEventListener('click', () => toggleCalendar(false));
  document.getElementById('calendar-modal').addEventListener('click', e => {
    if (e.target.id === 'calendar-modal') toggleCalendar(false);
  });

  document.getElementById('tab-recipes').addEventListener('click', () => switchTab('recipes'));
  document.getElementById('tab-guide').addEventListener('click', () => switchTab('guide'));

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Init
  renderProgress();
  renderDayStrip();
  renderDayDetail();
  setTimeout(() => {
    const el = document.getElementById(`strip-day-${selectedDay}`);
    if (el) el.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
  }, 50);
})();
