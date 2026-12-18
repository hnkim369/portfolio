/** 홈: 핀터레스트 스타일 카드 피드 (Supabase 연동) */
(() => {
  const feed = document.getElementById("feed");
  const empty = document.getElementById("empty");
  const status = document.getElementById("status");
  const modal = document.getElementById("pinModal");
  const isSearch = document.body.dataset.page === "search";
  const q = (new URLSearchParams(location.search).get("q") || "").trim();
  // '#태그' 는 태그에서만, 그냥 단어는 제목·설명·태그에서 찾음
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
    .map((t) => ({ tag: t.startsWith("#"), v: t.replace(/^#+/, "") }))
    .filter((t) => t.v);
  const info = document.getElementById("searchInfo");
  let all = [];       // 전체 글
  let posts = [];     // 화면에 보이는 글 (검색 페이지에서는 검색 결과)
  let currentId = null;

  // 제목 + 설명 + 태그에서 검색어를 모두 포함하는 글 (공백으로 여러 단어 = AND)
  const matches = (p) => {
    const hay = [p.title, p.desc, ...(p.tags || [])].join(" ").toLowerCase();
    const tags = (p.tags || []).map((t) => t.toLowerCase());
    return terms.every((t) => (t.tag ? tags.some((g) => g.includes(t.v)) : hay.includes(t.v)));
  };

  const esc = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (t) => new Date(t).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

  const ICON_EDIT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const ICON_DEL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const setStatus = (msg) => { status.textContent = msg || ""; status.hidden = !msg; };

  function cardHTML(p) {
    const ratio = p.w && p.h ? `${p.w} / ${p.h}` : "3 / 4";
    const r = p.w && p.h ? (p.h / p.w).toFixed(3) : "1.333";
    const hash = [...String(p.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const j = ((hash % 1000) / 1000).toFixed(3);
    return `
      <article class="pin" data-id="${esc(p.id)}">
        <button type="button" class="pin-media" style="aspect-ratio:${ratio};--r:${r};--j:${j}" aria-label="${esc(p.title)} 자세히 보기">
          <img src="${esc(p.img)}" alt="${esc(p.title)}" loading="lazy" decoding="async">
        </button>
        <div class="pin-meta">
          <h3 class="pin-title">${esc(p.title)}</h3>
          <div class="pin-tools admin-only">
            <button type="button" class="icon-btn" data-act="edit" aria-label="수정" title="수정">${ICON_EDIT}</button>
            <button type="button" class="icon-btn danger" data-act="delete" aria-label="삭제" title="삭제">${ICON_DEL}</button>
          </div>
        </div>
      </article>`;
  }

  function render() {
    feed.innerHTML = posts.map(cardHTML).join("");
    empty.hidden = posts.length > 0 || (isSearch && !terms.length);
    renderInfo();
    feed.querySelectorAll("img").forEach((img) => {
      const done = () => img.classList.add("loaded");
      img.complete ? done() : (img.onload = img.onerror = done);
    });
  }

  async function load() {
    if (!CONFIG.READY) {
      setStatus("js/config.js 에 Supabase URL과 키를 입력해 주세요.");
      return;
    }
    setStatus("불러오는 중…");
    try {
      all = await Store.getAll();
      posts = isSearch ? (terms.length ? all.filter(matches) : []) : all;
      setStatus("");
      render();
    } catch (e) {
      console.error(e);
      setStatus("글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요. (무료 프로젝트가 일시 정지되었을 수도 있어요)");
    }
  }

  function renderInfo() {
    if (!isSearch || !info) return;
    if (terms.length) {
      info.innerHTML = `<h1 class="search-title">“${esc(q)}” 검색 결과 <span class="count">${posts.length}개</span></h1>`;
      return;
    }
    // 검색어가 없으면 태그로 둘러보기
    const count = {};
    all.forEach((p) => p.tags.forEach((t) => (count[t] = (count[t] || 0) + 1)));
    const tags = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 30);
    info.innerHTML = tags.length
      ? `<h1 class="search-title">태그로 둘러보기</h1><div class="chips">${tags
          .map(([t, n]) => `<a class="chip" href="search.html?q=${encodeURIComponent("#" + t)}">#${esc(t)} <small>${n}</small></a>`)
          .join("")}</div>`
      : `<h1 class="search-title">검색어를 입력해 보세요</h1><p class="muted">제목, 설명, 태그로 찾을 수 있어요.</p>`;
  }

  function editPost(id) {
    if (!Auth.isAdmin()) return;
    location.href = `upload.html?id=${encodeURIComponent(id)}`;
  }

  async function deletePost(id) {
    if (!Auth.isAdmin()) return;
    if (!confirm("이 글을 삭제할까요? 삭제하면 되돌릴 수 없어요.")) return;
    try {
      await Store.remove(id);
      all = all.filter((p) => p.id !== id);
      posts = posts.filter((p) => p.id !== id);
      if (modal.open) modal.close();
      render();
    } catch (e) {
      console.error(e);
      alert("삭제하지 못했어요. 로그인이 만료되었을 수 있어요. 다시 로그인해 주세요.");
    }
  }

  // ----- 상세 팝업 (라이트박스) -----
  const el = (id) => document.getElementById(id);
  const lbImg = el("pinImg"), lbMedia = el("pinMedia"), lbPrev = el("pinPrev"), lbNext = el("pinNext");

  function showPost(id) {
    const p = posts.find((x) => x.id === id);
    if (!p) return;
    currentId = id;
    modal.classList.toggle("lb-wide", !!(p.w && p.h && p.w > p.h));   // 가로형 이미지는 팝업을 넓게

    lbImg.classList.remove("loaded");
    // 로딩 전에는 저장된 비율로 자리를 잡고, 로딩이 끝나면 이미지 본래 비율로 표시 (늘어남 방지)
    const settle = () => { lbImg.classList.add("loaded"); lbImg.style.aspectRatio = ""; };
    lbImg.onload = lbImg.onerror = settle;
    lbImg.style.aspectRatio = p.w && p.h ? `${p.w} / ${p.h}` : "";
    lbImg.src = p.img; lbImg.alt = p.title;
    if (lbImg.complete) settle();

    el("pinTitle").textContent = p.title;
    el("pinDesc").textContent = p.desc || "";
    el("pinTags").innerHTML = p.tags
      .map((t) => `<a href="search.html?q=${encodeURIComponent("#" + t)}">#${esc(t)}</a>`)
      .join(" ");
    el("pinDate").textContent = fmtDate(p.createdAt);

    // 이전/다음 버튼 (처음·마지막에서는 숨김) + 다음 이미지 미리 불러오기
    const i = posts.findIndex((x) => x.id === id);
    lbPrev.hidden = i <= 0;
    lbNext.hidden = i < 0 || i >= posts.length - 1;
    if (posts[i + 1]) new Image().src = posts[i + 1].img;

    // 글이 바뀔 때마다 이미지는 맨 위부터
    lbMedia.scrollTop = 0;
  }

  function openDetail(id) {
    showPost(id);
    if (!modal.open) modal.showModal();
    // 닫혀 있는 동안에는 스크롤 위치를 바꿀 수 없으므로, 열린 뒤에도 맨 위로 되돌림
    lbMedia.scrollTop = 0;
    requestAnimationFrame(() => { lbMedia.scrollTop = 0; });
  }

  function step(dir) {
    const i = posts.findIndex((x) => x.id === currentId);
    const next = posts[i + dir];
    if (next) showPost(next.id);
  }

  feed.addEventListener("click", (e) => {
    const card = e.target.closest(".pin");
    if (!card) return;
    const id = card.dataset.id;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "edit") return editPost(id);
    if (act === "delete") return deletePost(id);
    if (e.target.closest(".pin-media")) openDetail(id);
  });

  document.getElementById("pinClose").addEventListener("click", () => modal.close());
  lbPrev.addEventListener("click", () => step(-1));
  lbNext.addEventListener("click", () => step(1));
  document.addEventListener("keydown", (e) => {            // 키보드 ← → 로 이동 (Esc 는 기본 동작으로 닫힘)
    if (!modal.open) return;
    if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  });
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });
  document.getElementById("pinEdit").addEventListener("click", () => editPost(currentId));
  document.getElementById("pinDelete").addEventListener("click", () => deletePost(currentId));

  load();
})();
