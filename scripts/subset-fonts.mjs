/*
 * 책 화면 글꼴 만들기 — 사이트 글에 실제로 쓰는 글자만 담은 작은 woff2 를 public/fonts 에 쓴다.
 * 글(src/data·화면 문구)이 바뀌면 collect-font-chars.mjs --check 로 살피고, 없는 글자가 있으면 collect(모으기) → 이 파일 순서로 다시 돌린다.
 * 한국어·영어 화면에 새로 넣은 한자·가나는 자동으로 담지 않으니 아래 목록에 직접 더한다.
 * 빠진 글자는 예비 글꼴 조각(public/fonts/more)으로 넘어가 깨지지 않지만, 조각을 통째로 받아 첫 화면이 무거워진다.
 *
 * 준비: 아무 폴더에서 `npm i subset-font`, 원본은 google/fonts 의 ofl/notosanskr·ofl/notoserifkr·ofl/nanumpenscript (SIL OFL 1.1)
 *   NotoSansKR.ttf · NotoSerifKR.ttf · NanumPen.ttf 로 저장
 * 실행: (글이 바뀌었으면 collect-font-chars.mjs 를 먼저) node scripts/subset-fonts.mjs <그 폴더>
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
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
// 명조는 제목·쪽 머리에만 쓴다 — 굵기별로 실제 쓰는 글자만(collect-font-chars.mjs 가 모은다)
const charsFile = "scripts/font-chars.json";
const serif = JSON.parse(fs.readFileSync(charsFile, "utf8"));
// 본문 글꼴에 담은 글자도 적어 둔다 — collect-font-chars.mjs --check 가 견준다
fs.writeFileSync(charsFile, JSON.stringify({ ...serif, sans: [...chars].sort().join("") }, null, 4) + "\n");
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
for (const [ttf, wght, out, only] of [
    ["NotoSansKR.ttf", 400, "sans-400"],
    ["NotoSerifKR.ttf", 300, "serif-300", serif[300]],
    ["NotoSerifKR.ttf", 400, "serif-400", serif[400]],
]) {
    const font = await subsetFont(fs.readFileSync(path.join(tools, ttf)), only ? only + ascii : text, { targetFormat: "woff2", variationAxes: { wght } });
    fs.writeFileSync(`public/fonts/${out}.woff2`, font);
    console.log(out, `${only ? only.length : chars.size}자`, `${Math.round(font.length / 1024)}KB`);
}
// 손글씨는 카드 제목과 「찾는 쪽 없음」 화면에만 — bookText 의 …Title 문구에 쓰는 글자만
const titles = fs.readFileSync("src/components/book/bookText.ts", "utf8").match(/^\s*\w+Title: .*$/gm).join("").replace(/jp: ".*?"/g, "");
const penFont = await subsetFont(fs.readFileSync(path.join(tools, "NanumPen.ttf")), [...new Set(titles + ascii)].join(""), { targetFormat: "woff2" });
fs.writeFileSync("public/fonts/pen.woff2", penFont);
console.log("pen", `${Math.round(penFont.length / 1024)}KB`);
// 표지 글자만 담은 글꼴 — HTML 에 직접 넣어 책 글꼴을 기다리지 않고 표지를 그린다(언어마다 따로, 일본어는 기기 글꼴)
const bookText = fs.readFileSync("src/components/book/bookText.ts", "utf8");
const coverSubtitle = JSON.parse(fs.readFileSync("src/data/profile.json", "utf8")).text.find((x) => x.common === "cover-subtitle");
const cover = {};
const coverCss = {};
for (const lang of ["ko", "en"]) {
    const textOf = (key) => bookText.match(new RegExp(`^\\s*${key}: .*?\\b${lang}: "(.*?)"`, "m"))[1];
    const serifText = ["name", "nameSub", "openHint"].map(textOf).join("") + "0123456789 — →";
    cover[lang] = [...new Set(serifText + coverSubtitle[lang])].sort().join("");
    coverCss[lang] = "";
    for (const [family, ttf, wght, chars] of [
        ["Cover Serif", "NotoSerifKR.ttf", 300, serifText],
        ["Cover Serif", "NotoSerifKR.ttf", 400, serifText],
        ["Cover Sans", "NotoSansKR.ttf", 400, coverSubtitle[lang]],
    ]) {
        const font = await subsetFont(fs.readFileSync(path.join(tools, ttf)), chars, { targetFormat: "woff2", variationAxes: { wght } });
        coverCss[lang] += `@font-face{font-family:"${family}";font-weight:${wght};src:url(data:font/woff2;base64,${font.toString("base64")}) format("woff2")}`;
    }
    console.log("cover", lang, `${cover[lang].length}자`, `${Math.round(coverCss[lang].length / 1024)}KB(HTML 에 들어가는 크기)`);
}
fs.writeFileSync(charsFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(charsFile, "utf8")), cover }, null, 4) + "\n");
fs.writeFileSync(
    "src/libs/coverFonts.ts",
    `// 표지 글자만 담은 글꼴 — scripts/subset-fonts.mjs 가 만든다(직접 고치지 않는다). _document 에서만 쓴다: 다른 곳에서 부르면 받는 코드가 커진다\nexport const COVER_FONT_CSS: Record<string, string | undefined> = ${JSON.stringify(coverCss, null, 4)};\n`,
);
// 주소의 판 번호를 내용에 맞춘다
const hash = createHash("md5");
for (const name of ["sans-400", "serif-300", "serif-400", "pen"]) hash.update(fs.readFileSync(`public/fonts/${name}.woff2`));
const file = "src/libs/bookFonts.ts";
fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/VERSION = ".*?"/, `VERSION = "${hash.digest("hex").slice(0, 8)}"`));
