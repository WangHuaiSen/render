'use strict';

const el = id => document.getElementById(id);
const image = key => 'images/' + key + '.jpg';
const icon = key => '<svg aria-hidden="true"><use href="#' + key + '"/></svg>';
const clock = s => [Math.floor(s / 60), Math.floor(s % 60)].map(n => String(n).padStart(2, '0')).join(':');
const library = new Map(films.map(([id,name,still,length,intro,cues,options]) =>
  [id,{id,name,still,length,intro,cues,...options}]));
for (const [s, sections] of Object.entries(series)) {
  for (const [, ids] of sections) {
    for (const key of ids) library.get(key).shelf ||= s;
  }
}

function tile([id, name, subject, cover, shelf], selected = false) {
  const count = shelf ? series[shelf].reduce((n, [, ids]) => n + ids.length, 0) : 0;
  const badge = count ? icon('listIcon') + count + ' 段' : clock(library.get(id).length);
  return `<a href="#film/${id}" data-watch class="tile"${selected ? ' aria-current="true"' : ''}>
    <span class="art"><img loading="lazy" src="${image(cover)}" alt="">
      <span class="play">${icon('play')}</span></span>
    <span class="byline"><strong>${name}</strong><small>${badge}</small></span>
    ${subject ? '<span class="subject">' + subject + '</span>' : ''}
  </a>`;
}
function renderHome() {
  if (el('catalog').childElementCount) return;
  el('catalog').innerHTML = groups.map(g => `<section class="shelf" id="${g.id}">
    <h2>${g.name}</h2><div class="grid count${g.items.length}">${g.items.map(i => g.id === 'training' ?
      '<div>' + tile(i) + '<a class="model" href="learn/training/#' + trainIds[i[0]] + '">训练过程与实测 →</a></div>' : tile(i)).join('')}</div>
  </section>`).join('');
}
function renderShelf(f) {
  const related = trainIds[f.id] && f.shelf !== 'training' ? [...series.training,...series[f.shelf]] : series[f.shelf];
  el('related').innerHTML = related.map(([name, ids]) => `<section class="shelf">
    <h2>${name}</h2><div class="grid count${ids.length}">` + ids.map(id => {
      const item = library.get(id);
      return tile([id, item.name, '', item.thumb || item.still], f.id === id);
    }).join('') + '</div></section>').join('');
}

const movie = el('movie');
let current, comparing = false, opened = false;
function unload() {
  movie.pause();
  if (movie.hasAttribute('src')) {
    movie.removeAttribute('src');
    movie.load();
  }
  movie.hidden = true;
  opened = false;
  el('problem').hidden = true;
}
function revealFrame() {
  const box = el('screen').getBoundingClientRect();
  const mast = el('mast').getBoundingClientRect();
  if (box.top < mast.bottom || box.bottom > window.innerHeight) {
    window.scrollBy(0, box.top - mast.bottom - 8);
  }
}
function playAt(seconds) {
  if (comparing) changeView(false);
  if (!movie.hasAttribute('src') || movie.error) movie.src = el('raw').href;
  el('start').hidden = true;
  el('problem').hidden = true;
  movie.hidden = false;
  opened = true;
  if (seconds !== undefined) movie.currentTime = seconds;
  revealFrame();
  movie.play().catch(error => {
    if (error.name === 'AbortError' || comparing || !current) return;
    if (movie.error) el('problem').hidden = false;
    else if (movie.paused) {
      opened = false;
      movie.hidden = true;
      el('start').hidden = false;
    }
  });
}
movie.addEventListener('error', () => {
  if (opened && movie.error && !comparing) el('problem').hidden = false;
});
function markTime() {
  if (!current) return;
  const t = movie.currentTime;
  const stops = current.cues;
  Array.from(el('cues').children).forEach((b, i) => {
    const active = opened && t >= stops[i][0] && (!stops[i+1] || t < stops[i+1][0]);
    if (active) b.setAttribute('aria-current', 'time');
    else b.removeAttribute('aria-current');
  });
}
movie.addEventListener('timeupdate', markTime);
el('start').onclick = () => playAt();
el('cues').onclick = event => {
  const target = event.target.closest('button');
  if (target) playAt(Number(target.dataset.at));
};

function figures(test) {
  return `<div class="metric"><h3>${test.label}</h3>
    <dl>` + test.cols.map((col,i) => `<div><dt>${col}</dt><dd>${test.values[i]}</dd>` +
      (test.row ? '<dd>' + test.row[i] + '</dd>' : '') + '</div>').join('') + '</dl>' +
      (test.note ? '<p class="result">' + test.note + '</p>' : '') + '</div>';
}
function renderNotes(f) {
  el('title').textContent = f.name;
  const training = trainIds[f.id];
  el('trainLink').hidden = !training;
  if (training) el('trainLink').href = 'learn/training/#' + training;
  const shorts = f.shelf === 'shorts';
  el('learnLink').textContent = shorts ? '按镜头读代码 →' : training ? '看渲染代码 →' : '看源码与讲解 →';
  el('learnLink').href = shorts ? 'learn/#clip/' + f.id : 'learn/1vscode-lite/实现精读.html#' + lessons[f.id];
  el('intro').textContent = f.intro;
  el('cues').innerHTML = f.cues.map(([t, name]) =>
    `<button data-at="${t}"><time>${clock(t)}</time><span>${name}</span>${icon('play')}</button>`
  ).join('');
  const test = timings[f.test || f.extra];
  el('measure').innerHTML = f.test ? figures(test) : '';
  el('more').open = false;
  el('more').hidden = !(test || f.method);
  el('moreTitle').textContent = f.extra ? '建树时间为什么缩短了 53.1%？' : test ? '实现与测试条件' : '实现方式';
  el('text').innerHTML = (f.extra ? figures(test) : '') + (test
    ? `<p>${test.method}</p>${test.caveat ? '<p>' + test.caveat + '</p>' : ''}<p class="setup">${test.setup}</p>`
    : f.method ? `<p>${f.method}</p>` : '');
  el('further').hidden = !f.related;
  if (f.related) {
    el('further').href = '#film/' + f.related[0];
    el('further').textContent = f.related[1] + ' →';
  }
}
function split() {
  const n = el('slider').value;
  el('ab').style.setProperty('--at', n + '%');
  el('slider').setAttribute('aria-valuetext', el('left').textContent + n + '%');
  el('left').hidden = n < 24;
  el('right').hidden = n > 76;
}
el('slider').oninput = split;
function showMode(compare) {
  const pair = pairs[current.pair];
  comparing = Boolean(compare && pair);
  if (comparing) {
    movie.pause();
    const [a,b,left,right,note] = pair;
    el('before').src = image(a);
    el('after').src = image(b);
    el('left').textContent = left;
    el('right').textContent = right;
    el('comparison').textContent = note;
    el('slider').value = 50;
    split();
  }
  el('modes').hidden = !pair;
  el('ab').hidden = el('comparison').hidden = !comparing;
  el('measure').hidden = comparing || !current.test;
  el('more').hidden = comparing || !(current.method || current.test || current.extra);
  el('intro').hidden = comparing;
  el('cues').hidden = comparing;
  el('start').hidden = comparing || opened;
  movie.hidden = comparing || !opened;
  el('problem').hidden = comparing || !movie.error;
  el('film').setAttribute('aria-pressed', String(!comparing));
  el('compare').setAttribute('aria-pressed', String(comparing));
  el('caption').textContent = comparing ? '左右拖动分界线' :
    clock(current.length) + '　' + (current.low ? '1920 × 1080' : '2560 × 1440');
}
function changeView(compare) {
  if (comparing === compare) return;
  history.replaceState(null,'','#film/' + current.id + (compare ? '/compare' : ''));
  showMode(compare);
  revealFrame();
}
el('film').onclick = () => changeView(false);
el('compare').onclick = () => changeView(true);

let copied;
function resetShare() {
  clearTimeout(copied);
  el('share').querySelector('span').textContent = '复制链接';
}
function navigate(autoplay = false) {
  const [route, project, clip, view] = location.hash.slice(1).split('/');
  const f = route === 'film' ? library.get(project + '/' + clip) : null;
  const changed = current !== f;
  resetShare();
  if (changed) unload();
  current = f;
  const group = f ? (trainIds[f.id] ? 'training' : ['shorts','studies'].includes(f.shelf) ? f.shelf : 'projects') : route;
  el('home').hidden = !!f;
  el('watch').hidden = !f;
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + group) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
  if (!f) {
    document.title = '渲染作品集';
    renderHome();
    if (groups.some(g => g.id === route)) el(route).scrollIntoView();
    else window.scrollTo(0,0);
    return;
  }
  document.title = f.name + ' · 渲染作品集';
  el('return').href = '#' + group;
  el('group').textContent = series[f.shelf][0][0];
  if (changed) {
    el('raw').href = 'videos/' + (f.file || clip) + '.mp4';
    el('time').textContent = clock(f.length);
    el('still').src = movie.poster = image(f.still);
    el('start').setAttribute('aria-label', '播放' + f.name);
    renderNotes(f);
    renderShelf(f);
  }
  showMode(view === 'compare');
  window.scrollTo(0,0);
  if (changed) el('title').focus({preventScroll:true});
  if (autoplay && !comparing) playAt(0);
}

// 浏览器前进和后退走原地址。站内点击在同一次手势内播放，手机端也不用再点一次封面。
document.addEventListener('click', event => {
  const a = event.target.closest('a[href^="#"]');
  if (!a || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  if (a.hash !== location.hash) history.pushState(null, '', a.hash);
  navigate(a.hasAttribute('data-watch'));
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('hashchange', () => navigate());
el('top').onclick = () => window.scrollTo(0,0);
el('share').onclick = async () => {
  const url = location.href;
  try {
    await navigator.clipboard.writeText(url);
    if (location.href !== url) return;
    resetShare();
    el('share').querySelector('span').textContent = '已复制';
    copied = setTimeout(resetShare, 1800);
  } catch {
    el('url').value = url;
    el('copyDialog').showModal();
    el('url').select();
  }
};
el('info').onclick = () => el('about').showModal();
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', event => {
  if (event.target !== d) return;
  const r = d.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) d.close();
}));
navigate();
