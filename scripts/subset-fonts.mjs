/*
 * 책 화면 글꼴 만들기 — 사이트 글에 실제로 쓰는 글자만 담은 작은 woff2 를 src/components/book/fonts 에 쓴다.
 * 글(src/data·화면 문구)에 새 글자가 많이 늘었을 때만 다시 돌리면 된다. 빠진 글자는 구글 글꼴 조각으로 넘어가 깨지지 않는다.
 *
 * 준비: 아무 폴더에서 `npm i subset-font`, 원본은 google/fonts 의 ofl/notosanskr·ofl/notoserifkr·ofl/nanumpenscript (SIL OFL 1.1)
 *   NotoSansKR.ttf · NotoSerifKR.ttf · NanumPen.ttf 로 저장
 * 실행: node scripts/subset-fonts.mjs <그 폴더>
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const tools = path.resolve(process.argv[2] ?? ".");
const subsetFont = createRequire(path.join(tools, "x.js"))("subset-font");
const chars = new Set();
for (let c = 0x20; c < 0x7f; c++) chars.add(String.fromCharCode(c));
const collect = (dir) => {
    for (const name of fs.readdirSync(dir)) {
        const file = path.join(dir, name);
        if (fs.statSync(file).isDirectory()) collect(file);
        else if (/\.(tsx?|json)$/.test(name)) {
            for (const c of fs.readFileSync(file, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "")) {
                // 일본어 화면은 기기 글꼴을 쓴다 — 한자·가나는 빼고, 필요한 것만 아래에서 따로 넣는다
                if (!/[\u0000-\u001f\u3040-\u30ff\u3400-\u9fff]/.test(c)) chars.add(c);
            }
        }
    }
};
collect("src");
// 한국어·영어 화면에 나오는 일본어(제품 화면 그림의 문구)와 언어 우표 — 빌드한 화면에서 빠진 글자를 세어 적었다
for (const c of "日本語マートお店のすべてをもっとかんたんに花丸") chars.add(c);
const text = [...chars].join("");
for (const [ttf, wght, out] of [
    ["NotoSansKR.ttf", 400, "sans-400"],
    ["NotoSerifKR.ttf", 300, "serif-300"],
    ["NotoSerifKR.ttf", 400, "serif-400"],
]) {
    const font = await subsetFont(fs.readFileSync(path.join(tools, ttf)), text, { targetFormat: "woff2", variationAxes: { wght } });
    fs.writeFileSync(`src/components/book/fonts/${out}.woff2`, font);
    console.log(out, `${chars.size}자`, `${Math.round(font.length / 1024)}KB`);
}
// 손글씨는 카드 제목과 「찾는 쪽 없음」 화면에만 — bookText 의 …Title 문구에 쓰는 글자만
const titles = fs.readFileSync("src/components/book/bookText.ts", "utf8").match(/^\s*\w+Title: .*$/gm).join("").replace(/jp: ".*?"/g, "");
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
const penFont = await subsetFont(fs.readFileSync(path.join(tools, "NanumPen.ttf")), [...new Set(titles + ascii)].join(""), { targetFormat: "woff2" });
fs.writeFileSync("src/components/book/fonts/pen.woff2", penFont);
console.log("pen", `${Math.round(penFont.length / 1024)}KB`);
