// 책 화면 글꼴 — 사이트 글에 쓰는 글자만 담은 파일(scripts/subset-fonts.mjs 가 만든다).
// 구글 글꼴은 첫 화면에서만 50여 조각(1.2MB)을 받아 모바일이 느렸다. 없는 글자는 아래 예비 글꼴이 대신한다
// 화면을 그리는 코드보다 먼저 받도록 <head> 에 직접 적는다(seoHead.tsx)

// 파일은 1년 저장되므로 내용이 바뀌면 주소도 바뀌어야 한다 — subset-fonts.mjs 가 고쳐 쓴다
const VERSION = "3583aa8d";

const url = (name: string) => `/fonts/${name}.woff2?v=${VERSION}`;
const face = (family: string, weight: number, name: string) =>
    `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url("${url(name)}") format("woff2")}`;

export const BOOK_SANS = "Book Sans";
export const BOOK_SERIF = "Book Serif";

export const BOOK_FONT_CSS = [
    face(BOOK_SANS, 400, "sans-400"),
    face(BOOK_SERIF, 300, "serif-300"),
    face(BOOK_SERIF, 400, "serif-400"),
    face("Book Pen", 400, "pen"), // 손글씨 — 카드 제목에만
].join("");

// 예비 글꼴(구글 글꼴 조각 248개). 예전에는 빌드할 때마다 구글에서 받아 배포가 가끔 실패했고, 조각 목록만 72KB 라 첫 화면을 막았다 —
// 파일을 public/fonts/more 에 두고 책 글꼴이 다 온 뒤에 목록을 읽는다. 목록이 바뀌면 v 도 바꾼다(1년 저장)
const MORE_FONT_CSS = "/fonts/more/more.css?v=4ac4722a";
let moreFonts: Promise<void> | undefined;
export const loadMoreFonts = () =>
    (moreFonts ??= new Promise<void>((resolve, reject) => {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = MORE_FONT_CSS;
        link.onload = () => resolve();
        link.onerror = () => {
            link.remove();
            moreFonts = undefined; // 다음에 다시 받아 본다
            reject(new Error("예비 글꼴을 받지 못했습니다"));
        };
        document.head.appendChild(link);
    }));

// 첫 화면에 바로 쓰는 것만 미리 받는다. 일본어 화면은 기기 글꼴을 써서 받지 않는다
export const BOOK_FONT_PRELOADS = ["sans-400", "serif-300", "serif-400"].map(url);
