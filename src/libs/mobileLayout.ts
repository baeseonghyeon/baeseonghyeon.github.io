// 세워 든 휴대폰에서 책이 놓이는 자리. 책 화면(book.tsx)과, 자바스크립트가 오기 전에 먼저 그리는 표지(firstCover.tsx)가
// 같은 계산을 써야 표지가 바뀌치기될 때 움직이지 않는다
export const MOBILE_LAYOUT = {
    head: 52, // 머리글 높이 — 책은 그 아래부터
    objects: 104, // 화면 아래 물건 줄이 보이는 높이 — 물건은 아래 끝에 걸쳐 놓인다
    shortRow: 52, // 키 작은 폰: 탐색줄 대신 물건을 작게 놓는 줄 높이
    tabs: 50, // 책 아래 가장자리에 붙인 갈피 탭이 내려오는 자리 — scss --m-tabs 와 같게
    cordTop: 64, // 쪽이 이보다 위에서 시작하면 당김줄 손잡이가 글에 닿는다
};

// ⚠️ firstCover.tsx 가 이 함수를 글자로 바꿔 HTML 에 넣는다 — 바깥 값(import·상수)을 쓰지 말고 인자로만 받는다
export const mobileLayout = (vw: number, vh: number, m: typeof MOBILE_LAYOUT) => {
    // 쪽은 세로로 넉넉히(가로:세로 최대 1:1.75) 두고, 아래에 물건 자리를 남긴다. 자리가 모자라면 쪽을 화면 높이만큼 키운다
    const w = Math.min(vw - 32, 460); // 판지·왼쪽 넘긴 쪽 조각 자리만 남긴다
    const full = vh - 128;
    // 쪽 넘김 줄을 없앴으니(2026-12-22) 머리글 아래부터 물건 줄 위까지를 책·갈피가 쓴다
    const room = vh - m.head - m.objects;
    const tallPage = Math.round(w * 1.75); // 글이 많은 쪽도 담기게 세로로 넉넉히
    // 높이가 넉넉한 폰은 쪽을 조금 줄여서라도 책 위에 당김줄 손잡이 자리를 남긴다
    const cordRoom = tallPage <= room - 54 ? (m.cordTop - m.head) * 2 : 8;
    const ideal = Math.min(tallPage, room - m.tabs - cordRoom);
    const fits = ideal >= w * 1.2;
    // 키 작은 폰(short): 쪽 넘김 글자를 빼고 그 자리에 물건을 작게 놓는다 — 갈피 탭 자리는 남긴다
    const row = fits ? m.objects : m.shortRow;
    const h = fits ? ideal : full - m.tabs;
    // 남는 높이는 머리글과 물건 줄 사이 가운데로 나눠 책을 내린다(갈피 아래에 빈 띠가 남지 않게)
    const top = m.head + Math.max(0, ((fits ? room : full - row) - h - m.tabs) / 2);
    return { w, h, top, row, short: !fits };
};
