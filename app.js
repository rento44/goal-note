import {
  initializeIfNeeded,
  saveGoal,
  deleteGoal,
  setMeta,
  compressImage,
  exportBackup,
  importBackup,
  DEFAULT_SETTINGS,
} from './db.js';

// App State
const state = {
  goals: [],
  categories: [],
  settings: { ...DEFAULT_SETTINGS },
  activeTab: 'category', // 'category' | 'list' | 'decade'
  showArchive: false,
  editingImageDataUrl: null,
  editingStars: 3,
};

// DOM Elements
const el = {
  headerTitle: document.getElementById('header-title'),
  btnSettings: document.getElementById('btn-settings'),
  btnArchive: document.getElementById('btn-archive'),
  archiveBadge: document.getElementById('archive-badge'),
  btnSort: document.getElementById('btn-sort'),
  btnAdd: document.getElementById('btn-add'),
  segmentedWrap: document.querySelector('.segmented-wrap'),
  segBtns: document.querySelectorAll('.seg-btn'),
  archiveBanner: document.getElementById('archive-banner'),
  btnExitArchive: document.getElementById('btn-exit-archive'),
  goalList: document.getElementById('goal-list'),

  // Goal modal
  modalGoal: document.getElementById('modal-goal'),
  goalModalTitle: document.getElementById('goal-modal-title'),
  btnGoalCancel: document.getElementById('btn-goal-cancel'),
  btnGoalSave: document.getElementById('btn-goal-save'),
  goalForm: document.getElementById('goal-form'),
  goalId: document.getElementById('goal-id'),
  goalTitle: document.getElementById('goal-title'),
  goalCategory: document.getElementById('goal-category'),
  btnQuickCat: document.getElementById('btn-quick-cat'),
  btnQuickCatDelete: document.getElementById('btn-quick-cat-delete'),
  starPicker: document.getElementById('star-picker'),
  goalTargetDate: document.getElementById('goal-target-date'),
  goalTargetAge: document.getElementById('goal-target-age'),
  goalAchievedDate: document.getElementById('goal-achieved-date'),
  goalAchieved: document.getElementById('goal-achieved'),
  goalMemo: document.getElementById('goal-memo'),
  goalEditActions: document.getElementById('goal-edit-actions'),
  btnGoalDelete: document.getElementById('btn-goal-delete'),
  photoInput: document.getElementById('goal-photo-input'),
  photoDropzone: document.getElementById('photo-dropzone'),
  photoPreviewWrap: document.getElementById('photo-preview-wrap'),
  photoPreview: document.getElementById('photo-preview'),
  btnPhotoRemove: document.getElementById('btn-photo-remove'),

  // Sort modal
  modalSort: document.getElementById('modal-sort'),
  btnSortClose: document.getElementById('btn-sort-close'),
  sortOptions: document.getElementById('sort-options'),

  // Settings modal
  modalSettings: document.getElementById('modal-settings'),
  btnSettingsClose: document.getElementById('btn-settings-close'),
  settingBirthYear: document.getElementById('setting-birth-year'),
  settingPasscodeToggle: document.getElementById('setting-passcode-toggle'),
  passcodeActions: document.getElementById('passcode-actions'),
  btnChangePasscode: document.getElementById('btn-change-passcode'),
  btnLockNow: document.getElementById('btn-lock-now'),
  categoryManagerList: document.getElementById('category-manager-list'),
  newCategoryName: document.getElementById('new-category-name'),
  btnAddCategory: document.getElementById('btn-add-category'),
  btnExportJson: document.getElementById('btn-export-json'),
  importJsonInput: document.getElementById('import-json-input'),

  // Lightbox & Toast
  lightbox: document.getElementById('lightbox'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxCaption: document.getElementById('lightbox-caption'),
  btnLightboxClose: document.getElementById('btn-lightbox-close'),
  toast: document.getElementById('toast'),

  // Passcode Lock Screen
  lockScreen: document.getElementById('lock-screen'),
  lockMessage: document.getElementById('lock-message'),
  lockDots: document.getElementById('lock-dots'),
  lockError: document.getElementById('lock-error'),
  lockKeypad: document.getElementById('lock-keypad'),
  btnLockCancel: document.getElementById('btn-lock-cancel'),
  lockKeySpacer: document.getElementById('lock-key-spacer'),
};

// Passcode UI State
const lockState = {
  open: false,
  mode: 'unlock', // 'unlock' | 'setup' | 'change' | 'disable'
  step: 0,
  input: '',
  firstPin: '',
  hiddenAt: null,
  suppressAutoLock: false,
};

let toastTimer = null;
function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2200);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateSlash(isoDate) {
  if (!isoDate) return '-';
  return isoDate.replace(/-/g, '/');
}

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDurationText(isoDate) {
  if (!isoDate) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const diff = Math.round((target - todayStart) / 86400000);
  const absDays = Math.abs(diff);

  if (absDays === 0) return { diff: 0, text: '今日まで' };
  if (absDays <= 31) return { diff, text: `${absDays}日` };

  const from = diff >= 0 ? todayStart : target;
  const to = diff >= 0 ? target : todayStart;

  let years = to.getFullYear() - from.getFullYear();
  let months = to.getMonth() - from.getMonth();
  let days = to.getDate() - from.getDate();

  if (days < 0) {
    const prevMonthLastDay = new Date(to.getFullYear(), to.getMonth(), 0).getDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  if (absDays <= 365 && years > 0) {
    months += years * 12;
    years = 0;
  }

  let text = '';
  if (absDays > 365 && years > 0) text += `${years}年`;
  if (months > 0) text += `${months}カ月`;
  if (days > 0) text += `${days}日`;
  if (!text) text = `${absDays}日`;

  return { diff, text };
}

function renderCountdownBadge(goal) {
  if (goal.achieved) {
    return `<span class="countdown-pill done">達成</span>`;
  }
  const info = formatDurationText(goal.targetDate);
  if (info) {
    if (info.diff < 0) return `<span class="countdown-pill overdue">${info.text}超過</span>`;
    if (info.diff === 0) return `<span class="countdown-pill soon">今日まで</span>`;
    if (info.diff <= 14) return `<span class="countdown-pill soon">あと${info.text}</span>`;
    return `<span class="countdown-pill">あと${info.text}</span>`;
  }
  const targetAge = Number(goal.targetAge);
  const birthYear = parseInt(state.settings.birthYear, 10);
  if (targetAge > 0 && birthYear >= 1920 && birthYear <= 2025) {
    const currentAge = new Date().getFullYear() - birthYear;
    const diffYears = targetAge - currentAge;
    if (diffYears > 0) return `<span class="countdown-pill">あと約${diffYears}年</span>`;
    if (diffYears === 0) return `<span class="countdown-pill soon">今年(${targetAge}歳)</span>`;
    return `<span class="countdown-pill overdue">${Math.abs(diffYears)}年超過</span>`;
  }
  return '';
}

function getDecadeLabel(goal) {
  const targetAge = Number(goal.targetAge);
  if (targetAge > 0) {
    if (targetAge < 10) return '10歳未満';
    const decade = Math.floor(targetAge / 10) * 10;
    return `${decade}代`;
  }
  if (!goal.targetDate) return '時期未設定';
  const targetYear = parseInt(goal.targetDate.slice(0, 4), 10);
  if (!targetYear) return '時期未設定';
  const birthYear = parseInt(state.settings.birthYear, 10);
  if (birthYear && birthYear >= 1920 && birthYear <= 2025) {
    const age = targetYear - birthYear;
    if (age < 10) return '10歳未満';
    const decade = Math.floor(age / 10) * 10;
    return `${decade}代`;
  }
  return `${targetYear}年`;
}

function getEffectiveSortDate(goal) {
  if (goal.targetDate) return goal.targetDate;
  const targetAge = Number(goal.targetAge);
  const birthYear = parseInt(state.settings.birthYear, 10);
  if (targetAge > 0 && birthYear >= 1920 && birthYear <= 2025) {
    return `${birthYear + targetAge}-12-31`;
  }
  return '';
}

function getSortedGoals(goals) {
  const copy = [...goals];
  switch (state.settings.sortBy) {
    case 'stars':
      return copy.sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || (a.order ?? 0) - (b.order ?? 0));
    case 'date':
      return copy.sort((a, b) => {
        const da = getEffectiveSortDate(a);
        const db = getEffectiveSortDate(b);
        if (!da && !db) return (a.order ?? 0) - (b.order ?? 0);
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      });
    case 'title':
      return copy.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ja'));
    case 'order':
    default:
      return copy.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
}

function getCategoryName(categoryId) {
  const cat = state.categories.find((c) => c.id === categoryId);
  return cat ? cat.name : '未分類';
}

function renderStars(count) {
  const n = Math.max(1, Math.min(5, Number(count) || 1));
  return '★'.repeat(n);
}

function buildGoalRowHtml(goal, displayNum, showCategoryTag = false) {
  const thumbHtml = goal.imageDataUrl
    ? `<img class="goal-thumb" src="${goal.imageDataUrl}" alt="${escapeHtml(goal.title)}" loading="lazy" />`
    : `<div class="goal-thumb-placeholder" aria-hidden="true">📷</div>`;

  const achievedText = goal.achieved
    ? `<span class="goal-achieved-date">✓ ${formatDateSlash(goal.achievedDate || goal.targetDate)}</span>`
    : `<span>-</span>`;

  const hasAge = Number(goal.targetAge) > 0;
  const targetDisplay = goal.targetDate
    ? `<span>${formatDateSlash(goal.targetDate)}</span>${hasAge ? `<span class="goal-age-tag">${Number(goal.targetAge)}歳</span>` : ''}`
    : hasAge
      ? `<span class="goal-age-tag">${Number(goal.targetAge)}歳まで</span>`
      : `<span>-</span>`;

  return `
    <article class="goal-row" data-id="${goal.id}">
      <div class="goal-info">
        <div>
          <div class="goal-title-line">
            <span class="goal-num">${displayNum}</span>
            <span class="goal-title">${escapeHtml(goal.title)}</span>
          </div>
          ${showCategoryTag ? `<span class="goal-cat-tag">${escapeHtml(getCategoryName(goal.categoryId))}</span>` : ''}
        </div>
        <div class="goal-meta-bottom">
          <div class="goal-stars" aria-label="重要度${goal.stars}">${renderStars(goal.stars)}</div>
          <div class="goal-dates">
            ${targetDisplay}
            ${achievedText}
            ${renderCountdownBadge(goal)}
          </div>
        </div>
      </div>
      <div class="goal-thumb-wrap" data-thumb-id="${goal.id}">
        ${thumbHtml}
      </div>
    </article>
  `;
}

function buildYearlyAlbumHtml(goals) {
  const groups = new Map();
  goals.forEach((goal) => {
    const dateStr = goal.achievedDate || goal.targetDate || '';
    const year = /^\d{4}/.test(dateStr) ? `${dateStr.slice(0, 4)}年` : '年未設定';
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(goal);
  });

  const sortedYears = [...groups.keys()].sort((a, b) => {
    if (a === '年未設定') return 1;
    if (b === '年未設定') return -1;
    return b.localeCompare(a, 'ja', { numeric: true });
  });

  let html = '';
  for (const year of sortedYears) {
    const items = groups.get(year).sort((a, b) =>
      (b.achievedDate || '').localeCompare(a.achievedDate || '')
    );
    html += `<section class="album-year-section">`;
    html += `<div class="section-header"><span>${escapeHtml(year)}</span><span>${items.length}件達成</span></div>`;
    html += `<div class="album-grid">`;
    for (const goal of items) {
      const photoHtml = goal.imageDataUrl
        ? `<img src="${goal.imageDataUrl}" alt="${escapeHtml(goal.title)}" loading="lazy" />`
        : `<div class="album-photo-placeholder" aria-hidden="true">🏆</div>`;
      const shortDate = goal.achievedDate
        ? goal.achievedDate.slice(5).replace('-', '/')
        : '達成';
      html += `
        <article class="album-card" data-id="${goal.id}">
          <div class="album-photo-box" data-thumb-id="${goal.id}">
            ${photoHtml}
            <span class="album-date-badge">${escapeHtml(shortDate)}</span>
          </div>
          <div class="album-card-body">
            <div class="album-card-title">${escapeHtml(goal.title)}</div>
            <div class="album-card-meta">
              <span class="album-card-cat">${escapeHtml(getCategoryName(goal.categoryId))}</span>
              <span class="album-card-stars">${renderStars(goal.stars)}</span>
            </div>
          </div>
        </article>
      `;
    }
    html += `</div></section>`;
  }
  return html;
}

function renderList() {
  // Header & archive state
  const achievedTotal = state.goals.filter((g) => g.achieved).length;
  el.archiveBadge.textContent = String(achievedTotal);
  el.archiveBadge.classList.toggle('hidden', achievedTotal === 0);
  el.btnArchive.classList.toggle('active', state.showArchive);
  el.archiveBanner.classList.toggle('hidden', !state.showArchive);
  el.segmentedWrap.classList.toggle('hidden', state.showArchive);
  el.headerTitle.textContent = state.showArchive ? '達成アルバム' : 'Goal Note';

  const filtered = getSortedGoals(
    state.goals.filter((g) => (state.showArchive ? g.achieved : !g.achieved))
  );

  if (filtered.length === 0) {
    el.goalList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${state.showArchive ? '🏆' : '✨'}</div>
        <p>${
          state.showArchive
            ? 'まだ達成済みの目標がありません。<br>目標を達成すると、年別アルバムに思い出が並びます。'
            : 'まだ目標が登録されていません。<br>右上の「＋」から目標を書き出してみましょう！'
        }</p>
        ${
          state.showArchive
            ? `<button type="button" class="primary-pill-btn" id="empty-back-btn">進行中の目標へ</button>`
            : `<button type="button" class="primary-pill-btn" id="empty-add-btn">＋ 最初の目標を追加</button>`
        }
      </div>
    `;
    const backBtn = document.getElementById('empty-back-btn');
    if (backBtn) backBtn.addEventListener('click', () => { state.showArchive = false; renderList(); });
    const addBtn = document.getElementById('empty-add-btn');
    if (addBtn) addBtn.addEventListener('click', () => openGoalModal(null));
    return;
  }

  if (state.showArchive) {
    el.goalList.innerHTML = buildYearlyAlbumHtml(filtered);
    return;
  }

  let html = '';
  let runningNum = 1;

  if (state.activeTab === 'category') {
    const groups = new Map();
    state.categories.forEach((cat) => groups.set(cat.id, { name: cat.name, items: [] }));
    filtered.forEach((goal) => {
      if (!groups.has(goal.categoryId)) {
        groups.set(goal.categoryId, { name: getCategoryName(goal.categoryId), items: [] });
      }
      groups.get(goal.categoryId).items.push(goal);
    });

    for (const [, group] of groups) {
      if (group.items.length === 0) continue;
      html += `<div class="section-header"><span>${escapeHtml(group.name)} (${group.items.length})</span></div>`;
      for (const goal of group.items) {
        html += buildGoalRowHtml(goal, runningNum++, false);
      }
    }
  } else if (state.activeTab === 'list') {
    for (const goal of filtered) {
      html += buildGoalRowHtml(goal, runningNum++, true);
    }
  } else if (state.activeTab === 'decade') {
    const groups = new Map();
    filtered.forEach((goal) => {
      const label = getDecadeLabel(goal);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(goal);
    });
    const sortedLabels = [...groups.keys()].sort((a, b) => {
      if (a === '時期未設定') return 1;
      if (b === '時期未設定') return -1;
      return a.localeCompare(b, 'ja', { numeric: true });
    });
    for (const label of sortedLabels) {
      const items = groups.get(label);
      html += `<div class="section-header"><span>${escapeHtml(label)} (${items.length})</span></div>`;
      for (const goal of items) {
        html += buildGoalRowHtml(goal, runningNum++, true);
      }
    }
  }

  el.goalList.innerHTML = html;
}

// Star picker helpers
function setPickerStars(value) {
  state.editingStars = value;
  el.starPicker.querySelectorAll('.star-btn').forEach((btn) => {
    const s = Number(btn.dataset.star);
    btn.classList.toggle('active', s <= value);
  });
}

function updatePhotoPreviewUI(dataUrl) {
  state.editingImageDataUrl = dataUrl;
  if (dataUrl) {
    el.photoPreview.src = dataUrl;
    el.photoPreviewWrap.classList.remove('hidden');
    el.photoDropzone.classList.add('hidden');
  } else {
    el.photoPreview.src = '';
    el.photoPreviewWrap.classList.add('hidden');
    el.photoDropzone.classList.remove('hidden');
  }
}

function populateCategorySelect(selectedId) {
  el.goalCategory.innerHTML = state.categories
    .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
    .join('');
  if (selectedId && state.categories.some((c) => c.id === selectedId)) {
    el.goalCategory.value = selectedId;
  } else if (state.categories.length > 0) {
    el.goalCategory.value = state.categories[0].id;
  }
  el.btnQuickCatDelete.disabled = state.categories.length <= 1;
}

function openGoalModal(goalId) {
  const existing = goalId ? state.goals.find((g) => g.id === goalId) : null;
  el.goalId.value = existing ? existing.id : '';
  el.goalModalTitle.textContent = existing ? '目標を編集' : '目標を追加';
  el.goalTitle.value = existing ? existing.title : '';
  populateCategorySelect(existing ? existing.categoryId : state.categories[0]?.id);
  setPickerStars(existing ? existing.stars : 3);
  el.goalTargetDate.value = existing?.targetDate || '';
  el.goalTargetAge.value = existing?.targetAge ? String(existing.targetAge) : '';
  el.goalAchieved.checked = Boolean(existing?.achieved);
  el.goalAchievedDate.value = existing?.achievedDate || '';
  el.goalMemo.value = existing?.memo || '';
  updatePhotoPreviewUI(existing?.imageDataUrl || null);
  el.goalEditActions.classList.toggle('hidden', !existing);
  el.photoInput.value = '';

  el.modalGoal.classList.remove('hidden');
  if (!existing) {
    setTimeout(() => el.goalTitle.focus(), 180);
  }
}

function closeGoalModal() {
  el.modalGoal.classList.add('hidden');
}

async function handleSaveGoal() {
  const title = el.goalTitle.value.trim();
  if (!title) {
    showToast('目標タイトルを入力してください');
    el.goalTitle.focus();
    return;
  }

  const existingId = el.goalId.value;
  const existing = existingId ? state.goals.find((g) => g.id === existingId) : null;
  const achieved = el.goalAchieved.checked;
  const achievedDate = achieved ? el.goalAchievedDate.value || todayIso() : null;
  const now = Date.now();

  const parsedAge = parseInt(el.goalTargetAge.value, 10);
  const targetAge = Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : null;

  const goal = {
    id: existing ? existing.id : `goal-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    categoryId: el.goalCategory.value || state.categories[0]?.id || 'cat-self',
    stars: state.editingStars,
    targetDate: el.goalTargetDate.value || '',
    targetAge,
    achieved,
    achievedDate,
    memo: el.goalMemo.value.trim(),
    imageDataUrl: state.editingImageDataUrl,
    order: existing ? existing.order : state.goals.length,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  };

  await saveGoal(goal);
  if (existing) {
    const idx = state.goals.findIndex((g) => g.id === goal.id);
    if (idx >= 0) state.goals[idx] = goal;
    showToast('目標を更新しました');
  } else {
    state.goals.push(goal);
    showToast('目標を追加しました');
  }

  closeGoalModal();
  renderList();
}

async function handleDeleteGoal() {
  const id = el.goalId.value;
  if (!id) return;
  if (!confirm('この目標を削除しますか？')) return;
  await deleteGoal(id);
  state.goals = state.goals.filter((g) => g.id !== id);
  closeGoalModal();
  renderList();
  showToast('目標を削除しました');
}

// Sort Modal
function openSortModal() {
  el.sortOptions.querySelectorAll('.action-item').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.sort === state.settings.sortBy);
  });
  el.modalSort.classList.remove('hidden');
}

// Settings Modal
function renderCategoryManager() {
  el.categoryManagerList.innerHTML = state.categories
    .map(
      (c) => `
      <div class="cat-item">
        <span>${escapeHtml(c.name)}</span>
        <div class="cat-item-actions">
          <button type="button" class="mini-btn" data-rename-cat="${c.id}">名前変更</button>
          ${
            state.categories.length > 1
              ? `<button type="button" class="mini-btn danger" data-delete-cat="${c.id}">削除</button>`
              : ''
          }
        </div>
      </div>
    `
    )
    .join('');
}

function updatePasscodeSettingsUI() {
  const enabled = Boolean(state.settings.passcode);
  el.settingPasscodeToggle.checked = enabled;
  el.passcodeActions.classList.toggle('hidden', !enabled);
}

function openSettingsModal() {
  el.settingBirthYear.value = state.settings.birthYear || '';
  updatePasscodeSettingsUI();
  renderCategoryManager();
  el.modalSettings.classList.remove('hidden');
}

// 4-Digit Passcode Lock Logic
function renderLockDots(isError = false) {
  const dots = el.lockDots.querySelectorAll('.lock-dot');
  dots.forEach((dot, i) => {
    dot.classList.toggle('filled', i < lockState.input.length);
    dot.classList.toggle('error', isError);
  });
}

function updateLockPrompt() {
  el.lockError.innerHTML = '&nbsp;';
  const cancelable = lockState.mode !== 'unlock';
  el.btnLockCancel.classList.toggle('hidden', !cancelable);
  el.lockKeySpacer.classList.toggle('hidden', cancelable);

  if (lockState.mode === 'unlock') {
    el.lockMessage.textContent = 'パスコードを入力';
  } else if (lockState.mode === 'setup') {
    el.lockMessage.textContent =
      lockState.step === 0 ? '新しい4桁のパスコードを入力' : '確認のためもう一度入力';
  } else if (lockState.mode === 'change') {
    if (lockState.step === 0) el.lockMessage.textContent = '現在のパスコードを入力';
    else if (lockState.step === 1) el.lockMessage.textContent = '新しい4桁のパスコードを入力';
    else el.lockMessage.textContent = '確認のためもう一度入力';
  } else if (lockState.mode === 'disable') {
    el.lockMessage.textContent = 'ロック解除のためパスコードを入力';
  }
}

function openLockScreen(mode) {
  lockState.open = true;
  lockState.mode = mode;
  lockState.step = 0;
  lockState.input = '';
  lockState.firstPin = '';
  updateLockPrompt();
  renderLockDots(false);
  el.lockScreen.classList.remove('hidden');
}

function closeLockScreen() {
  lockState.open = false;
  lockState.input = '';
  lockState.firstPin = '';
  el.lockScreen.classList.add('hidden');
  updatePasscodeSettingsUI();
}

function triggerLockError(msg) {
  el.lockError.textContent = msg;
  renderLockDots(true);
  el.lockDots.classList.remove('shake');
  void el.lockDots.offsetWidth;
  el.lockDots.classList.add('shake');
  setTimeout(() => {
    lockState.input = '';
    renderLockDots(false);
  }, 380);
}

async function handleLockComplete(pin) {
  if (lockState.mode === 'unlock') {
    if (pin === state.settings.passcode) {
      closeLockScreen();
    } else {
      triggerLockError('パスコードが違います');
    }
    return;
  }

  if (lockState.mode === 'disable') {
    if (pin === state.settings.passcode) {
      state.settings.passcode = null;
      await saveSettings();
      closeLockScreen();
      showToast('パスコードロックを解除しました');
    } else {
      triggerLockError('パスコードが違います');
    }
    return;
  }

  if (lockState.mode === 'setup') {
    if (lockState.step === 0) {
      lockState.firstPin = pin;
      lockState.step = 1;
      lockState.input = '';
      updateLockPrompt();
      renderLockDots(false);
    } else if (pin === lockState.firstPin) {
      state.settings.passcode = pin;
      await saveSettings();
      closeLockScreen();
      showToast('4桁パスコードを設定しました');
    } else {
      lockState.step = 0;
      lockState.firstPin = '';
      updateLockPrompt();
      triggerLockError('一致しません。最初から入力してください');
    }
    return;
  }

  if (lockState.mode === 'change') {
    if (lockState.step === 0) {
      if (pin === state.settings.passcode) {
        lockState.step = 1;
        lockState.input = '';
        updateLockPrompt();
        renderLockDots(false);
      } else {
        triggerLockError('現在のパスコードが違います');
      }
    } else if (lockState.step === 1) {
      lockState.firstPin = pin;
      lockState.step = 2;
      lockState.input = '';
      updateLockPrompt();
      renderLockDots(false);
    } else if (pin === lockState.firstPin) {
      state.settings.passcode = pin;
      await saveSettings();
      closeLockScreen();
      showToast('パスコードを変更しました');
    } else {
      lockState.step = 1;
      lockState.firstPin = '';
      updateLockPrompt();
      triggerLockError('一致しません。新しいパスコードを再入力してください');
    }
  }
}

function handlePasscodeKey(key) {
  if (!lockState.open) return;
  if (key === 'back') {
    lockState.input = lockState.input.slice(0, -1);
    renderLockDots(false);
    return;
  }
  if (!/^\d$/.test(key) || lockState.input.length >= 4) return;
  lockState.input += key;
  renderLockDots(false);
  if (lockState.input.length === 4) {
    const completed = lockState.input;
    setTimeout(() => handleLockComplete(completed), 110);
  }
}

async function saveSettings() {
  await setMeta('settings', state.settings);
}

async function saveCategories() {
  await setMeta('categories', state.categories);
}

// Event Bindings
function bindEvents() {
  // Segmented tabs
  el.segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      el.segBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderList();
    });
  });

  // Top bar buttons
  el.btnAdd.addEventListener('click', () => openGoalModal(null));
  el.btnSort.addEventListener('click', openSortModal);
  el.btnSettings.addEventListener('click', openSettingsModal);
  el.btnArchive.addEventListener('click', () => {
    state.showArchive = !state.showArchive;
    renderList();
  });
  el.btnExitArchive.addEventListener('click', () => {
    state.showArchive = false;
    renderList();
  });

  // Delegated clicks inside goal list
  el.goalList.addEventListener('click', (e) => {
    // Thumbnail fullscreen preview
    const thumbWrap = e.target.closest('[data-thumb-id]');
    if (thumbWrap) {
      const id = thumbWrap.dataset.thumbId;
      const goal = state.goals.find((g) => g.id === id);
      if (goal && goal.imageDataUrl) {
        e.stopPropagation();
        el.lightboxImg.src = goal.imageDataUrl;
        el.lightboxCaption.textContent = goal.title;
        el.lightbox.classList.remove('hidden');
        return;
      }
    }

    // Open edit modal
    const row = e.target.closest('[data-id], [data-edit-id]');
    if (row) {
      const id = row.dataset.editId || row.dataset.id;
      openGoalModal(id);
    }
  });

  // Goal modal controls
  el.btnGoalCancel.addEventListener('click', closeGoalModal);
  el.btnGoalSave.addEventListener('click', handleSaveGoal);
  el.goalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSaveGoal();
  });
  el.btnGoalDelete.addEventListener('click', handleDeleteGoal);
  el.modalGoal.addEventListener('click', (e) => {
    if (e.target === el.modalGoal) closeGoalModal();
  });

  el.starPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.star-btn');
    if (btn) setPickerStars(Number(btn.dataset.star));
  });

  el.goalAchieved.addEventListener('change', () => {
    if (el.goalAchieved.checked && !el.goalAchievedDate.value) {
      el.goalAchievedDate.value = todayIso();
    } else if (!el.goalAchieved.checked) {
      el.goalAchievedDate.value = '';
    }
  });

  el.photoInput.addEventListener('click', () => {
    lockState.suppressAutoLock = true;
    setTimeout(() => { lockState.suppressAutoLock = false; }, 15000);
  });

  el.photoInput.addEventListener('change', async (e) => {
    lockState.suppressAutoLock = false;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 640, 0.82);
      updatePhotoPreviewUI(compressed);
    } catch (err) {
      showToast(err.message || '画像の読み込みに失敗しました');
    }
  });

  el.btnPhotoRemove.addEventListener('click', () => {
    updatePhotoPreviewUI(null);
    el.photoInput.value = '';
  });

  el.btnQuickCat.addEventListener('click', async () => {
    const name = prompt('新しいカテゴリ名を入力してください');
    if (!name || !name.trim()) return;
    const newCat = {
      id: `cat-${Date.now()}`,
      name: name.trim(),
      order: state.categories.length,
    };
    state.categories.push(newCat);
    await saveCategories();
    populateCategorySelect(newCat.id);
    showToast(`カテゴリ「${newCat.name}」を追加しました`);
  });

  el.btnQuickCatDelete.addEventListener('click', async () => {
    if (state.categories.length <= 1) {
      showToast('カテゴリは最低1つ必要です');
      return;
    }
    const catId = el.goalCategory.value;
    const cat = state.categories.find((c) => c.id === catId);
    if (!cat) return;
    if (!confirm(`カテゴリ「${cat.name}」を削除しますか？（このカテゴリの目標は先頭カテゴリに移動します）`)) return;
    state.categories = state.categories.filter((c) => c.id !== catId);
    const fallbackId = state.categories[0].id;
    for (const g of state.goals) {
      if (g.categoryId === catId) {
        g.categoryId = fallbackId;
        await saveGoal(g);
      }
    }
    await saveCategories();
    populateCategorySelect(fallbackId);
    renderList();
    showToast(`カテゴリ「${cat.name}」を削除しました`);
  });

  // Sort modal controls
  el.btnSortClose.addEventListener('click', () => el.modalSort.classList.add('hidden'));
  el.modalSort.addEventListener('click', (e) => {
    if (e.target === el.modalSort) el.modalSort.classList.add('hidden');
  });
  el.sortOptions.addEventListener('click', async (e) => {
    const item = e.target.closest('.action-item');
    if (!item) return;
    state.settings.sortBy = item.dataset.sort;
    await saveSettings();
    el.modalSort.classList.add('hidden');
    renderList();
  });

  // Settings modal controls
  el.btnSettingsClose.addEventListener('click', () => el.modalSettings.classList.add('hidden'));
  el.modalSettings.addEventListener('click', (e) => {
    if (e.target === el.modalSettings) el.modalSettings.classList.add('hidden');
  });

  el.settingBirthYear.addEventListener('change', async () => {
    const val = parseInt(el.settingBirthYear.value, 10);
    state.settings.birthYear = Number.isFinite(val) ? val : null;
    await saveSettings();
    if (state.activeTab === 'decade') renderList();
  });

  // Passcode Settings & Keypad Events
  el.settingPasscodeToggle.addEventListener('change', () => {
    if (el.settingPasscodeToggle.checked) {
      el.settingPasscodeToggle.checked = false;
      openLockScreen('setup');
    } else {
      el.settingPasscodeToggle.checked = true;
      openLockScreen('disable');
    }
  });

  el.btnChangePasscode.addEventListener('click', () => openLockScreen('change'));
  el.btnLockNow.addEventListener('click', () => {
    el.modalSettings.classList.add('hidden');
    openLockScreen('unlock');
  });

  el.btnLockCancel.addEventListener('click', closeLockScreen);
  el.lockKeypad.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-key]');
    if (btn) handlePasscodeKey(btn.dataset.key);
  });

  document.addEventListener('keydown', (e) => {
    if (!lockState.open) return;
    if (/^\d$/.test(e.key)) handlePasscodeKey(e.key);
    else if (e.key === 'Backspace') handlePasscodeKey('back');
    else if (e.key === 'Escape' && lockState.mode !== 'unlock') closeLockScreen();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      lockState.hiddenAt = Date.now();
    } else if (
      state.settings.passcode &&
      !lockState.open &&
      !lockState.suppressAutoLock &&
      lockState.hiddenAt &&
      Date.now() - lockState.hiddenAt > 60000
    ) {
      openLockScreen('unlock');
    }
  });

  el.btnAddCategory.addEventListener('click', async () => {
    const name = el.newCategoryName.value.trim();
    if (!name) return;
    state.categories.push({
      id: `cat-${Date.now()}`,
      name,
      order: state.categories.length,
    });
    el.newCategoryName.value = '';
    await saveCategories();
    renderCategoryManager();
    renderList();
    showToast(`カテゴリ「${name}」を追加しました`);
  });

  el.categoryManagerList.addEventListener('click', async (e) => {
    const renameBtn = e.target.closest('[data-rename-cat]');
    if (renameBtn) {
      const cat = state.categories.find((c) => c.id === renameBtn.dataset.renameCat);
      if (!cat) return;
      const next = prompt('カテゴリ名を変更', cat.name);
      if (!next || !next.trim()) return;
      cat.name = next.trim();
      await saveCategories();
      renderCategoryManager();
      renderList();
      return;
    }

    const delBtn = e.target.closest('[data-delete-cat]');
    if (delBtn) {
      const catId = delBtn.dataset.deleteCat;
      const cat = state.categories.find((c) => c.id === catId);
      if (!cat || state.categories.length <= 1) return;
      if (!confirm(`カテゴリ「${cat.name}」を削除しますか？（所属する目標は先頭カテゴリに移動します）`)) return;
      state.categories = state.categories.filter((c) => c.id !== catId);
      const fallbackId = state.categories[0].id;
      for (const g of state.goals) {
        if (g.categoryId === catId) {
          g.categoryId = fallbackId;
          await saveGoal(g);
        }
      }
      await saveCategories();
      renderCategoryManager();
      renderList();
      showToast('カテゴリを削除しました');
    }
  });

  // Export & Import JSON
  el.btnExportJson.addEventListener('click', async () => {
    const json = await exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goal-note-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('バックアップを書き出しました');
  });

  el.importJsonInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackup(text);
      const data = await initializeIfNeeded();
      state.goals = data.goals;
      state.categories = data.categories;
      state.settings = data.settings;
      renderCategoryManager();
      renderList();
      showToast('バックアップを読み込みました');
    } catch (err) {
      showToast(err.message || '読み込みに失敗しました');
    } finally {
      el.importJsonInput.value = '';
    }
  });

  // Lightbox
  el.btnLightboxClose.addEventListener('click', () => el.lightbox.classList.add('hidden'));
  el.lightbox.addEventListener('click', (e) => {
    if (e.target === el.lightbox) el.lightbox.classList.add('hidden');
  });
}

// Register Service Worker for offline PWA support
function registerSW() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function init() {
  const data = await initializeIfNeeded();
  state.goals = data.goals;
  state.categories = data.categories;
  state.settings = data.settings;
  bindEvents();
  renderList();
  if (state.settings.passcode) {
    openLockScreen('unlock');
  }
  registerSW();
}

init();
