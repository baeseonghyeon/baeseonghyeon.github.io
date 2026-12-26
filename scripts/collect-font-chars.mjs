/*
 * 책 글꼴에 실제로 쓰는 글자 모으기·살피기 — 빌드한 사이트(out)를 브라우저로 열어 글꼴·굵기별로 센다.
 * 본문 글자까지 모두 담으면 명조 두 굵기만 260KB 라 첫 화면이 늦었다. 그래서 명조는 굵기별로 쓰는 글자만 담고, 없는 글자는 예비 글꼴 조각(public/fonts/more)이 대신한다.
 * 예비 조각은 글자 하나만 빠져도 통째로 받는다 — 42자가 빠져 첫 화면마다 475KB 를 더 받은 적이 있다(2026-12-26). 글을 바꾸면 --check 로 살핀다.
 *
 * 준비: npx next build && npx next export, playwright-core 를 설치한 아무 폴더, 크롬
 * 모으기: node scripts/collect-font-chars.mjs <그 폴더> → 명조 글자를 scripts/font-chars.json 에 쓴다 → 이어서 subset-fonts.mjs
 * 살피기: node scripts/collect-font-chars.mjs <그 폴더> --check → 글꼴에 없는 글자가 있으면 알리고 2 로 끝난다(1 은 검사 자체가 실패한 것)
 * 저장소의 글(빌드 결과)만 본다 — Firestore 에서만 고친 글은 알 수 없다
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const CHARS_FILE = "scripts/font-chars.json";
const OUT = path.resolve("out");
const ORIGIN = "http://book.local";
const isCheck = process.argv.includes("--check");
const PAGES = [["/", 1440], ["/", 390], ["/en/", 1440], ["/en/", 390], ["/404.html", 1440]];

const { chromium } = createRequire(path.join(path.resolve(process.argv[2] ?? "."), "x.js"))("playwright-core");
const browser = await chromium.launch({ channel: "chrome" });

// 서버를 띄우지 않고 out 의 파일로 바로 답한다. 바깥 주소(통계 등)는 막는다
const extraFonts = new Set(); // 책 글꼴에 글자가 없어 실제로 부른 예비 조각
const serveOut = async (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (/^\/fonts\/more\/.*\.woff2$/.test(pathname)) extraFonts.add(pathname);
    // Firebase Hosting 처럼 /en/ 은 en.html 로
    const file = path.join(OUT, pathname === "/" ? "index.html" : pathname.replace(/\/$/, ".html"));
    if (origin !== ORIGIN) return route.abort();
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
};

// 브라우저 안에서 실행: 글꼴 이름이 Book … 인 글을 글꼴·굵기별로 모은다
const readTexts = () => {
    const found = { sans: "", 300: "", 400: "", cover: document.querySelector('[class*="pg--cover"]')?.textContent ?? "" };
    const add = (element, text, pseudo) => {
        const style = getComputedStyle(element, pseudo);
        // 표지는 표지 글꼴(Cover …)이 앞에 선다 — 못 읽었을 때를 위해 책 글꼴에도 같은 글자를 담는다
        const family = style.fontFamily.replace(/^"?Cover \w+"?, */, "");
        if (/^"?Book Sans/.test(family)) found.sans += text;
        if (/^"?Book Serif/.test(family)) found[Number(style.fontWeight) < 350 ? 300 : 400] += text;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const element = walker.currentNode.parentElement;
        if (!element.closest("script, style, noscript")) add(element, walker.currentNode.data);
    }
    for (const element of document.querySelectorAll("body *"))
        for (const pseudo of ["::before", "::after"]) {
            const { content } = getComputedStyle(element, pseudo);
            if (content.startsWith('"')) add(element, content, pseudo);
        }
    return found;
};

const used = { sans: new Set(), 300: new Set(), 400: new Set() };
const usedOnCover = { ko: new Set(), en: new Set() };
await Promise.all(
    PAGES.map(async ([url, width]) => {
        const page = await browser.newPage({ viewport: { width, height: 844 } });
        await page.route("**/*", serveOut);
        await page.goto(ORIGIN + url);
        await page.waitForTimeout(4000); // 책이 드러나고 쪽이 나뉠 때까지
        const collect = async () => {
            const found = await page.evaluate(readTexts);
            for (const key of Object.keys(used)) for (const c of found[key]) if (c > " ") used[key].add(c);
            const lang = { "/": "ko", "/en/": "en" }[url];
            if (lang) for (const c of found.cover) if (c > " ") usedOnCover[lang].add(c);
        };
        await collect();
        // 책상 물건에 올리면(모바일 폭은 누르면) 뜨는 카드의 글자도 모은다 — 화면에 없는 물건은 건너뛴다
        for (const object of await page.$$('button[class*="obj--"], a[class*="obj--"]')) {
            const open = width < 768 ? object.click({ timeout: 1000 }) : object.hover({ timeout: 1000 });
            if (!(await open.then(() => true, () => false))) continue;
            await page.waitForTimeout(400);
            await collect();
            await page.keyboard.press("Escape");
        }
    }),
);
await browser.close();

const saved = JSON.parse(fs.readFileSync(CHARS_FILE, "utf8"));
const missing = Object.keys(used).map((key) => [key, [...used[key]].filter((c) => !saved[key]?.includes(c) && !/[\x20-\x7e]/.test(c)).join("")]);
if (used.sans.size === 0 || used[400].size === 0) {
    console.error("글자를 하나도 읽지 못했습니다 — out 을 먼저 만들었는지 확인하세요");
    process.exitCode = 1;
} else if (isCheck) {
    for (const [key, chars] of missing) if (chars) console.log(`${key === "sans" ? "본문" : `명조 ${key}`} 글꼴에 없는 글자: ${chars}`);
    const missingOnCover = Object.keys(usedOnCover).map((lang) => [lang, [...usedOnCover[lang]].filter((c) => !saved.cover?.[lang]?.includes(c)).join("")]);
    for (const [lang, chars] of missingOnCover) if (chars) console.log(`표지 글꼴(${lang})에 없는 글자: ${chars}`);
    // 글자는 모았는데 글꼴을 다시 만들지 않은 경우도 여기서 걸린다
    if (extraFonts.size) console.log(`예비 글꼴 조각을 ${extraFonts.size}개 받았습니다`);
    if (extraFonts.size || missingOnCover.some(([, chars]) => chars) || missing.some(([, chars]) => chars)) process.exitCode = 2;
    else console.log("글꼴에 없는 글자 없음");
} else {
    const sort = (set) => [...set].sort().join("");
    // 본문(sans)은 subset-fonts.mjs 가 소스에서 모아 적는다
    fs.writeFileSync(CHARS_FILE, JSON.stringify({ ...saved, 300: sort(used[300]), 400: sort(used[400]) }, null, 4) + "\n");
    console.log("300", used[300].size, "400", used[400].size);
}
