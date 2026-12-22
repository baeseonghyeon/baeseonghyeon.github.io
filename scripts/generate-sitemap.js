// public/sitemap.xml·robots.txt 를 만든다 (사이트 = Firebase Hosting https://baesh.web.app).
// 작업물 상세 주소는 pages/works/[id].tsx 의 getStaticPaths 와 같은 규칙(영문 제목-첫 분류)으로 src/data/work.json 에서 만든다.
// 실행: 배포(.github/workflows/deploy.yml)가 빌드 전에 자동으로 돌린다. 로컬 확인용으로는 node scripts/generate-sitemap.js
const fs = require("fs");
const path = require("path");
const works = require("../src/data/work.json");

const DOMAIN = "https://baesh.web.app";
const PUBLIC_DIR = path.join(__dirname, "../public");

// src/libs/textParser.ts 의 lowerCaseParser 와 같은 규칙
const lowerCaseParser = (text) => {
    const reg = /[\{\}\[\]\/?.,;:|\)*~`!^\-_+<>@\#$%&\\\=\(\'\"]/gi;
    if (text) {
        return text.replace(reg, "").toLowerCase().replace(/ /g, "-");
    }
};
const getWorkId = (work) =>
    `${lowerCaseParser(work.title.en)}-${lowerCaseParser(work.info.category[0])}`;

// Firebase Hosting 은 trailingSlash: true 라 끝에 / 가 붙은 주소가 대표 주소다
const paths = ["/", "/profile/", "/works/", ...works.data.map((w) => `/works/${getWorkId(w)}/`)];

// 언어별 주소: 한국어는 접두어 없이, 영어 /en, 일본어 /ja (src/libs/langRoute.ts 와 같은 규칙).
// 주소마다 같은 쪽의 다른 언어 주소를 함께 적는다(hreflang, 기본 x-default = 한국어)
const LANGS = [
    { hreflang: "ko", prefix: "" },
    { hreflang: "en", prefix: "/en" },
    { hreflang: "ja", prefix: "/ja" },
];
const urlOf = (prefix, p) => `${DOMAIN}${prefix}${p}`;
const alternates = (p) =>
    [
        ...LANGS.map((l) => `        <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${urlOf(l.prefix, p)}"/>`),
        `        <xhtml:link rel="alternate" hreflang="x-default" href="${urlOf("", p)}"/>`,
    ].join("\n");

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths
    .flatMap((p) => LANGS.map((l) => `    <url>\n        <loc>${urlOf(l.prefix, p)}</loc>\n${alternates(p)}\n    </url>`))
    .join("\n")}
</urlset>
`;

const robots = `User-agent: *
Allow: /

Sitemap: ${DOMAIN}/sitemap.xml
`;

fs.writeFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), sitemap, "utf8");
fs.writeFileSync(path.join(PUBLIC_DIR, "robots.txt"), robots, "utf8");
console.log(`sitemap.xml: ${paths.length * LANGS.length}개 주소(${LANGS.length}개 언어)`);
