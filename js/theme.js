/**
 * 라이트/다크 테마
 * - 저장된 선택이 있으면 그것을, 없으면 기기(OS) 설정을 따릅니다.
 * - <head>에서 가장 먼저 불러와 화면이 깜빡이지 않게 합니다.
 */
const Theme = (() => {
  const KEY = "portfolio_theme";
  const root = document.documentElement;
  const system = () => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const current = () => root.dataset.theme || system();

  const set = (t) => {
    root.dataset.theme = t;
    try { localStorage.setItem(KEY, t); } catch (e) { /* 저장 실패는 무시 */ }
    document.dispatchEvent(new CustomEvent("theme-changed"));
  };
  const toggle = () => set(current() === "dark" ? "light" : "dark");

  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch (e) { /* 저장소를 못 쓰면 기기 설정을 따름 */ }

  return { current, toggle };
})();
