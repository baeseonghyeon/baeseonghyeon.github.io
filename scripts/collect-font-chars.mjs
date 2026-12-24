/*
 * 명조(제목·쪽 머리)에 실제로 쓰는 글자 모으기 — 빌드한 사이트를 열어 굵기별로 세어 scripts/font-chars.json 에 쓴다.
 * 본문 글자까지 모두 담으면 명조 두 굵기만 260KB 라 첫 화면이 늦었다. 여기 없는 글자는 예비 글꼴 조각(public/fonts/more)이 대신한다.
 *
 * 실행: 빌드 결과를 띄운 뒤 node scripts/collect-font-chars.mjs <playwright 가 설치된 폴더> <주소> → 이어서 subset-fonts.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const { chromium } = createRequire(path.join(path.resolve(process.argv[2] ?? "."), "x.js"))("playwright");
const base = process.argv[3] ?? "http://localhost:3191/";
const browser = await chromium.launch();
const used = { 300: new Set(), 400: new Set() };
for (const [url, width] of [["", 1440], ["", 390], ["en/", 1440], ["en/", 390], ["404.html", 1440]]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.goto(base + url);
    await page.waitForTimeout(3000);
    const found = await page.evaluate(() => {
        const out = { 300: "", 400: "" };
        const add = (el, text, pseudo) => {
            const st = getComputedStyle(el, pseudo);
            if (/^"?Book Serif/.test(st.fontFamily)) out[Number(st.fontWeight) < 350 ? 300 : 400] += text;
        };
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) add(walker.currentNode.parentElement, walker.currentNode.data);
        for (const el of document.querySelectorAll("body *"))
            for (const pseudo of ["::before", "::after"]) {
                const { content } = getComputedStyle(el, pseudo);
                if (content.startsWith('"')) add(el, content, pseudo);
            }
        return out;
    });
    for (const w of [300, 400]) for (const c of found[w]) if (c > " ") used[w].add(c);
    await page.close();
}
await browser.close();
const sorted = Object.fromEntries(Object.entries(used).map(([w, set]) => [w, [...set].sort().join("")]));
fs.writeFileSync("scripts/font-chars.json", JSON.stringify(sorted, null, 4) + "\n");
console.log("300", used[300].size, "400", used[400].size);
