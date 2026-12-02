/* ============================================================
   WorkBuddy 学习指南 · 交互逻辑
   ============================================================ */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 状态 ---------- */
const STORE_KEY = 'wb-guide-progress-v1';
const THEME_KEY = 'wb-guide-theme';
let progress = loadProgress();

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const p = raw ? JSON.parse(raw) : {};
    return { done: Array.isArray(p.done) ? p.done : [], checks: p.checks || {}, quiz: p.quiz || {} };
  } catch (e) { return { done: [], checks: {}, quiz: {} }; }
}
function saveProgress() { try { localStorage.setItem(STORE_KEY, JSON.stringify(progress)); } catch (e) {} }

/* ---------- 主题 ---------- */
(function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
})();

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

/* ---------- 复制 ---------- */
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    }
    toast('✓ 已复制到剪贴板');
  } catch (e) { toast('复制失败，请手动选择'); }
}

/* ---------- 章节导航侧栏 ---------- */
function renderNav() {
  const groups = [
    { name: '机制 · 打基础', levels: ['机制'] },
    { name: '方法 · 提质量', levels: ['方法'] },
    { name: '实战 · 上手做', levels: ['实战'] },
    { name: '进阶 · 规模化', levels: ['进阶'] }
  ];
  let html = '';
  groups.forEach(g => {
    const chs = CHAPTERS.filter(c => g.levels.includes(c.level));
    html += `<div class="nav-group-title">${g.name}</div>`;
    chs.forEach(c => {
      const done = progress.done.includes(c.id);
      html += `<div class="chapter-link" data-ch="${c.id}">
        <span class="chapter-num">${c.num}</span>
        <span class="chapter-label" title="${esc(c.title)}">${esc(c.title)}</span>
        <span class="chapter-check ${done ? 'checked' : ''}" data-check="${c.id}" title="标记完成">${done ? '✓' : ''}</span>
      </div>`;
    });
  });
  $('#chapterNav').innerHTML = html;

  $$('.chapter-link').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('.chapter-check')) return;
      location.hash = '#/learn/' + el.dataset.ch;
      closeSidebar();
    });
  });
  $$('.chapter-check').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      toggleDone(+el.dataset.check);
    });
  });
  updateProgress();
}

function updateProgress() {
  const n = progress.done.length;
  $('#progressText').textContent = `${n} / ${CHAPTERS.length}`;
  $('#progressBar').style.width = (n / CHAPTERS.length * 100) + '%';
}

function toggleDone(id) {
  const i = progress.done.indexOf(id);
  if (i >= 0) progress.done.splice(i, 1);
  else { progress.done.push(id); toast('✓ 章节已标记完成'); }
  saveProgress();
  updateProgress();
  const cb = $(`.chapter-check[data-check="${id}"]`);
  if (cb) {
    const done = progress.done.includes(id);
    cb.classList.toggle('checked', done);
    cb.textContent = done ? '✓' : '';
  }
  const link = $(`.chapter-link[data-ch="${id}"]`);
  if (link) link.classList.toggle('done', progress.done.includes(id));
  refreshCurrentView();
}

/* ---------- 内容区块渲染 ---------- */
function renderPromptBlock(p) {
  return `<div class="prompt-box">
    <div class="pb-head">
      <div class="pb-title"><span class="dot"></span>${esc(p.title || '提示词')}</div>
      <button class="copy-btn" data-copy="${encodeURIComponent(p.code)}">复制</button>
    </div>
    <pre>${esc(p.code)}</pre>
  </div>`;
}
function renderSection(s) {
  switch (s.type) {
    case 'h3': return `<h3 id="${esc(s.text).replace(/\s/g, '-')}">${esc(s.text)}</h3>`;
    case 'p': return `<div class="sect"><p>${esc(s.text)}</p></div>`;
    case 'quote': return `<blockquote>${esc(s.text)}</blockquote>`;
    case 'list': return `<div class="sect"><ul>${s.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`;
    case 'tip': {
      const icon = { info: '💡', warn: '⚠️', success: '✅' }[s.variant] || '💡';
      return `<div class="tip ${s.variant || 'info'}"><span class="ti">${icon}</span><span>${esc(s.text)}</span></div>`;
    }
    case 'prompt': return renderPromptBlock(s);
    case 'table': return `<div class="tbl-wrap"><table>
      <thead><tr>${s.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${s.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
    default: return '';
  }
}

/* ---------- 视图：首页 ---------- */
function viewHome() {
  const doneN = progress.done.length;
  return `
  <section class="hero">
    <div class="section-eyebrow">Tencent Research × WorkBuddy · 学习整理版</div>
    <h1>从「会聊天」<br>到<span class="grad">「会干活」</span></h1>
    <p class="hero-sub">一份可交互的 WorkBuddy 实战手册。不止告诉你按钮在哪，更讲清它凭什么动你的文件、做错了怎么发现、什么时候不该信它。</p>
    <div class="hero-meta">
      <span class="badge blue">✦ ${META.version}</span>
      <span class="badge">${META.totalChapters} 章完整体系</span>
      <span class="badge green">已学 ${doneN} 章</span>
    </div>
    <div class="hero-actions">
      <a class="btn btn-primary" href="#/learn/1" data-link>开始学习 →</a>
      <button class="btn btn-ghost" id="homeRandom">🎲 随机看一章</button>
      <a class="btn btn-ghost" href="${META.sourceUrl}" target="_blank" rel="noopener">阅读原文 ↗</a>
    </div>
    <div class="hero-stats">
      <div><div class="stat-num">15</div><div class="stat-label">章节 · 全覆盖</div></div>
      <div><div class="stat-num">18</div><div class="stat-label">可复制提示词</div></div>
      <div><div class="stat-num">24</div><div class="stat-label">名词速查</div></div>
      <div><div class="stat-num">8</div><div class="stat-label">随堂测验</div></div>
    </div>
  </section>

  <section class="home-section">
    <h2>全书的两个判断</h2>
    <p class="sec-desc">如果只记住两件事，记这两件。</p>
    <div class="judge-grid">
      ${CONCLUSION.points.map(p => `<div class="judge-card"><span class="jn">${p.n}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div>`).join('')}
    </div>
  </section>

  <section class="home-section">
    <h2>选择你的学习路径</h2>
    <p class="sec-desc">按角色和目标挑一条，按顺序走完即可。</p>
    <div class="path-grid">
      ${PATHS.map(p => `<div class="path-card" data-path="${p.id}">
        <div class="path-icon">${p.icon}</div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.desc)}</p>
        <div class="path-foot"><span>${p.chapters.length} 章 · ${esc(p.tag)}</span><b>查看路径 →</b></div>
      </div>`).join('')}
    </div>
  </section>

  <section class="home-section">
    <h2>全部章节</h2>
    <p class="sec-desc">点击卡片进入，章节右上角可标记完成。</p>
    <div class="chapter-grid">
      ${CHAPTERS.map(c => `<div class="chapter-card" data-ch="${c.id}">
        <div class="cc-icon">${c.icon}</div>
        <div class="cc-body">
          <div class="cc-top"><span class="cc-num">第${c.num}章</span><span class="badge">${c.level}</span></div>
          <h4>${esc(c.title)}</h4>
          <div class="cc-idea">${esc(c.keyIdea)}</div>
        </div>
        <div class="cc-done">${progress.done.includes(c.id) ? '✅' : ''}</div>
      </div>`).join('')}
    </div>
  </section>`;
}

/* ---------- 视图：章节 ---------- */
function viewLearn(id) {
  const c = CHAPTERS.find(x => x.id === id);
  if (!c) return notFound();
  const idx = CHAPTERS.indexOf(c);
  const prev = CHAPTERS[idx - 1], next = CHAPTERS[idx + 1];
  const ck = progress.checks[c.id] || [];
  const done = progress.done.includes(c.id);
  return `<article class="article">
    <div class="crumb"><a href="#/" data-link>首页</a> / 第${c.num}章 / ${esc(c.level)}篇</div>
    <div class="article-head">
      <h1>${c.icon} ${esc(c.title)}</h1>
      <div class="article-tags">
        <span class="badge blue">第 ${c.id} / ${CHAPTERS.length} 章</span>
        <span class="badge">${esc(c.level)}篇</span>
        <span class="badge">约 ${c.readTime} 分钟</span>
      </div>
    </div>
    <div class="keynote"><span class="kn-label">本章一句话</span>${esc(c.keyIdea)}</div>
    ${c.sections.map(renderSection).join('')}
    ${c.checklist ? `<div class="checklist"><h3>✅ 本章行动清单</h3>
      ${c.checklist.map((t, i) => `<label class="check-item ${ck.includes(i) ? 'done' : ''}" data-ci="${i}">
        <span class="check-box">${ck.includes(i) ? '✓' : ''}</span><span>${esc(t)}</span></label>`).join('')}
    </div>` : ''}
    <button class="mark-done ${done ? 'done' : ''}" id="markDone">${done ? '✓ 已完成本章 · 点击取消' : '○ 标记本章为已完成'}</button>
    <nav class="article-nav">
      ${prev ? `<a href="#/learn/${prev.id}" data-link><span class="an-label">← 上一章</span><span class="an-title">${esc(prev.title)}</span></a>` : '<div></div>'}
      ${next ? `<a class="next" href="#/learn/${next.id}" data-link><span class="an-label">下一章 →</span><span class="an-title">${esc(next.title)}</span></a>` : '<div></div>'}
    </nav>
  </article>`;
}

/* ---------- 视图：提示词库 ---------- */
let promptFilter = '全部';
function viewPrompts() {
  const cats = ['全部', ...new Set(PROMPTS.map(p => p.cat))];
  const list = promptFilter === '全部' ? PROMPTS : PROMPTS.filter(p => p.cat === promptFilter);
  return `<div class="tool-page">
    <div class="tool-head"><h1>📋 提示词模板库</h1><p>精选原文中的可复用指令，点「复制」直接粘贴到 WorkBuddy 输入框。点击来源可回到对应章节。</p></div>
    <div class="filter-row">${cats.map(c => `<button class="chip ${c === promptFilter ? 'active' : ''}" data-pf="${c}">${c}</button>`).join('')}</div>
    <div class="prompt-list">
      ${list.map(p => `<div class="pcard">
        <div class="pcard-head"><h3>${esc(p.title)}</h3><span class="badge blue">${esc(p.cat)}</span></div>
        <p>${esc(p.desc)} · <a href="#/learn/${p.from}" data-link>出自第 ${p.from} 章 ↗</a></p>
        ${renderPromptBlock(p)}
      </div>`).join('')}
    </div>
  </div>`;
}

/* ---------- 视图：速查工具 ---------- */
let toolTab = 'glossary';
function viewTools() {
  let body = '';
  if (toolTab === 'glossary') {
    body = `<div class="gloss-grid">${GLOSSARY.map(g => `<div class="gcard">
      <h4>${esc(g[0])}<span class="ref">§ ${esc(g[2])}</span></h4><p>${esc(g[1])}</p></div>`).join('')}</div>`;
  } else {
    body = `<div class="tbl-wrap"><table>
      <thead><tr><th style="width:34%">情况</th><th>怎么处理</th></tr></thead>
      <tbody>${QUICKREF.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody>
    </table></div>`;
  }
  return `<div class="tool-page">
    <div class="tool-head"><h1>📚 速查工具</h1><p>忘了某个词、遇到某个状况？来这里一秒定位。</p></div>
    <div class="tabs">
      <div class="tab ${toolTab === 'glossary' ? 'active' : ''}" data-tab="glossary">名词速查 (${GLOSSARY.length})</div>
      <div class="tab ${toolTab === 'quickref' ? 'active' : ''}" data-tab="quickref">问题速查 (${QUICKREF.length})</div>
    </div>
    ${body}
  </div>`;
}

/* ---------- 视图：测验 ---------- */
function viewQuiz() {
  const answered = Object.keys(progress.quiz).length;
  const correct = QUIZ.filter((q, i) => progress.quiz[i] === q.a).length;
  return `<div class="quiz-page">
    <div class="quiz-intro"><h1>🎯 随堂小测</h1><p>8 道题检验你是否真的理解了机制。选完立即显示解析，答错的可以重选。</p></div>
    ${answered > 0 ? `<div class="quiz-score">
      <div class="score-num">${correct} / ${QUIZ.length}</div>
      <div class="score-lab">${correct === QUIZ.length ? '满分！机制理解到位 🎉' : correct >= 6 ? '不错，再看看错题解析' : '建议回头重读第一、四、五章'}</div>
      <button class="btn btn-ghost" id="resetQuiz" style="margin-top:14px">重新作答</button>
    </div>` : ''}
    ${QUIZ.map((q, i) => {
      const picked = progress.quiz[i];
      return `<div class="quiz-card" data-qi="${i}">
        <div class="qnum">QUESTION ${i + 1} / ${QUIZ.length}</div>
        <h3>${esc(q.q)}</h3>
        <div class="opts">${q.opts.map((o, oi) => {
          let cls = '';
          if (picked !== undefined) {
            cls = 'locked';
            if (oi === q.a) cls += ' correct';
            else if (oi === picked) cls += ' wrong';
          }
          return `<div class="opt ${cls}" data-oi="${oi}"><span class="ot">${String.fromCharCode(65 + oi)}</span>${esc(o)}</div>`;
        }).join('')}</div>
        <div class="explain ${picked !== undefined ? 'show' : ''}">💡 ${esc(q.why)}</div>
      </div>`;
    }).join('')}
  </div>`;
}

function notFound() { return `<div class="tool-page" style="text-align:center;padding-top:100px"><h1>404</h1><p>没有这个页面</p><a href="#/" data-link>返回首页</a></div>`; }

/* ---------- 路由 ---------- */
function refreshCurrentView() { render(location.hash || '#/'); }

function render(hash) {
  const view = $('#view');
  let html, nav = '';
  if (hash === '#/' || hash === '' || hash === '#') { html = viewHome(); nav = 'home'; }
  else if (hash.startsWith('#/learn/')) {
    const id = parseInt(hash.split('/')[2], 10);
    html = viewLearn(id); nav = 'learn';
  }
  else if (hash === '#/prompts') { html = viewPrompts(); nav = 'prompts'; }
  else if (hash === '#/tools') { html = viewTools(); nav = 'tools'; }
  else if (hash === '#/quiz') { html = viewQuiz(); nav = 'quiz'; }
  else html = notFound();
  view.innerHTML = html;

  $$('.topnav a').forEach(a => a.classList.toggle('active', a.dataset.nav === nav));
  $$('.chapter-link').forEach(l => l.classList.toggle('active', hash === '#/learn/' + l.dataset.ch));
  bindViewEvents();
  window.scrollTo({ top: 0, behavior: 'instant' });
  updateReadingProgress();
}

/* ---------- 视图内事件绑定 ---------- */
function bindViewEvents() {
  // 复制按钮
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copyText(decodeURIComponent(b.dataset.copy))));

  // 首页卡片
  $$('.chapter-card').forEach(el => el.addEventListener('click', () => { location.hash = '#/learn/' + el.dataset.ch; }));
  $$('.path-card').forEach(el => el.addEventListener('click', () => {
    const p = PATHS.find(x => x.id === el.dataset.path);
    location.hash = '#/learn/' + p.chapters[0];
    toast(`学习路径：${p.name}（${p.chapters.length} 章）`);
  }));
  const rand = $('#homeRandom');
  if (rand) rand.addEventListener('click', () => { location.hash = '#/learn/' + (Math.floor(Math.random() * CHAPTERS.length) + 1); });

  // 章节完成
  const md = $('#markDone');
  if (md) md.addEventListener('click', () => {
    const id = parseInt(location.hash.split('/')[2], 10);
    toggleDone(id);
  });

  // 行动清单勾选
  $$('.check-item').forEach(el => el.addEventListener('click', () => {
    const id = parseInt(location.hash.split('/')[2], 10);
    const i = +el.dataset.ci;
    if (!progress.checks[id]) progress.checks[id] = [];
    const arr = progress.checks[id];
    const k = arr.indexOf(i);
    if (k >= 0) arr.splice(k, 1); else arr.push(i);
    saveProgress();
    el.classList.toggle('done');
    $('.check-box', el).textContent = arr.includes(i) ? '✓' : '';
  }));

  // 提示词筛选
  $$('[data-pf]').forEach(el => el.addEventListener('click', () => { promptFilter = el.dataset.pf; render('#/prompts'); }));

  // 工具 tab
  $$('[data-tab]').forEach(el => el.addEventListener('click', () => { toolTab = el.dataset.tab; render('#/tools'); }));

  // 测验
  $$('.quiz-card').forEach(card => {
    const qi = +card.dataset.qi;
    $$('.opt', card).forEach(opt => opt.addEventListener('click', () => {
      if (progress.quiz[qi] !== undefined) return;
      progress.quiz[qi] = +opt.dataset.oi;
      saveProgress();
      render('#/quiz');
      const el = $(`.quiz-card[data-qi="${qi}"]`);
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }));
  });
  const rq = $('#resetQuiz');
  if (rq) rq.addEventListener('click', () => { progress.quiz = {}; saveProgress(); render('#/quiz'); toast('已清除作答记录'); });
}

/* ---------- 搜索 ---------- */
const searchOverlay = $('#searchOverlay');
function openSearch() {
  searchOverlay.hidden = false;
  $('#searchInput').value = '';
  $('#searchResults').innerHTML = '<div class="sr-empty">输入关键词开始搜索…</div>';
  setTimeout(() => $('#searchInput').focus(), 30);
}
function closeSearch() { searchOverlay.hidden = true; }
function doSearch(q) {
  q = q.trim().toLowerCase();
  if (!q) { $('#searchResults').innerHTML = '<div class="sr-empty">输入关键词开始搜索…</div>'; return; }
  const results = [];
  CHAPTERS.forEach(c => {
    const hay = [c.title, c.keyIdea, ...c.sections.map(s => s.type === 'table' ? [].concat(...s.rows).join(' ') : s.type === 'list' ? s.items.join(' ') : s.type === 'prompt' ? s.code : (s.text || '')).join(' ')].join(' ').toLowerCase();
    if (hay.includes(q)) results.push({ title: `第${c.num}章 · ${c.title}`, desc: c.keyIdea, href: '#/learn/' + c.id });
  });
  PROMPTS.forEach(p => {
    if ((p.title + p.desc + p.code).toLowerCase().includes(q)) results.push({ title: `提示词 · ${p.title}`, desc: p.desc, href: '#/prompts' });
  });
  GLOSSARY.forEach(g => {
    if ((g[0] + g[1]).toLowerCase().includes(q)) results.push({ title: `名词 · ${g[0]}`, desc: g[1], href: '#/tools' });
  });
  QUICKREF.forEach(r => {
    if ((r[0] + r[1]).toLowerCase().includes(q)) results.push({ title: `速查 · ${r[0]}`, desc: r[1], href: '#/tools' });
  });
  $('#searchResults').innerHTML = results.length
    ? results.slice(0, 30).map(r => `<a class="sr-item" href="${r.href}" data-link><div class="sr-title">${esc(r.title)}</div><div class="sr-desc">${esc(r.desc)}</div></a>`).join('')
    : '<div class="sr-empty">没有找到相关内容，换个词试试</div>';
  $$('.sr-item').forEach(a => a.addEventListener('click', closeSearch));
}

/* ---------- 侧栏 / 主题 / 全局事件 ---------- */
function openSidebar() { $('#sidebar').classList.add('open'); $('#sidebarMask').classList.add('show'); }
function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebarMask').classList.remove('show'); }

$('#themeBtn').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
});
$('#searchBtn').addEventListener('click', openSearch);
$('#menuBtn').addEventListener('click', openSidebar);
$('#sidebarMask').addEventListener('click', closeSidebar);
$('#searchInput').addEventListener('input', e => doSearch(e.target.value));
searchOverlay.addEventListener('click', e => { if (e.target === searchOverlay) closeSearch(); });

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
  if (e.key === 'Escape') { closeSearch(); closeSidebar(); }
});

window.addEventListener('hashchange', () => render(location.hash || '#/'));
window.addEventListener('scroll', updateReadingProgress, { passive: true });
function updateReadingProgress() {
  const h = document.documentElement;
  const max = h.scrollHeight - h.clientHeight;
  $('#readingProgress').style.width = (max > 0 ? (h.scrollTop / max * 100) : 0) + '%';
}

/* ---------- 启动 ---------- */
renderNav();
render(location.hash || '#/');
