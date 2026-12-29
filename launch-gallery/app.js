'use strict';
const $ = id => document.getElementById(id);
const data = window.GALLERY_DATA;
let group = 'regular', category = 'all', visible = [], current = 0;
const dialog = $('viewer');
const controlsToggle = $('toggle-controls');
function setControlsVisible(visible) {
  dialog.classList.toggle('controls-hidden', !visible);
  controlsToggle.setAttribute('aria-expanded', String(visible));
  controlsToggle.setAttribute('aria-label', visible ? '隐藏预览控件' : '显示预览控件');
}
const standaloneMode = !!navigator.standalone || !!(window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
document.documentElement.classList.toggle('standalone-mode', standaloneMode);
function itemsForGroup() { return data.images.filter(item => item.group === group); }
function renderCategories() {
  const items = itemsForGroup();
  const names = [...new Set(items.map(item => item.category))];
  $('categories').replaceChildren();
  $('categories').dataset.series = group;
  for (const name of ['all', ...names]) {
    const button = document.createElement('button'); button.className = 'chip'; button.type = 'button';
    button.setAttribute('aria-pressed', String(category === name));
    button.append(document.createTextNode(name === 'all' ? '全部' : name));
    const count = document.createElement('small'); count.textContent = name === 'all' ? items.length : items.filter(i => i.category === name).length; button.append(count);
    button.addEventListener('click', () => { category = name; renderCategories(); renderGallery(); updateHash(); });
    $('categories').append(button);
  }
}
// Keep the same responsive sources, but avoid fetching distant rows on high-DPI screens.
function loadCardImage(img) {
  img.sizes = '(max-width: 760px) calc(45.5vw - 6px), (max-width: 1199px) 22vw, min(18vw, 270px)';
  img.srcset = img.dataset.sources;
  img.src = img.dataset.thumb;
}
const cardObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting || !target.isConnected) continue;
    cardObserver.unobserve(target);
    loadCardImage(target);
  }
}, {rootMargin: '100px 0px'}) : null;
function renderGallery() {
  cardObserver?.disconnect();
  renderConcept(group, category);
  visible = itemsForGroup().filter(item => category === 'all' || item.category === category);
  $('result-count').textContent = `${visible.length} 张`;
  $('empty').hidden = visible.length !== 0; $('gallery').replaceChildren();
  const seriesCounts = new Map();
  visible.forEach((item, index) => {
    const card = document.createElement('article'); card.className = 'card';
    const button = document.createElement('button'); button.className = 'image-button'; button.type = 'button'; button.setAttribute('aria-label', `预览 ${item.category} 第 ${index + 1} 张`);
    const img = document.createElement('img');
    img.alt = item.category; img.width = item.width; img.height = item.height;
    img.decoding = 'async';
    img.dataset.sources = `${item.thumbnail} 432w, ${item.preview} 1080w`;
    img.dataset.thumb = item.thumbnail;
    if (cardObserver) cardObserver.observe(img);
    else { img.loading = 'lazy'; loadCardImage(img); }
    button.append(img);
    button.addEventListener('click', () => { openImage(index); enterFullscreen(); });

    const number = (seriesCounts.get(item.category) || 0) + 1;
    seriesCounts.set(item.category, number);
    const caption = document.createElement('h3');
    caption.className = 'card-info';
    const serial = document.createElement('span');
    serial.textContent = String(number).padStart(2, '0');
    const label = document.createElement('span');
    label.textContent = item.category;
    caption.append(label, serial);
    caption.addEventListener('click', () => button.click());
    card.append(button, caption);
    $('gallery').append(card);
  });
}
function setGroup(next) {
  group = next; category = 'all';
  document.querySelectorAll('[data-group]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.group === group)));
  renderCategories(); renderGallery();
}
function updateHash(image) {
  const p = new URLSearchParams({group, category}); if (image) p.set('image', image.id);
  history.replaceState(null, '', '#' + p.toString());
}
function showImage() {
  const item = visible[current]; if (!item) return;
  $('full-image').style.backgroundImage = `url("${item.thumbnail}")`;
  $('full-image').src = item.preview; $('full-image').alt = item.category;
  $('viewer-category').textContent = item.group === 'regular' ? '常规版本' : '主题版本';
  $('viewer-title').textContent = item.category; $('position').textContent = `${current + 1} / ${visible.length}`;
  $('prev').disabled = current === 0; $('next').disabled = current === visible.length - 1;
  updateHash(item);
  const connection = navigator.connection;
  if (!connection || (!connection.saveData && !/2g/.test(connection.effectiveType || ''))) {
    const index = current + 1; if (visible[index]) { const img = new Image(); img.fetchPriority = 'low'; img.src = visible[index].preview; }
  }
}
function openImage(index) { current = index; showImage(); if (!dialog.open) { setControlsVisible(false); dialog.showModal(); } document.body.classList.add('viewing'); }
function navigate(delta) { const next = current + delta; if (next >= 0 && next < visible.length) { current = next; showImage(); } }
function closeImage() { dialog.close(); }
let usedNativeFullscreen = false;
async function enterFullscreen() {
  // Mobile browsers without Fullscreen API still use the edge-to-edge dialog.
  if (!dialog.requestFullscreen || document.fullscreenElement) return;
  try { await dialog.requestFullscreen({navigationUI:'hide'}); } catch (_) { /* Keep the full-viewport viewer. */ }
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement === dialog) usedNativeFullscreen = true;
  else if (usedNativeFullscreen) { usedNativeFullscreen = false; if (dialog.open) closeImage(); }
});
dialog.addEventListener('close', () => {
  document.body.classList.remove('viewing'); touchStart = null; updateHash();
  if (document.fullscreenElement === dialog && document.exitFullscreen) document.exitFullscreen().catch(() => {});
});
$('close').addEventListener('click', closeImage); $('prev').addEventListener('click', () => navigate(-1)); $('next').addEventListener('click', () => navigate(1));
document.addEventListener('keydown', e => { if (!dialog.open) return; if (e.key === 'ArrowLeft') navigate(-1); if (e.key === 'ArrowRight') navigate(1); });
let touchStart, lastGestureAt = 0;
$('stage').addEventListener('touchstart', e => { touchStart = e.touches.length === 1 ? {x:e.touches[0].clientX, y:e.touches[0].clientY} : null; }, {passive:true});
$('stage').addEventListener('touchmove', e => { if (e.touches.length > 1) touchStart = null; }, {passive:true});
$('stage').addEventListener('touchend', e => {
  if (!touchStart || !e.changedTouches.length) return;
  const dx = e.changedTouches[0].clientX - touchStart.x, dy = e.changedTouches[0].clientY - touchStart.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) { navigate(dx < 0 ? 1 : -1); lastGestureAt = Date.now(); }
  touchStart = null;
}, {passive:true});
$('stage').addEventListener('touchcancel', () => { touchStart = null; }, {passive:true});
dialog.addEventListener('click', e => {
  const onStage = controlsToggle.contains(e.target);
  if (!onStage && !e.target.closest('.viewer-bottom')) return;
  if (e.detail && Date.now() - lastGestureAt < 500) return;
  if (e.detail && (e.pointerType === 'mouse' || (!e.pointerType && matchMedia('(hover: hover) and (pointer: fine)').matches))) {
    // The image element fills the stage. Only the centered, contained artwork is interactive.
    const rect = controlsToggle.getBoundingClientRect();
    const {width, height} = visible[current];
    const scale = Math.min(rect.width / width, rect.height / height);
    const dx = Math.abs(e.clientX - rect.left - rect.width / 2);
    const dy = Math.abs(e.clientY - rect.top - rect.height / 2);
    if (dx > width * scale / 2 || dy > height * scale / 2) {
      closeImage();
      return;
    }
  }
  if (onStage) setControlsVisible(dialog.classList.contains('controls-hidden'));
});
document.querySelectorAll('[data-group]').forEach(b => { b.addEventListener('click', () => { setGroup(b.dataset.group); updateHash(); }); b.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const next = group === 'regular' ? 'theme' : 'regular'; setGroup(next); document.querySelector(`[data-group="${next}"]`).focus(); updateHash(); } }); });
function restoreHash() {
  const p = new URLSearchParams(location.hash.slice(1)); const requestedImage = data.images.find(i => i.id === p.get('image'));
  setGroup(requestedImage ? requestedImage.group : p.get('group') === 'theme' ? 'theme' : 'regular');
  const requestedCategory = p.get('category'); category = requestedCategory === 'all' || itemsForGroup().some(i => i.category === requestedCategory) ? requestedCategory : 'all';
  if (requestedImage && category !== 'all' && category !== requestedImage.category) category = requestedImage.category;
  renderCategories(); renderGallery(); const index = visible.findIndex(i => i.id === p.get('image')); if (index >= 0) openImage(index); else if (dialog.open) dialog.close();
}
function renderExhibition() {
  const stage = document.querySelector('.exhibition');
  const panels = [
    ['9008d9abfaac3573', 'orbit'],
    ['e01da777804660bc', 'island'],
    ['83d24db660dbce22', 'shadow'],
    ['3ec5312d5c11449f', 'violet'],
    ['e29303667c246057', 'lighthouse'],
    ['168e3bb65ea17f45', 'rose'],
    ['1966535534064d74', 'candy'],
    ['5eae717cbccfbb5d', 'featured'],
  ];
  for (const [id, name] of panels) {
    const work = data.images.find(item => item.id === id);
    if (!work) continue;
    const panel = document.createElement('div');
    panel.className = 'panel ' + name;
    panel.style.setProperty('--art', 'url("' + work.thumbnail + '")');
    stage.append(panel);
  }
}

if (data) {
  renderExhibition();
  $('regular-count').textContent = data.images.filter(i => i.group === 'regular').length; $('theme-count').textContent = data.images.filter(i => i.group === 'theme').length;
  restoreHash();
  window.addEventListener('hashchange', restoreHash);
} else { $('empty').hidden = false; $('empty').textContent = '图库数据未加载，请运行一键更新脚本。'; }
