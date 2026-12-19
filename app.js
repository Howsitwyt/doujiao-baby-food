(function () {
  const STORAGE_KEY = 'doujiao_baby_food_v1';
  const TRACKER_KEY = 'doujiao_daily_tracker_v1';
  const ACTIVE_SLEEP_KEY = 'doujiao_active_sleep_v1';
  const ACTIVE_OUTING_KEY = 'doujiao_active_outing_v1';
  const meals = window.DOUJIAO_MEALS || [];

  // ===== Tactile Haptics & Toast Feedback =====
  let hapticLabel = null;
  let toastEl = null;
  let toastTimer = null;

  function initFeedbackElements() {
    const shell = document.querySelector('.app-shell');
    if (shell && !toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast-pill';
      shell.appendChild(toastEl);
    }
    if (!hapticLabel) {
      const label = document.createElement('label');
      label.className = 'sr-haptic';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      label.appendChild(input);
      document.body.appendChild(label);
      hapticLabel = label;
    }
  }

  function triggerHaptic(type = 'light') {
    try {
      if (navigator.vibrate) {
        if (type === 'success') navigator.vibrate([12, 36, 16]);
        else if (type === 'medium') navigator.vibrate(18);
        else navigator.vibrate(10);
      }
    } catch {}
    try {
      if (hapticLabel) hapticLabel.click();
    } catch {}
  }

  function animateButton(el) {
    if (!el) return;
    el.classList.remove('btn-pop');
    void el.offsetWidth;
    el.classList.add('btn-pop');
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 1700);
  }

  function updateTodayTheme() {
    const shell = document.querySelector('.app-shell');
    if (!shell) return;
    const todayKey = formatDateKey(new Date());
    let isTodayView = false;
    if (activeTab === 'tracker') {
      isTodayView = trackerDateKey === todayKey;
    } else if (activeTab === 'recipes') {
      const recipeDate = new Date(2026, 11, 14 + selectedDay);
      isTodayView = formatDateKey(recipeDate) === todayKey;
    }
    shell.classList.toggle('is-today-page', isTodayView);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isTodayView ? '#F1F7F2' : '#FAF8F5');
  }

  // ===== Date & Time Helpers =====
  function formatDateKey(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function getNowHHMM(dateObj = new Date()) {
    return `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
  }

  function shiftTimeHHMM(hhmm, deltaMins) {
    const [h, m] = hhmm.split(':').map(Number);
    let total = (h * 60 + m + deltaMins) % 1440;
    if (total < 0) total += 1440;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function calcDurationMinutes(start, end) {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff < 0) diff += 1440;
    return diff;
  }

  function formatDuration(mins) {
    if (!mins || mins <= 0) return '0分钟';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}分钟`;
    if (m === 0) return `${h}小时`;
    return `${h}小时${m}分`;
  }

  function formatDurationCompact(mins) {
    if (!mins || mins <= 0) return '—';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}分`;
    if (m === 0) return `${h}小时`;
    return `${h}h${m}m`;
  }

  function formatSinceMinutes(diffMins) {
    if (diffMins === null || diffMins === undefined || Number.isNaN(diffMins)) return '暂无上次记录';
    if (diffMins < 1) return '距上次 刚刚';
    if (diffMins < 60) return `距上次 ${diffMins}分钟`;
    if (diffMins < 1440) {
      const h = Math.floor(diffMins / 60);
      const m = diffMins % 60;
      return m === 0 ? `距上次 ${h}小时` : `距上次 ${h}小时${m}分`;
    }
    const days = Math.floor(diffMins / 1440);
    const remHours = Math.floor((diffMins % 1440) / 60);
    return remHours === 0 ? `距上次 ${days}天` : `距上次 ${days}天${remHours}小时`;
  }

  function dateTimeToMs(dateKey, hhmm) {
    if (!dateKey || !hhmm || !hhmm.includes(':')) return null;
    const [y, mo, d] = dateKey.split('-').map(Number);
    const [h, mi] = hhmm.split(':').map(Number);
    return new Date(y, mo - 1, d, h, mi, 0, 0).getTime();
  }

  function getLastEventDiffMinutes(type) {
    const nowMs = Date.now();
    let latestMs = null;
    const keys = Object.keys(trackerLogs).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k));
    keys.forEach(k => {
      const log = trackerLogs[k];
      if (!log || !Array.isArray(log[type])) return;
      log[type].forEach(item => {
        const tStr = (type === 'sleep' || type === 'outing') ? item.end : item.time;
        const ms = dateTimeToMs(k, tStr);
        if (ms !== null && ms <= nowMs + 60000) {
          if (latestMs === null || ms > latestMs) latestMs = ms;
        }
      });
    });
    if (latestMs === null) return null;
    return Math.max(0, Math.floor((nowMs - latestMs) / 60000));
  }

  function getDefaultRecipeDay() {
    const start = new Date(2026, 11, 15);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.floor((today - start) / 86400000) + 1;
    if (diff >= 1 && diff <= 31) return diff;
    return 1;
  }

  function loadRecipeState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { eaten: [], notes: {}, selectedDay: getDefaultRecipeDay() };
      const parsed = JSON.parse(raw);
      return {
        eaten: Array.isArray(parsed.eaten) ? parsed.eaten : [],
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        selectedDay: parsed.selectedDay >= 1 && parsed.selectedDay <= 31 ? parsed.selectedDay : getDefaultRecipeDay()
      };
    } catch {
      return { eaten: [], notes: {}, selectedDay: getDefaultRecipeDay() };
    }
  }

  function loadTrackerState() {
    try {
      const raw = localStorage.getItem(TRACKER_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function loadActiveTimer(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.startTs ? parsed : null;
    } catch {
      return null;
    }
  }

  const savedRecipe = loadRecipeState();
  let eatenDays = new Set(savedRecipe.eaten);
  let dayNotes = savedRecipe.notes;
  let selectedDay = savedRecipe.selectedDay;
  let cookMode = 'fry';

  let trackerLogs = loadTrackerState();
  let activeSleep = loadActiveTimer(ACTIVE_SLEEP_KEY);
  let activeOuting = loadActiveTimer(ACTIVE_OUTING_KEY);
  let trackerDateKey = formatDateKey(new Date());
  let activeTab = 'tracker';
  let openBackfill = { milk: false, sleep: false, outing: false, poop: false };
  let lastAddedId = null;
  let bumpMetric = null;
  let editingItem = null;

  function persistRecipeState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        eaten: Array.from(eatenDays),
        notes: dayNotes,
        selectedDay
      }));
    } catch {}
  }

  function persistTrackerState() {
    try {
      localStorage.setItem(TRACKER_KEY, JSON.stringify(trackerLogs));
    } catch {}
  }

  function persistActiveTimer(storageKey, val) {
    try {
      if (val) localStorage.setItem(storageKey, JSON.stringify(val));
      else localStorage.removeItem(storageKey);
    } catch {}
  }

  function getDayLog(key) {
    if (!trackerLogs[key]) {
      trackerLogs[key] = { milk: [], sleep: [], outing: [], poop: [] };
    }
    const log = trackerLogs[key];
    if (!Array.isArray(log.milk)) log.milk = [];
    if (!Array.isArray(log.sleep)) log.sleep = [];
    if (!Array.isArray(log.outing)) log.outing = [];
    if (!Array.isArray(log.poop)) log.poop = [];
    return log;
  }

  function getDayLogReadOnly(key) {
    const log = trackerLogs[key];
    if (!log) return { milk: [], sleep: [], outing: [], poop: [] };
    return {
      milk: Array.isArray(log.milk) ? log.milk : [],
      sleep: Array.isArray(log.sleep) ? log.sleep : [],
      outing: Array.isArray(log.outing) ? log.outing : [],
      poop: Array.isArray(log.poop) ? log.poop : []
    };
  }

  function formatTrackerDateLabel(key) {
    const d = parseDateKey(key);
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    return `${d.getMonth() + 1}月${d.getDate()}日 ${week}`;
  }

  function shiftTrackerDay(delta) {
    editingItem = null;
    openBackfill = { milk: false, sleep: false, outing: false, poop: false };
    const d = parseDateKey(trackerDateKey);
    d.setDate(d.getDate() + delta);
    trackerDateKey = formatDateKey(d);
    renderTracker(true);
  }

  function addMilkNow(ml) {
    const amount = Number(ml);
    if (!amount || amount <= 0) return;
    const now = new Date();
    const targetKey = formatDateKey(now);
    const timeStr = getNowHHMM(now);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    trackerDateKey = targetKey;
    getDayLog(targetKey).milk.push({ id, time: timeStr, ml: amount });
    lastAddedId = id;
    bumpMetric = 'milk';
    persistTrackerState();
    triggerHaptic('success');
    showToast(`已记录吃奶 ${amount}ml · ${timeStr}`);
    renderTracker();
  }

  function startSleepNow() {
    const now = new Date();
    const timeStr = getNowHHMM(now);
    activeSleep = { startTs: now.getTime(), startHHMM: timeStr, dateKey: formatDateKey(now) };
    trackerDateKey = activeSleep.dateKey;
    bumpMetric = 'sleep';
    persistActiveTimer(ACTIVE_SLEEP_KEY, activeSleep);
    triggerHaptic('medium');
    showToast(`已开始睡眠计时 · ${timeStr}`);
    renderTracker();
  }

  function endSleepNow() {
    if (!activeSleep) return;
    const now = new Date();
    const endHHMM = getNowHHMM(now);
    const targetKey = formatDateKey(now);
    const elapsedMins = Math.max(1, Math.round((now.getTime() - activeSleep.startTs) / 60000));
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    getDayLog(targetKey).sleep.push({ id, start: activeSleep.startHHMM, end: endHHMM, mins: elapsedMins });
    activeSleep = null;
    trackerDateKey = targetKey;
    lastAddedId = id;
    bumpMetric = 'sleep';
    persistActiveTimer(ACTIVE_SLEEP_KEY, null);
    persistTrackerState();
    triggerHaptic('success');
    showToast(`已记录睡眠 ${formatDuration(elapsedMins)}`);
    renderTracker();
  }

  function cancelActiveSleep() {
    activeSleep = null;
    persistActiveTimer(ACTIVE_SLEEP_KEY, null);
    triggerHaptic('light');
    showToast('已取消本次睡眠计时');
    renderTracker();
  }

  function startOutingNow() {
    const now = new Date();
    const timeStr = getNowHHMM(now);
    activeOuting = { startTs: now.getTime(), startHHMM: timeStr, dateKey: formatDateKey(now) };
    trackerDateKey = activeOuting.dateKey;
    bumpMetric = 'outing';
    persistActiveTimer(ACTIVE_OUTING_KEY, activeOuting);
    triggerHaptic('medium');
    showToast(`已开始外出计时 · ${timeStr}`);
    renderTracker();
  }

  function endOutingNow() {
    if (!activeOuting) return;
    const now = new Date();
    const endHHMM = getNowHHMM(now);
    const targetKey = formatDateKey(now);
    const elapsedMins = Math.max(1, Math.round((now.getTime() - activeOuting.startTs) / 60000));
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    getDayLog(targetKey).outing.push({ id, start: activeOuting.startHHMM, end: endHHMM, mins: elapsedMins });
    activeOuting = null;
    trackerDateKey = targetKey;
    lastAddedId = id;
    bumpMetric = 'outing';
    persistActiveTimer(ACTIVE_OUTING_KEY, null);
    persistTrackerState();
    triggerHaptic('success');
    showToast(`已记录外出 ${formatDuration(elapsedMins)}`);
    renderTracker();
  }

  function cancelActiveOuting() {
    activeOuting = null;
    persistActiveTimer(ACTIVE_OUTING_KEY, null);
    triggerHaptic('light');
    showToast('已取消本次外出计时');
    renderTracker();
  }

  function addPoopNow() {
    const now = new Date();
    const targetKey = formatDateKey(now);
    const timeStr = getNowHHMM(now);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    trackerDateKey = targetKey;
    getDayLog(targetKey).poop.push({ id, time: timeStr });
    lastAddedId = id;
    bumpMetric = 'poop';
    persistTrackerState();
    triggerHaptic('success');
    showToast(`已记录排便 · ${timeStr}`);
    renderTracker();
  }

  function getEntryMins(item) {
    if (typeof item.mins === 'number' && item.mins > 0) return item.mins;
    return calcDurationMinutes(item.start, item.end);
  }

  function renderTracker(resetScroll = false) {
    const todayKey = formatDateKey(new Date());
    const isToday = trackerDateKey === todayKey;
    const log = isToday ? getDayLog(trackerDateKey) : getDayLogReadOnly(trackerDateKey);

    if (!isToday) {
      editingItem = null;
      openBackfill = { milk: false, sleep: false, outing: false, poop: false };
    }

    const totalMilk = log.milk.reduce((sum, item) => sum + (Number(item.ml) || 0), 0);
    const totalSleepMins = log.sleep.reduce((sum, item) => sum + getEntryMins(item), 0);
    const totalOutingMins = log.outing.reduce((sum, item) => sum + getEntryMins(item), 0);
    const poopCount = log.poop.length;

    const nowTime = getNowHHMM();
    const defaultStart = shiftTimeHHMM(nowTime, -60);

    const milkSorted = [...log.milk].sort((a, b) => a.time.localeCompare(b.time));
    const sleepSorted = [...log.sleep].sort((a, b) => a.start.localeCompare(b.start));
    const outingSorted = [...log.outing].sort((a, b) => a.start.localeCompare(b.start));
    const poopSorted = [...log.poop].sort((a, b) => a.time.localeCompare(b.time));

    const activeSleepMins = activeSleep ? Math.max(0, Math.floor((Date.now() - activeSleep.startTs) / 60000)) : 0;
    const activeOutingMins = activeOuting ? Math.max(0, Math.floor((Date.now() - activeOuting.startTs) / 60000)) : 0;

    // Time-since-last texts (live on Today)
    const milkSince = formatSinceMinutes(getLastEventDiffMinutes('milk'));
    const sleepSince = activeSleep
      ? `正在睡眠 · 已睡 ${formatDuration(activeSleepMins)}`
      : formatSinceMinutes(getLastEventDiffMinutes('sleep'));
    const outingSince = activeOuting
      ? `正在外出 · 已外出 ${formatDuration(activeOutingMins)}`
      : formatSinceMinutes(getLastEventDiffMinutes('outing'));
    const poopSince = formatSinceMinutes(getLastEventDiffMinutes('poop'));

    const container = document.getElementById('tracker-scroll');
    const prevScrollTop = container.scrollTop;
    const addedIdForScroll = lastAddedId;

    container.classList.toggle('tracker-readonly', !isToday);

    container.innerHTML = `
      <!-- Date Switcher -->
      <section class="date-nav ${isToday ? 'is-today' : ''}">
        <button class="date-nav-btn" id="tracker-prev-day" aria-label="前一天">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="date-nav-label">
          <span>${formatTrackerDateLabel(trackerDateKey)}</span>
          ${isToday
            ? '<span class="today-tag">当日</span>'
            : '<button class="back-today-btn" id="tracker-back-today">回当日</button>'}
        </div>
        <button class="date-nav-btn" id="tracker-next-day" aria-label="后一天">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </section>

      ${!isToday ? `
        <div class="readonly-notice">
          <span>非当日记录 · 仅查看（不可编辑）</span>
        </div>
      ` : ''}

      <!-- 2x2 Summary Grid -->
      <section class="summary-grid">
        <div class="summary-tile">
          <div class="summary-label">🍼 ${isToday ? '当日奶量' : '该日奶量'}</div>
          <div class="summary-val sage ${bumpMetric === 'milk' ? 'num-bump' : ''}">${totalMilk} ml</div>
          <div class="summary-sub">${isToday ? milkSince : `${log.milk.length} 次 · 目标600+`}</div>
        </div>
        <div class="summary-tile">
          <div class="summary-label">🌙 ${isToday ? '当日睡眠' : '该日睡眠'}</div>
          <div class="summary-val ${bumpMetric === 'sleep' ? 'num-bump' : ''}">${formatDuration(totalSleepMins)}</div>
          <div class="summary-sub">${isToday ? sleepSince : `共 ${log.sleep.length} 段`}</div>
        </div>
        <div class="summary-tile">
          <div class="summary-label">☀️ ${isToday ? '当日外出' : '该日外出'}</div>
          <div class="summary-val ${bumpMetric === 'outing' ? 'num-bump' : ''}">${formatDuration(totalOutingMins)}</div>
          <div class="summary-sub">${isToday ? outingSince : `共 ${log.outing.length} 次`}</div>
        </div>
        <div class="summary-tile">
          <div class="summary-label">🌿 ${isToday ? '当日排便' : '该日排便'}</div>
          <div class="summary-val ${bumpMetric === 'poop' ? 'num-bump' : ''}">${poopCount} 次</div>
          <div class="summary-sub">${isToday ? poopSince : (poopSorted.length ? '最近 ' + poopSorted[poopSorted.length - 1].time : '暂无记录')}</div>
        </div>
      </section>

      <!-- Milk Card -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">🍼 吃奶</h3>
          <div class="card-header-right">
            <span class="card-sub">共 ${totalMilk} ml</span>
            ${isToday ? `<button class="backfill-link" data-backfill="milk">${openBackfill.milk ? '收起' : '补记'}</button>` : ''}
          </div>
        </div>
        ${isToday ? `<div class="since-pill">⏱ ${milkSince}</div>` : ''}

        ${isToday ? `
          <div class="quick-ml-grid">
            <button class="quick-ml-btn" data-ml="120">120ml</button>
            <button class="quick-ml-btn" data-ml="150">150ml</button>
            <button class="quick-ml-btn" data-ml="180">180ml</button>
            <button class="quick-ml-btn" data-ml="210">210ml</button>
          </div>

          <form class="quick-custom-row" id="milk-quick-form">
            <label class="log-field">
              <span class="log-field-label">其他奶量</span>
              <input class="log-input" id="milk-quick-ml" type="number" inputmode="numeric" min="10" max="500" step="5" placeholder="输入 ml" required />
            </label>
            <button class="log-add-btn" type="submit">记当下</button>
          </form>

          ${openBackfill.milk ? `
            <div class="backfill-panel">
              <form class="log-form" id="milk-backfill-form">
                <label class="log-field">
                  <span class="log-field-label">时间</span>
                  <input class="log-input" id="milk-time" type="time" value="${nowTime}" required />
                </label>
                <label class="log-field">
                  <span class="log-field-label">奶量</span>
                  <input class="log-input" id="milk-ml" type="number" inputmode="numeric" min="10" max="500" step="5" placeholder="ml" required />
                </label>
                <button class="log-add-btn" type="submit">补记</button>
              </form>
            </div>
          ` : ''}
        ` : ''}

        ${milkSorted.length ? `
          <div class="log-list">
            ${milkSorted.map(item => {
              const isEditing = isToday && editingItem && editingItem.type === 'milk' && editingItem.id === item.id;
              if (isEditing) {
                return `
                  <form class="log-item-editing" id="inline-edit-form" data-type="milk" data-id="${item.id}">
                    <div class="edit-row-inputs">
                      <label class="log-field">
                        <span class="log-field-label">时间</span>
                        <input class="log-input" id="edit-milk-time" type="time" value="${item.time}" required />
                      </label>
                      <label class="log-field">
                        <span class="log-field-label">奶量</span>
                        <input class="log-input" id="edit-milk-ml" type="number" inputmode="numeric" min="10" max="500" step="5" value="${item.ml}" required />
                      </label>
                    </div>
                    <div class="edit-row-actions">
                      <button type="button" class="edit-cancel-btn" id="inline-edit-cancel">取消</button>
                      <button type="submit" class="edit-save-btn">保存</button>
                    </div>
                  </form>
                `;
              }
              return `
                <div class="log-item ${item.id === lastAddedId ? 'item-enter' : ''}">
                  <div class="log-item-main">
                    <span class="log-time">${item.time}</span>
                    <span class="log-badge">${item.ml} ml</span>
                  </div>
                  ${isToday ? `
                    <div class="log-actions">
                      <button class="log-edit-btn" data-type="milk" data-id="${item.id}" aria-label="编辑">编辑</button>
                      <button class="log-del-btn" data-type="milk" data-id="${item.id}" aria-label="删除">×</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="log-empty">${isToday ? '点上方奶量按钮，自动记录当下时间' : '当日无吃奶记录'}</div>`}
      </section>

      <!-- Sleep Card -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">🌙 睡觉</h3>
          <div class="card-header-right">
            <span class="card-sub">总计 ${formatDuration(totalSleepMins)}</span>
            ${isToday ? `<button class="backfill-link" data-backfill="sleep">${openBackfill.sleep ? '收起' : '补记'}</button>` : ''}
          </div>
        </div>
        ${isToday ? `<div class="since-pill ${activeSleep ? 'active-now' : ''}">⏱ ${sleepSince}</div>` : ''}

        ${isToday ? `
          ${activeSleep ? `
            <div class="sleeping-banner">
              <div>
                <div class="sleeping-status">正在睡觉 · 已睡 ${formatDuration(activeSleepMins)}</div>
                <div class="sleeping-since">${activeSleep.startHHMM} 入睡</div>
              </div>
              <button class="cancel-link" id="cancel-sleep-btn">取消</button>
            </div>
            <button class="primary-tap-btn wake-btn" id="sleep-end-btn">☀️ 睡醒了（记当下 ${nowTime}）</button>
          ` : `
            <button class="primary-tap-btn" id="sleep-start-btn">🌙 睡着了（记当下 ${nowTime}）</button>
          `}

          ${openBackfill.sleep ? `
            <div class="backfill-panel">
              <form class="log-form" id="sleep-backfill-form">
                <label class="log-field">
                  <span class="log-field-label">睡着</span>
                  <input class="log-input" id="sleep-start" type="time" value="${defaultStart}" required />
                </label>
                <label class="log-field">
                  <span class="log-field-label">睡醒</span>
                  <input class="log-input" id="sleep-end" type="time" value="${nowTime}" required />
                </label>
                <button class="log-add-btn" type="submit">补记</button>
              </form>
            </div>
          ` : ''}
        ` : ''}

        ${sleepSorted.length ? `
          <div class="log-list">
            ${sleepSorted.map(item => {
              const isEditing = isToday && editingItem && editingItem.type === 'sleep' && editingItem.id === item.id;
              if (isEditing) {
                return `
                  <form class="log-item-editing" id="inline-edit-form" data-type="sleep" data-id="${item.id}">
                    <div class="edit-row-inputs">
                      <label class="log-field">
                        <span class="log-field-label">睡着</span>
                        <input class="log-input" id="edit-sleep-start" type="time" value="${item.start}" required />
                      </label>
                      <label class="log-field">
                        <span class="log-field-label">睡醒</span>
                        <input class="log-input" id="edit-sleep-end" type="time" value="${item.end}" required />
                      </label>
                    </div>
                    <div class="edit-row-actions">
                      <button type="button" class="edit-cancel-btn" id="inline-edit-cancel">取消</button>
                      <button type="submit" class="edit-save-btn">保存</button>
                    </div>
                  </form>
                `;
              }
              return `
                <div class="log-item ${item.id === lastAddedId ? 'item-enter' : ''}">
                  <div class="log-item-main">
                    <span class="log-time">${item.start} – ${item.end}</span>
                    <span class="log-badge">${formatDuration(getEntryMins(item))}</span>
                  </div>
                  ${isToday ? `
                    <div class="log-actions">
                      <button class="log-edit-btn" data-type="sleep" data-id="${item.id}" aria-label="编辑">编辑</button>
                      <button class="log-del-btn" data-type="sleep" data-id="${item.id}" aria-label="删除">×</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="log-empty">${isToday ? '睡着点一次、睡醒点一次，自动计算时长' : '当日无睡眠记录'}</div>`}
      </section>

      <!-- Outing Card -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">☀️ 外出</h3>
          <div class="card-header-right">
            <span class="card-sub">总计 ${formatDuration(totalOutingMins)}</span>
            ${isToday ? `<button class="backfill-link" data-backfill="outing">${openBackfill.outing ? '收起' : '补记'}</button>` : ''}
          </div>
        </div>
        ${isToday ? `<div class="since-pill ${activeOuting ? 'active-now' : ''}">⏱ ${outingSince}</div>` : ''}

        ${isToday ? `
          ${activeOuting ? `
            <div class="sleeping-banner outing-banner">
              <div>
                <div class="sleeping-status">正在外出 · 已外出 ${formatDuration(activeOutingMins)}</div>
                <div class="sleeping-since">${activeOuting.startHHMM} 出门</div>
              </div>
              <button class="cancel-link" id="cancel-outing-btn">取消</button>
            </div>
            <button class="primary-tap-btn wake-btn" id="outing-end-btn">🏠 回家了（记当下 ${nowTime}）</button>
          ` : `
            <button class="primary-tap-btn outing-btn" id="outing-start-btn">☀️ 外出了（记当下 ${nowTime}）</button>
          `}

          ${openBackfill.outing ? `
            <div class="backfill-panel">
              <form class="log-form" id="outing-backfill-form">
                <label class="log-field">
                  <span class="log-field-label">出门</span>
                  <input class="log-input" id="outing-start" type="time" value="${defaultStart}" required />
                </label>
                <label class="log-field">
                  <span class="log-field-label">回家</span>
                  <input class="log-input" id="outing-end" type="time" value="${nowTime}" required />
                </label>
                <button class="log-add-btn" type="submit">补记</button>
              </form>
            </div>
          ` : ''}
        ` : ''}

        ${outingSorted.length ? `
          <div class="log-list">
            ${outingSorted.map(item => {
              const isEditing = isToday && editingItem && editingItem.type === 'outing' && editingItem.id === item.id;
              if (isEditing) {
                return `
                  <form class="log-item-editing" id="inline-edit-form" data-type="outing" data-id="${item.id}">
                    <div class="edit-row-inputs">
                      <label class="log-field">
                        <span class="log-field-label">出门</span>
                        <input class="log-input" id="edit-outing-start" type="time" value="${item.start}" required />
                      </label>
                      <label class="log-field">
                        <span class="log-field-label">回家</span>
                        <input class="log-input" id="edit-outing-end" type="time" value="${item.end}" required />
                      </label>
                    </div>
                    <div class="edit-row-actions">
                      <button type="button" class="edit-cancel-btn" id="inline-edit-cancel">取消</button>
                      <button type="submit" class="edit-save-btn">保存</button>
                    </div>
                  </form>
                `;
              }
              return `
                <div class="log-item ${item.id === lastAddedId ? 'item-enter' : ''}">
                  <div class="log-item-main">
                    <span class="log-time">${item.start} – ${item.end}</span>
                    <span class="log-badge">${formatDuration(getEntryMins(item))}</span>
                  </div>
                  ${isToday ? `
                    <div class="log-actions">
                      <button class="log-edit-btn" data-type="outing" data-id="${item.id}" aria-label="编辑">编辑</button>
                      <button class="log-del-btn" data-type="outing" data-id="${item.id}" aria-label="删除">×</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="log-empty">${isToday ? '出门点一次、回家点一次，自动计算外出时长' : '当日无外出记录'}</div>`}
      </section>

      <!-- Poop Card -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">🌿 排便</h3>
          <div class="card-header-right">
            <span class="card-sub">共 ${poopCount} 次</span>
            ${isToday ? `<button class="backfill-link" data-backfill="poop">${openBackfill.poop ? '收起' : '补记'}</button>` : ''}
          </div>
        </div>
        ${isToday ? `<div class="since-pill">⏱ ${poopSince}</div>` : ''}

        ${isToday ? `
          <button class="primary-tap-btn soft-btn" id="poop-now-btn">🌿 记一次排便（当下 ${nowTime}）</button>

          ${openBackfill.poop ? `
            <div class="backfill-panel">
              <form class="log-form" id="poop-backfill-form">
                <label class="log-field">
                  <span class="log-field-label">排便时间</span>
                  <input class="log-input" id="poop-time" type="time" value="${nowTime}" required />
                </label>
                <button class="log-add-btn" type="submit">补记</button>
              </form>
            </div>
          ` : ''}
        ` : ''}

        ${poopSorted.length ? `
          <div class="log-list">
            ${poopSorted.map((item, idx) => {
              const isEditing = isToday && editingItem && editingItem.type === 'poop' && editingItem.id === item.id;
              if (isEditing) {
                return `
                  <form class="log-item-editing" id="inline-edit-form" data-type="poop" data-id="${item.id}">
                    <div class="edit-row-inputs">
                      <label class="log-field">
                        <span class="log-field-label">排便时间</span>
                        <input class="log-input" id="edit-poop-time" type="time" value="${item.time}" required />
                      </label>
                    </div>
                    <div class="edit-row-actions">
                      <button type="button" class="edit-cancel-btn" id="inline-edit-cancel">取消</button>
                      <button type="submit" class="edit-save-btn">保存</button>
                    </div>
                  </form>
                `;
              }
              return `
                <div class="log-item ${item.id === lastAddedId ? 'item-enter' : ''}">
                  <div class="log-item-main">
                    <span class="log-time">${item.time}</span>
                    <span class="log-badge">第 ${idx + 1} 次</span>
                  </div>
                  ${isToday ? `
                    <div class="log-actions">
                      <button class="log-edit-btn" data-type="poop" data-id="${item.id}" aria-label="编辑">编辑</button>
                      <button class="log-del-btn" data-type="poop" data-id="${item.id}" aria-label="删除">×</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="log-empty">${isToday ? '点一下按钮即可记录排便时间，每日可多次' : '当日无排便记录'}</div>`}
      </section>
    `;

    lastAddedId = null;
    bumpMetric = null;
    updateTodayTheme();

    container.scrollTop = resetScroll ? 0 : prevScrollTop;
    if (addedIdForScroll) {
      const newEl = container.querySelector('.item-enter');
      if (newEl) {
        requestAnimationFrame(() => {
          newEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
    }

    // Date switcher buttons
    document.getElementById('tracker-prev-day').addEventListener('click', e => {
      animateButton(e.currentTarget);
      triggerHaptic('light');
      shiftTrackerDay(-1);
    });

    document.getElementById('tracker-next-day').addEventListener('click', e => {
      animateButton(e.currentTarget);
      triggerHaptic('light');
      shiftTrackerDay(1);
    });

    const backTodayBtn = document.getElementById('tracker-back-today');
    if (backTodayBtn) {
      backTodayBtn.addEventListener('click', () => {
        triggerHaptic('light');
        editingItem = null;
        trackerDateKey = formatDateKey(new Date());
        renderTracker(true);
      });
    }

    if (!isToday) return;

    container.querySelectorAll('.backfill-link').forEach(btn => {
      btn.addEventListener('click', () => {
        triggerHaptic('light');
        const key = btn.dataset.backfill;
        openBackfill[key] = !openBackfill[key];
        renderTracker();
      });
    });

    container.querySelectorAll('.quick-ml-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        animateButton(btn);
        addMilkNow(btn.dataset.ml);
      });
    });

    const milkQuickForm = document.getElementById('milk-quick-form');
    if (milkQuickForm) {
      milkQuickForm.addEventListener('submit', e => {
        e.preventDefault();
        const ml = Number(document.getElementById('milk-quick-ml').value);
        addMilkNow(ml);
      });
    }

    const milkBackfillForm = document.getElementById('milk-backfill-form');
    if (milkBackfillForm) {
      milkBackfillForm.addEventListener('submit', e => {
        e.preventDefault();
        const time = document.getElementById('milk-time').value;
        const ml = Number(document.getElementById('milk-ml').value);
        if (!time || !ml || ml <= 0) return;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        getDayLog(trackerDateKey).milk.push({ id, time, ml });
        openBackfill.milk = false;
        lastAddedId = id;
        bumpMetric = 'milk';
        persistTrackerState();
        triggerHaptic('success');
        showToast(`已补记吃奶 ${ml}ml · ${time}`);
        renderTracker();
      });
    }

    const sleepStartBtn = document.getElementById('sleep-start-btn');
    if (sleepStartBtn) sleepStartBtn.addEventListener('click', () => { animateButton(sleepStartBtn); startSleepNow(); });
    const sleepEndBtn = document.getElementById('sleep-end-btn');
    if (sleepEndBtn) sleepEndBtn.addEventListener('click', () => { animateButton(sleepEndBtn); endSleepNow(); });
    const cancelSleepBtn = document.getElementById('cancel-sleep-btn');
    if (cancelSleepBtn) cancelSleepBtn.addEventListener('click', cancelActiveSleep);

    const sleepBackfillForm = document.getElementById('sleep-backfill-form');
    if (sleepBackfillForm) {
      sleepBackfillForm.addEventListener('submit', e => {
        e.preventDefault();
        const start = document.getElementById('sleep-start').value;
        const end = document.getElementById('sleep-end').value;
        if (!start || !end) return;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        getDayLog(trackerDateKey).sleep.push({ id, start, end });
        openBackfill.sleep = false;
        lastAddedId = id;
        bumpMetric = 'sleep';
        persistTrackerState();
        triggerHaptic('success');
        showToast(`已补记睡眠 ${formatDuration(calcDurationMinutes(start, end))}`);
        renderTracker();
      });
    }

    // Outing events
    const outingStartBtn = document.getElementById('outing-start-btn');
    if (outingStartBtn) outingStartBtn.addEventListener('click', () => { animateButton(outingStartBtn); startOutingNow(); });
    const outingEndBtn = document.getElementById('outing-end-btn');
    if (outingEndBtn) outingEndBtn.addEventListener('click', () => { animateButton(outingEndBtn); endOutingNow(); });
    const cancelOutingBtn = document.getElementById('cancel-outing-btn');
    if (cancelOutingBtn) cancelOutingBtn.addEventListener('click', cancelActiveOuting);

    const outingBackfillForm = document.getElementById('outing-backfill-form');
    if (outingBackfillForm) {
      outingBackfillForm.addEventListener('submit', e => {
        e.preventDefault();
        const start = document.getElementById('outing-start').value;
        const end = document.getElementById('outing-end').value;
        if (!start || !end) return;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        getDayLog(trackerDateKey).outing.push({ id, start, end });
        openBackfill.outing = false;
        lastAddedId = id;
        bumpMetric = 'outing';
        persistTrackerState();
        triggerHaptic('success');
        showToast(`已补记外出 ${formatDuration(calcDurationMinutes(start, end))}`);
        renderTracker();
      });
    }

    const poopBtn = document.getElementById('poop-now-btn');
    if (poopBtn) poopBtn.addEventListener('click', () => { animateButton(poopBtn); addPoopNow(); });

    const poopBackfillForm = document.getElementById('poop-backfill-form');
    if (poopBackfillForm) {
      poopBackfillForm.addEventListener('submit', e => {
        e.preventDefault();
        const time = document.getElementById('poop-time').value;
        if (!time) return;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        getDayLog(trackerDateKey).poop.push({ id, time });
        openBackfill.poop = false;
        lastAddedId = id;
        bumpMetric = 'poop';
        persistTrackerState();
        triggerHaptic('success');
        showToast(`已补记排便 · ${time}`);
        renderTracker();
      });
    }

    // Inline edit
    container.querySelectorAll('.log-edit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        triggerHaptic('light');
        editingItem = { type: btn.dataset.type, id: btn.dataset.id };
        renderTracker();
      });
    });

    const editCancelBtn = document.getElementById('inline-edit-cancel');
    if (editCancelBtn) {
      editCancelBtn.addEventListener('click', () => {
        triggerHaptic('light');
        editingItem = null;
        renderTracker();
      });
    }

    const editForm = document.getElementById('inline-edit-form');
    if (editForm) {
      editForm.addEventListener('submit', e => {
        e.preventDefault();
        const type = editForm.dataset.type;
        const id = editForm.dataset.id;
        const dayLog = getDayLog(trackerDateKey);
        const target = dayLog[type].find(item => item.id === id);
        if (!target) {
          editingItem = null;
          renderTracker();
          return;
        }
        if (type === 'milk') {
          const time = document.getElementById('edit-milk-time').value;
          const ml = Number(document.getElementById('edit-milk-ml').value);
          if (!time || !ml || ml <= 0) return;
          target.time = time;
          target.ml = ml;
          bumpMetric = 'milk';
        } else if (type === 'sleep') {
          const start = document.getElementById('edit-sleep-start').value;
          const end = document.getElementById('edit-sleep-end').value;
          if (!start || !end) return;
          target.start = start;
          target.end = end;
          delete target.mins;
          bumpMetric = 'sleep';
        } else if (type === 'outing') {
          const start = document.getElementById('edit-outing-start').value;
          const end = document.getElementById('edit-outing-end').value;
          if (!start || !end) return;
          target.start = start;
          target.end = end;
          delete target.mins;
          bumpMetric = 'outing';
        } else if (type === 'poop') {
          const time = document.getElementById('edit-poop-time').value;
          if (!time) return;
          target.time = time;
          bumpMetric = 'poop';
        }
        editingItem = null;
        lastAddedId = id;
        persistTrackerState();
        triggerHaptic('success');
        showToast('已更新记录');
        renderTracker();
      });
    }

    // Delete item
    container.querySelectorAll('.log-del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        triggerHaptic('light');
        const type = btn.dataset.type;
        const id = btn.dataset.id;
        const dayLog = getDayLog(trackerDateKey);
        dayLog[type] = dayLog[type].filter(item => item.id !== id);
        if (editingItem && editingItem.type === type && editingItem.id === id) {
          editingItem = null;
        }
        persistTrackerState();
        renderTracker();
      });
    });
  }

  // ===== Daily Tracker Overview Modal =====
  function getOverviewDateKeys() {
    const keySet = new Set();
    for (let i = 1; i <= 31; i++) {
      keySet.add(formatDateKey(new Date(2026, 11, 14 + i)));
    }
    keySet.add(formatDateKey(new Date()));
    keySet.add(trackerDateKey);
    Object.keys(trackerLogs).forEach(k => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) keySet.add(k);
    });
    return Array.from(keySet).sort();
  }

  function renderTrackerOverview() {
    const grid = document.getElementById('overview-grid');
    const todayKey = formatDateKey(new Date());
    const keys = getOverviewDateKeys();

    grid.innerHTML = keys.map(key => {
      const log = getDayLogReadOnly(key);
      const totalMilk = log.milk.reduce((sum, item) => sum + (Number(item.ml) || 0), 0);
      const totalSleepMins = log.sleep.reduce((sum, item) => sum + getEntryMins(item), 0);
      const totalOutingMins = log.outing.reduce((sum, item) => sum + getEntryMins(item), 0);
      const poopCount = log.poop.length;
      const hasAny = totalMilk > 0 || totalSleepMins > 0 || totalOutingMins > 0 || poopCount > 0;
      const isToday = key === todayKey;
      const isSelected = key === trackerDateKey;

      const d = parseDateKey(key);
      const shortDate = `${d.getMonth() + 1}/${d.getDate()}`;
      const cls = ['overview-cell'];
      if (!hasAny && !isToday) cls.push('is-empty-day');
      if (isToday) cls.push('is-today-cell');
      if (isSelected) cls.push('is-selected');

      return `
        <button class="${cls.join(' ')}" data-date="${key}">
          <div class="overview-head">
            <span class="overview-date">${shortDate}</span>
            ${isToday ? '<span class="overview-today-dot">当日</span>' : ''}
          </div>
          <div class="overview-stat ${totalMilk ? '' : 'muted'}">🍼 ${totalMilk ? `${totalMilk}ml` : '—'}</div>
          <div class="overview-stat ${totalSleepMins ? '' : 'muted'}">🌙 ${formatDurationCompact(totalSleepMins)}</div>
          <div class="overview-stat ${totalOutingMins ? '' : 'muted'}">☀️ ${formatDurationCompact(totalOutingMins)}</div>
          <div class="overview-stat ${poopCount ? '' : 'muted'}">🌿 ${poopCount ? `${poopCount}次` : '—'}</div>
        </button>
      `;
    }).join('');
  }

  function toggleTrackerOverview(show) {
    const modal = document.getElementById('tracker-overview-modal');
    if (show) {
      triggerHaptic('light');
      renderTrackerOverview();
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
    }
  }

  setInterval(() => {
    const isToday = trackerDateKey === formatDateKey(new Date());
    if (activeTab === 'tracker' && isToday && !editingItem && !openBackfill.milk && !openBackfill.sleep && !openBackfill.outing && !openBackfill.poop) {
      const focused = document.activeElement;
      if (!focused || focused.tagName !== 'INPUT') {
        renderTracker();
      }
    }
  }, 30000);

  // ===== Recipe Tab Logic =====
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
    const todayKey = formatDateKey(new Date());
    strip.innerHTML = meals.map(m => {
      const isSelected = m.day === selectedDay;
      const isEaten = eatenDays.has(m.day);
      const dt = getMealDate(m.day);
      const isToday = formatDateKey(new Date(2026, 11, 14 + m.day)) === todayKey;
      const dotColor = m.type === 'liver' ? 'var(--liver-dot)' : m.type === 'fish' ? 'var(--fish-dot)' : '';
      const classes = ['day-pill'];
      if (isEaten) classes.push('is-eaten');
      if (isSelected) classes.push('is-selected');
      return `
        <button class="${classes.join(' ')}" id="strip-day-${m.day}" data-day="${m.day}">
          <span class="m-label">${isToday ? '当日' : dt.monthLabel}</span>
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

    const recipeDate = new Date(2026, 11, 14 + m.day);
    const isTodayRecipe = formatDateKey(recipeDate) === formatDateKey(new Date());

    const container = document.getElementById('recipe-scroll');
    container.innerHTML = `
      <section class="card">
        <div class="hero-top">
          <div style="min-width:0">
            <div class="hero-meta">
              <span class="hero-date">${dt.fullLabel} · 第${m.day}天</span>
              ${isTodayRecipe ? '<span class="today-tag">当日</span>' : ''}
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

    updateTodayTheme();

    const eatenBtn = document.getElementById('toggle-eaten-btn');
    if (eatenBtn) {
      eatenBtn.addEventListener('click', () => {
        animateButton(eatenBtn);
        toggleEaten(m.day);
      });
    }

    const noteInput = document.getElementById('daily-note-input');
    if (noteInput) {
      noteInput.addEventListener('input', e => {
        dayNotes[m.day] = e.target.value;
        persistRecipeState();
      });
    }

    container.querySelectorAll('.method-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        triggerHaptic('light');
        cookMode = btn.dataset.mode;
        renderDayDetail();
      });
    });
  }

  function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    const todayKey = formatDateKey(new Date());
    grid.innerHTML = meals.map(m => {
      const isEaten = eatenDays.has(m.day);
      const isSelected = m.day === selectedDay;
      const dt = getMealDate(m.day);
      const isToday = formatDateKey(new Date(2026, 11, 14 + m.day)) === todayKey;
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
          <span class="cal-date">${dt.shortLabel}${isToday ? '·当日' : ''}</span>
          <span class="cal-meat">${m.meat}</span>
        </button>
      `;
    }).join('');
  }

  function selectDay(day, shouldScrollStrip = true) {
    if (day < 1 || day > 31) return;
    selectedDay = day;
    cookMode = 'fry';
    persistRecipeState();
    renderDayStrip();
    renderDayDetail();
    document.getElementById('recipe-scroll').scrollTop = 0;
    if (shouldScrollStrip) {
      const el = document.getElementById(`strip-day-${day}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  function toggleEaten(day) {
    let marked = false;
    if (eatenDays.has(day)) {
      eatenDays.delete(day);
    } else {
      eatenDays.add(day);
      marked = true;
    }
    persistRecipeState();
    triggerHaptic(marked ? 'success' : 'light');
    if (marked) showToast(`已标记 第${day}天 已吃`);
    renderProgress();
    renderDayStrip();
    renderDayDetail();
  }

  function toggleCalendar(show) {
    const modal = document.getElementById('calendar-modal');
    if (show) {
      triggerHaptic('light');
      renderCalendar();
      modal.classList.remove('hidden');
    } else {
      modal.classList.add('hidden');
    }
  }

  function switchTab(tab, fromUser = false) {
    if (fromUser) triggerHaptic('light');
    activeTab = tab;
    const vTracker = document.getElementById('view-tracker');
    const vRecipes = document.getElementById('view-recipes');
    const vGuide = document.getElementById('view-guide');
    const tTracker = document.getElementById('tab-tracker');
    const tRecipes = document.getElementById('tab-recipes');
    const tGuide = document.getElementById('tab-guide');
    const title = document.getElementById('header-title');
    const subtitle = document.getElementById('header-subtitle');
    const progressPill = document.getElementById('progress-pill');
    const calBtn = document.getElementById('calendar-btn');

    vTracker.classList.toggle('hidden', tab !== 'tracker');
    vRecipes.classList.toggle('hidden', tab !== 'recipes');
    vGuide.classList.toggle('hidden', tab !== 'guide');

    tTracker.classList.toggle('active', tab === 'tracker');
    tRecipes.classList.toggle('active', tab === 'recipes');
    tGuide.classList.toggle('active', tab === 'guide');

    if (tab === 'tracker') {
      title.textContent = '豆角日常记录';
      subtitle.textContent = '吃奶 · 睡眠 · 外出 · 排便';
      progressPill.classList.add('hidden-el');
      calBtn.classList.remove('hidden-btn');
      renderTracker();
    } else if (tab === 'recipes') {
      title.textContent = '豆角的辅食计划';
      subtitle.textContent = '2026.12.15 起 · 约 7 月龄 · 配方奶喂养';
      progressPill.classList.remove('hidden-el');
      calBtn.classList.remove('hidden-btn');
      updateTodayTheme();
      setTimeout(() => {
        const el = document.getElementById(`strip-day-${selectedDay}`);
        if (el) el.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
      }, 30);
    } else {
      title.textContent = '喂养指南';
      subtitle.textContent = '性状 · 用量 · 安全与护理';
      progressPill.classList.add('hidden-el');
      calBtn.classList.add('hidden-btn');
      updateTodayTheme();
    }
  }

  // Event listeners
  document.getElementById('day-strip').addEventListener('click', e => {
    const btn = e.target.closest('.day-pill');
    if (btn) {
      triggerHaptic('light');
      selectDay(Number(btn.dataset.day), true);
    }
  });

  document.getElementById('calendar-grid').addEventListener('click', e => {
    const btn = e.target.closest('.cal-cell');
    if (btn) {
      triggerHaptic('light');
      toggleCalendar(false);
      if (activeTab !== 'recipes') switchTab('recipes');
      selectDay(Number(btn.dataset.day));
    }
  });

  document.getElementById('overview-grid').addEventListener('click', e => {
    const btn = e.target.closest('.overview-cell');
    if (btn) {
      triggerHaptic('light');
      toggleTrackerOverview(false);
      editingItem = null;
      openBackfill = { milk: false, sleep: false, outing: false, poop: false };
      trackerDateKey = btn.dataset.date;
      if (activeTab !== 'tracker') switchTab('tracker');
      else renderTracker(true);
    }
  });

  document.getElementById('calendar-btn').addEventListener('click', () => {
    if (activeTab === 'tracker') toggleTrackerOverview(true);
    else if (activeTab === 'recipes') toggleCalendar(true);
  });

  document.getElementById('calendar-done-btn').addEventListener('click', () => toggleCalendar(false));
  document.getElementById('calendar-modal').addEventListener('click', e => {
    if (e.target.id === 'calendar-modal') toggleCalendar(false);
  });

  document.getElementById('overview-done-btn').addEventListener('click', () => toggleTrackerOverview(false));
  document.getElementById('tracker-overview-modal').addEventListener('click', e => {
    if (e.target.id === 'tracker-overview-modal') toggleTrackerOverview(false);
  });

  document.getElementById('tab-tracker').addEventListener('click', () => switchTab('tracker', true));
  document.getElementById('tab-recipes').addEventListener('click', () => switchTab('recipes', true));
  document.getElementById('tab-guide').addEventListener('click', () => switchTab('guide', true));

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Init
  initFeedbackElements();
  renderProgress();
  renderDayStrip();
  renderDayDetail();
  switchTab('tracker');
})();
