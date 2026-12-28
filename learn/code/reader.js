'use strict';
const byId = id => document.getElementById(id);
const source = byId('source'), picker = byId('filePicker'), lineInput = byId('number');
let active = '', rows = [], selected;
function link(url, label, current = false) {
  const a = document.createElement('a');
  a.href = url;
  a.textContent = label;
  if (current) a.setAttribute('aria-current', 'page');
  return a;
}
const token = /"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|\/\/.*|\/\*.*?\*\/|#.*|\b(?:auto|bool|break|case|catch|class|const|continue|def|else|elif|enum|except|False|false|float[234]?|for|from|function|if|import|in|include|int[234]?|let|new|None|null|of|or|out|return|static|struct|throw|True|true|try|uint[234]?|uniform|using|var|vec[234]|void|while|with|yield)\b|\b[A-Za-z_]\w*(?=\()|\b\d+(?:\.\d*)?(?:[eE][+-]?\d+)?f?\b/g;
function highlight(text) {
  const code = document.createElement('code');
  let start = 0;
  for (const match of text.matchAll(token)) {
    const i = match.index, word = match[0], span = document.createElement('span');
    code.append(text.slice(start, i));
    start = i + word.length;
    span.className = /^['"]/.test(word) ? 's' : /^(#|\/)/.test(word) ? 'c' :
      /^\d/.test(word) ? 'n' : text[start] === '(' ? 'f' : 'k';
    span.textContent = word;
    code.append(span);
  }
  code.append(text.slice(start));
  return code;
}
function readFile(id, group, name, file) {
  active = '#' + id + '/' + name;
  document.title = name + ' · ' + group.name + ' · 项目源码';
  byId('fileName').textContent = name;
  byId('note').textContent = file.note;
  byId('movie').href = '../../#film/' + group.movie;
  const training = byId('training');
  training.hidden = !['ao','motion','denoise'].includes(id);
  training.href = '../training/#' + id;
  const projects = Object.entries(library).map(([key,g]) =>
    link('#' + key + '/' + g.default, g.name, key === id));
  byId('projects').replaceChildren(...projects);
  const names = Object.keys(group.files);
  picker.replaceChildren();
  const files = names.map(key => {
    const label = group.files[key].action, url = '#' + id + '/' + key;
    const item = link(url, label, key === name);
    const path = document.createElement('span');
    path.textContent = key;
    item.append(path);
    picker.add(new Option(label + ' · ' + key, url, false, key === name));
    return item;
  });
  byId('files').replaceChildren(...files);
  const index = names.indexOf(name);
  for (const [element,offset] of [['prev',-1],['next',1]]) {
    const button = byId(element), key = names[index + offset];
    button.hidden = !key;
    if (!key) continue;
    const label = group.files[key].action;
    button.href = '#' + id + '/' + key;
    button.textContent = offset < 0 ? '← ' + label : label + ' →';
  }
  const marks = file.marks.map(([n,label]) => {
    const item = link(active + '/' + n, label);
    item.title = '第 ' + n + ' 行';
    return item;
  });
  byId('marks').replaceChildren(...marks);
  const lines = file.code.split('\n');
  if (!lines.at(-1)) lines.pop();
  rows = lines.map((text,i) => {
    const row = document.createElement('div');
    row.className = 'row';
    const number = link(active + '/' + (i+1), i+1);
    number.setAttribute('aria-label', '第 ' + (i+1) + ' 行');
    row.append(number, highlight(text));
    return row;
  });
  source.replaceChildren(...rows);
  byId('length').textContent = '/ ' + rows.length;
  lineInput.max = rows.length;
  window.scrollTo(0,0);
}
function go() {
  let [id, name, line] = location.hash.slice(1).split('/');
  if (!Object.hasOwn(library, id)) id = 'ao';
  const group = library[id];
  if (!Object.hasOwn(group.files, name)) name = group.default;
  if (active !== '#' + id + '/' + name) readFile(id, group, name, group.files[name]);
  const n = Math.min(rows.length,Math.max(1,parseInt(line,10) || 1));
  selected?.classList.remove('selected');
  selected = rows[n-1];
  selected.classList.add('selected');
  lineInput.value = n;
  for (const a of byId('marks').children) {
    if (a.hash === active + '/' + n) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  source.scrollLeft = 0;
  source.scrollTop = selected.offsetTop - rows[0].offsetTop - source.clientHeight * .25;
}
byId('jump').addEventListener('submit', event => {
  event.preventDefault();
  const url = active + '/' + Number(lineInput.value);
  if (url === location.hash) go();
  else location.hash = url;
});
byId('wrap').addEventListener('change', event => {
  source.classList.toggle('wrap', event.target.checked);
  go();
});
picker.addEventListener('change', () => {location.hash = picker.value;});
document.addEventListener('click',event => {
  const a = event.target.closest('a');
  if (a && a.hash === location.hash && a.pathname === location.pathname) go();
});
window.addEventListener('hashchange', go);
go();
