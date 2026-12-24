'use strict';
const $ = id => document.getElementById(id);
const data = window.GALLERY_DATA;
let group = 'regular', category = 'all', query = '', visible = [], current = 0, toastTimer;
const dialog = $('viewer');
let imageFit = 'contain';
function applyImageFit() {
  dialog.classList.toggle('fit-cover', imageFit === 'cover');
  $('fit-mode').textContent = imageFit === 'cover' ? '完整显示' : '铺满屏幕';
  $('fit-mode').setAttribute('aria-label', imageFit === 'cover' ? '切换为完整显示，不裁切' : '切换为铺满屏幕，可能裁切边缘');
  $('fit-mode').title = imageFit === 'cover' ? '当前铺满屏幕，可能裁切边缘；点击查看完整图片' : '当前完整显示；点击铺满屏幕';
}
applyImageFit();
$('fit-mode').addEventListener('click', () => {
  imageFit = imageFit === 'cover' ? 'contain' : 'cover'; applyImageFit();
  try { localStorage.setItem('gallery-image-fit', imageFit); } catch (_) {}
});
$('install').addEventListener('click', () => $('install-help').showModal());
$('install-close').addEventListener('click', () => $('install-help').close());
const standaloneMode = !!navigator.standalone || !!(window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
document.documentElement.classList.toggle('standalone-mode', standaloneMode);
if (standaloneMode) $('install').hidden = true;
function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 2600); }
function itemsForGroup() { return data.images.filter(item => item.group === group); }
function renderCategories() {
  const items = itemsForGroup();
  const names = [...new Set(items.map(item => item.category))];
  $('categories').replaceChildren();
  for (const name of ['all', ...names]) {
    const button = document.createElement('button'); button.className = 'chip'; button.type = 'button';
    button.setAttribute('aria-pressed', String(category === name));
    button.append(document.createTextNode(name === 'all' ? '全部' : name));
    const count = document.createElement('small'); count.textContent = name === 'all' ? items.length : items.filter(i => i.category === name).length; button.append(count);
    button.addEventListener('click', () => { category = name; renderCategories(); renderGallery(); updateHash(); });
    $('categories').append(button);
  }
}
function renderGallery() {
  visible = itemsForGroup().filter(item => (category === 'all' || item.category === category) && (item.name + ' ' + item.category).toLowerCase().includes(query.toLowerCase()));
  $('section-title').textContent = category === 'all' ? (group === 'regular' ? '常规版本' : '所有主题') : category;
  $('result-count').textContent = `${visible.length} 张`;
  $('empty').hidden = visible.length !== 0; $('gallery').replaceChildren();
  visible.forEach((item, index) => {
    const card = document.createElement('article'); card.className = 'card';
    const button = document.createElement('button'); button.className = 'image-button'; button.type = 'button'; button.setAttribute('aria-label', `预览 ${item.category} 第 ${index + 1} 张`);
    const img = document.createElement('img'); img.src = item.thumbnail; img.alt = item.category; img.width = item.width; img.height = item.height; img.loading = index < 2 ? 'eager' : 'lazy'; img.decoding = 'async'; if(index < 2) img.fetchPriority = 'high';
    const indicator = document.createElement('span'); indicator.className = 'open-indicator'; indicator.textContent = '↗'; indicator.setAttribute('aria-hidden', 'true'); button.append(img, indicator);
    button.addEventListener('click', () => { openImage(index); enterFullscreen(); });
    const info = document.createElement('div'); info.className = 'card-info'; const title = document.createElement('h3'); title.textContent = item.category; info.append(title); card.append(button, info); $('gallery').append(card);
  });
}
function setGroup(next) {
  group = next; category = 'all';
  document.querySelectorAll('[data-group]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.group === group)));
  renderCategories(); renderGallery();
}
function updateHash(image) {
  const p = new URLSearchParams({group, category}); if (query) p.set('q', query); if (image) p.set('image', image.id);
  history.replaceState(null, '', '#' + p.toString());
}
function showImage() {
  const item = visible[current]; if (!item) return;
  $('full-image').style.backgroundImage = `url("${item.thumbnail}")`;
  $('full-image').src = item.preview; $('full-image').alt = item.category;
  $('viewer-category').textContent = item.group === 'regular' ? '常规版本' : '主题版本';
  $('viewer-title').textContent = item.category; $('position').textContent = `${current + 1} / ${visible.length}`;
  $('download').href = item.original; $('download').download = item.filename;
  $('prev').disabled = current === 0; $('next').disabled = current === visible.length - 1;
  updateHash(item);
  const connection = navigator.connection;
  if (!connection || (!connection.saveData && !/2g/.test(connection.effectiveType || ''))) {
    const index = current + 1; if (visible[index]) { const img = new Image(); img.fetchPriority = 'low'; img.src = visible[index].preview; }
  }
}
function openImage(index) { current = index; showImage(); if (!dialog.open) { dialog.classList.add('controls-hidden'); dialog.showModal(); } document.body.classList.add('viewing'); }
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
$('stage').addEventListener('click', e => {
  if (Date.now() - lastGestureAt < 500) return;
  if (e.target === $('full-image') || e.target === $('stage')) dialog.classList.toggle('controls-hidden');
});
async function share(withImage) {
  if (location.protocol === 'file:') { toast('上线后即可分享网址，详见使用说明'); return; }
  const url = new URL(location.href); if (!withImage) url.hash = new URLSearchParams({group, category, ...(query ? {q:query} : {})}).toString();
  const title = withImage ? visible[current].category + ' · 启动图' : '启动图 · 设计图库';
  try { if (navigator.share) { await navigator.share({title, url:url.href}); } else if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(url.href); toast('链接已复制，可发送给朋友'); } else { window.prompt('复制这个链接分享', url.href); } } catch (e) { if (e.name !== 'AbortError') toast('分享未完成，可复制浏览器地址分享'); }
}
$('share').addEventListener('click', () => share(false)); $('share-image').addEventListener('click', () => share(true));
document.querySelectorAll('[data-group]').forEach(b => { b.addEventListener('click', () => { setGroup(b.dataset.group); updateHash(); }); b.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const next = group === 'regular' ? 'theme' : 'regular'; setGroup(next); document.querySelector(`[data-group="${next}"]`).focus(); updateHash(); } }); });
$('search').addEventListener('input', e => { query = e.target.value.trim(); renderGallery(); updateHash(); });
function restoreHash() {
  const p = new URLSearchParams(location.hash.slice(1)); const requestedImage = data.images.find(i => i.id === p.get('image'));
  query = p.get('q') || ''; $('search').value = query;
  setGroup(requestedImage ? requestedImage.group : p.get('group') === 'theme' ? 'theme' : 'regular');
  const requestedCategory = p.get('category'); category = requestedCategory === 'all' || itemsForGroup().some(i => i.category === requestedCategory) ? requestedCategory : 'all';
  if (requestedImage && category !== 'all' && category !== requestedImage.category) category = requestedImage.category;
  if (requestedImage && !(requestedImage.name + ' ' + requestedImage.category).toLowerCase().includes(query.toLowerCase())) { query = ''; $('search').value = ''; }
  renderCategories(); renderGallery(); const index = visible.findIndex(i => i.id === p.get('image')); if (index >= 0) openImage(index); else if (dialog.open) dialog.close();
}
if (data) {
  $('regular-count').textContent = data.images.filter(i => i.group === 'regular').length; $('theme-count').textContent = data.images.filter(i => i.group === 'theme').length;
  $('updated').textContent = `更新于 ${data.updated}`; restoreHash(); window.addEventListener('hashchange', restoreHash);
} else { $('empty').hidden = false; $('empty').textContent = '图库数据未加载，请运行一键更新脚本。'; }
