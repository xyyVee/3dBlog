const $ = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('#tabs button')];
const skies = [...document.querySelectorAll('.sky button')];
const slots = {maine:'别墅 · 左侧',silver:'别墅 · 右侧',collie:'室外 · 草地'};
const actions = {idle:'休息',walk:'行走',run:'奔跑',react:'互动'};
const uploads = new Map();
let disk, draft, meta, active = 'maine', sky = 'day', previewId = 'current';
let busy = false, ready = false, noticeTimer, loadTimer;
const pet = () => draft.pets[active];
const isHidden = p => p.hidden || p.model === 'off';
const visible = () => !isHidden(pet());
function selected(path) {
  const [key,name] = path.split('/'), p = draft.pets[key];
  return p.model !== 'off' && (name === 'model.glb' ? p.model === 'glb' : p.sound === 'custom');
}
function needsReload(key) {
  const p = draft.pets[key], saved = disk.manifest.pets[key];
  return p.model !== saved.model || !!p.hidden !== !!saved.hidden ||
    (p.sound === 'custom') !== (saved.sound === 'custom') ||
    Object.keys(actions).some(role => p.clips?.[role] !== saved.clips?.[role]) ||
    [...uploads.keys()].some(path => path.startsWith(key+'/') && selected(path));
}
function changed(key) {
  const p = draft.pets[key], saved = disk.manifest.pets[key];
  return ['name','scale','yaw','sound','note'].some(field => p[field] !== saved[field]) || needsReload(key);
}
const dirty = () => !!draft && Object.keys(slots).some(changed);
const has = path => disk.files.includes(path) || uploads.has(path);

function message(text,error=false) {
  clearTimeout(noticeTimer);
  $('message').hidden = false;
  $('message').classList.toggle('error',error);
  $('message').querySelector('span').textContent = text;
  if (!error) noticeTimer = setTimeout(() => $('message').hidden = true, 4600);
}
$('message').querySelector('button').onclick = () => $('message').hidden = true;

function update() {
  const edited = dirty();
  $('save').disabled = busy || !edited;
  $('state').textContent = busy ? '处理中…' : edited ? '未保存的修改' : '仅本地预览';
  $('state').classList.toggle('dirty',edited);
  $('reset').disabled = busy || !changed(active);
  $('show').disabled = $('fields').disabled = busy;
  $('play').hidden = !visible() || !ready;
  $('play').disabled = busy;
  $('listen').disabled = !ready || pet().sound === 'none';
  for (const tab of tabs) {
    const key = tab.dataset.key;
    tab.disabled = busy;
    tab.setAttribute('aria-pressed',String(key === active));
    tab.classList.toggle('absent',!!isHidden(draft.pets[key]));
    tab.classList.toggle('edited',changed(key));
    tab.querySelector('span').textContent = draft.pets[key].name;
  }
}
function ranges() {
  for (const id of ['scale','yaw']) {
    const input = $(id);
    input.value = pet()[id];
    input.style.setProperty('--at',100*(input.value-input.min)/(input.max-input.min)+'%');
  }
  $('sizeVal').textContent = pet().scale.toFixed(2)+'×';
  $('yawVal').textContent = pet().yaw+'°';
}
function drawClips() {
  const host = $('clipOptions'), clips = meta.clips[active] ?? [];
  host.replaceChildren();
  $('clips').hidden = pet().model !== 'glb';
  $('whiteHint').hidden = pet().model !== 'glb' || meta.hasColor[active] !== false;
  if ($('clips').hidden) return;
  if (!clips.length) {
    const info = document.createElement('p');
    info.textContent = '文件没有内置动作，将使用轻微的整体互动。';
    host.append(info);
    return;
  }
  for (const [action,title] of Object.entries(actions)) {
    if (active !== 'collie' && ['walk','run'].includes(action)) continue;
    const label = document.createElement('label'), select = document.createElement('select');
    label.className = 'line';
    select.add(new Option('自动匹配',''));
    for (const clip of clips) select.add(new Option(clip,clip));
    select.value = pet().clips?.[action] ?? '';
    select.onchange = () => refresh(() => {
      if (select.value) (pet().clips ??= {})[action] = select.value;
      else if (pet().clips) delete pet().clips[action];
    });
    label.append(title,select);
    host.append(label);
  }
}
function draw() {
  const p = pet();
  $('slot').textContent = slots[active];
  $('location').textContent = active === 'collie' ? '室外草地' : '海边别墅';
  $('show').checked = $('hiddenHint').hidden = visible();
  $('fields').hidden = !visible();
  $('petName').value = p.name;
  $('model').value = p.model;
  $('sound').value = p.sound;
  $('audioPick').hidden = p.sound !== 'custom';
  $('noteLine').hidden = active !== 'silver' || !disk.hasRepository;
  $('note').checked = !!p.note;
  for (const [id,path,label] of [['modelPick','model.glb','替换模型'],['audioPick','sound.mp3','替换叫声']]) {
    const file = selected(active+'/'+path) && uploads.get(active+'/'+path);
    $(id).querySelector('span').textContent = file?.name || label;
    $(id).title = file?.name || '点击选择或拖入文件';
  }
  drawClips();
  ranges();
  update();
}
function send(type,values={}) {
  if (ready) $('scene').contentWindow.postMessage({type,key:active,...values},location.origin);
}
function adjust() {
  send('pet-adjust',pet());
  update();
}
function openScene() {
  ready = false;
  $('loading').hidden = false;
  clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    $('loading').hidden = true;
    message('场景加载时间较长，请检查 WebGL 或点击还原视角重试。',true);
  },30000);
  const route = active === 'collie' ? '?view=collie&' : 'villa?';
  $('scene').src = '/preview/'+previewId+'/'+route+'sky='+sky;
  update();
}
window.addEventListener('message',e => {
  if (e.origin !== location.origin || e.source !== $('scene').contentWindow || !draft) return;
  if (e.data?.type === 'pet-ready') {
    clearTimeout(loadTimer);
    $('loading').hidden = true;
    ready = true;
    send('pet-sky',{sky});
    for (const [key,p] of Object.entries(draft.pets)) send('pet-adjust',{key,...p});
    update();
  } else if (e.data?.type === 'pet-failed' && draft.pets[e.data.key]) {
    message(draft.pets[e.data.key].name+'模型加载失败，暂时显示轻量模型。',true);
  }
});

async function request(action,body) {
  const response = await fetch('/api/'+action,body ? {method:'POST',body} : {});
  const data = await response.json();
  if (!response.ok) throw Error(data.error || '无法连接本地工坊。');
  return data;
}
async function refresh(change,save=false) {
  if (busy) return;
  const before = structuredClone(draft), files = new Map(uploads);
  busy = true;
  $('message').hidden = true;
  try {
    change();
    update();
    const form = new FormData();
    form.set('version',disk.version);
    form.set('manifest',JSON.stringify(draft));
    for (const [path,file] of uploads) {
      if (selected(path)) form.set(path,file);
    }
    meta = await request(save ? 'save' : 'preview',form);
    draft = structuredClone(meta.manifest);
    previewId = meta.id;
    if (save) {
      disk = meta;
      uploads.clear();
      message('已保存到本地。重新构建博客后，刷新博客预览即可查看。');
    } else openScene();
  } catch (error) {
    draft = before;
    uploads.clear();
    for (const [path,file] of files) uploads.set(path,file);
    message(error.message,true);
  } finally {
    busy = false;
    draw();
  }
}

function chooseModel(model) {
  if (active === 'silver' && model !== pet().model) pet().note = model === 'original' && disk.manifest.pets.silver.note;
  if (model !== pet().model) delete pet().clips;
  pet().model = model;
}
for (const tab of tabs) tab.onclick = () => {
  const next = tab.dataset.key;
  if (next === active) return;
  const switchScene = [next,active].includes('collie');
  active = next;
  $('clips').open = false;
  draw();
  if (switchScene) openScene();
};
$('show').onchange = () => refresh(() => {
  const p = pet();
  if (visible()) p.hidden = true;
  else {
    delete p.hidden;
    if (p.model === 'off') {
      p.model = disk.allowOriginal ? 'original' : 'simple';
      if (p.sound === 'custom' && !has(active+'/sound.mp3')) p.sound = 'none';
    }
  }
});
$('petName').oninput = e => {
  const name = e.target.value.trim();
  if (!name || /[<>|\p{Cc}\p{Zl}\p{Zp}]/u.test(name)) return;
  pet().name = name;
  adjust();
};
$('petName').onblur = () => {
  if ($('petName').value.trim() !== pet().name) message('请填写有效的单行名字，已恢复上一个名字。',true);
  $('petName').value = pet().name;
};
for (const id of ['scale','yaw']) $(id).oninput = () => {
  pet()[id] = $(id).valueAsNumber;
  ranges();
  adjust();
};
$('note').onchange = () => { pet().note = $('note').checked; adjust() };
$('model').onchange = e => {
  const model = e.target.value;
  if (model === 'glb' && !has(active+'/model.glb')) {
    e.target.value = pet().model;
    $('modelFile').click();
  } else refresh(() => chooseModel(model));
};
$('sound').onchange = e => {
  const sound = e.target.value;
  if (sound === 'custom' && !has(active+'/sound.mp3')) {
    e.target.value = pet().sound;
    $('audioFile').click();
  } else if ([sound,pet().sound].includes('custom')) refresh(() => pet().sound = sound);
  else { pet().sound = sound; adjust() }
};
for (const [type,path] of [['model','model.glb'],['audio','sound.mp3']]) {
  const button = $(type+'Pick'), input = $(type+'File');
  function upload(file) {
    if (!file || busy || !visible()) return;
    if (!file.name.toLowerCase().endsWith(path.slice(-4))) return message('请选择 '+path.slice(-4)+' 文件。',true);
    refresh(() => {
      uploads.set(active+'/'+path,file);
      if (type === 'model') {
        chooseModel('glb');
        delete pet().clips;
      } else pet().sound = 'custom';
    });
  }
  button.onclick = () => input.click();
  input.onchange = () => { upload(input.files[0]); input.value = '' };
  button.ondragover = e => { e.preventDefault(); button.classList.add('over') };
  button.ondragleave = () => button.classList.remove('over');
  button.ondrop = e => { e.preventDefault(); button.classList.remove('over'); upload(e.dataTransfer.files[0]) };
}
$('reset').onclick = () => {
  const reset = () => {
    draft.pets[active] = structuredClone(disk.manifest.pets[active]);
    uploads.delete(active+'/model.glb');
    uploads.delete(active+'/sound.mp3');
  };
  if (needsReload(active)) return refresh(reset);
  reset();
  draw();
  send('pet-adjust',pet());
};
$('save').onclick = () => refresh(() => {},true);
$('play').onclick = () => send('pet-play');
$('listen').onclick = () => send('pet-sound');
$('recenter').onclick = () => { if (draft) openScene() };
for (const button of skies) button.onclick = () => {
  sky = button.dataset.sky;
  for (const item of skies) item.setAttribute('aria-pressed',String(item === button));
  send('pet-sky',{sky});
};
$('widen').onclick = () => {
  const wide = document.body.classList.toggle('wide');
  $('widen').setAttribute('aria-pressed',String(wide));
  $('widen').title = wide ? '退出放大' : '放大预览';
  $('widen').setAttribute('aria-label',$('widen').title);
  document.querySelector('aside').inert = !draft || wide;
  document.querySelector('header').inert = wide;
};
window.addEventListener('keydown',e => {
  if (e.key === 'Escape' && document.body.classList.contains('wide')) $('widen').click();
});
window.addEventListener('beforeunload',e => {
  if (dirty()) { e.preventDefault(); e.returnValue = true }
});
document.querySelector('aside').inert = true;
$('play').hidden = true;
try {
  meta = disk = await request('pets');
  draft = structuredClone(disk.manifest);
  document.querySelector('.brand span').textContent = disk.siteName;
  if (!disk.allowOriginal) $('model').querySelector('[value="original"]').remove();
  document.querySelector('aside').inert = false;
  draw();
  openScene();
} catch (error) {
  $('loading').hidden = true;
  message(error.message,true);
}
