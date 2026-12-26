# 스킬: 검색 노출과 속도

## 개요

제목·설명·공유 카드·사이트맵(SEO), Lighthouse 점수, 글꼴·그림 용량, 모바일 표시를 고칠 때 봅니다. 운영 주소는 `https://baesh.web.app`(Firebase Hosting)입니다.

## 자리

| 무엇 | 파일 |
|------|------|
| 제목·설명·canonical·hreflang·OG·JSON-LD·통계 | `src/components/seoHead/seoHead.tsx` |
| 언어별 주소 규칙 (`/`, `/en/`, `/ja/`) | `src/libs/langRoute.ts` |
| 사이트맵·robots (배포 때 자동 생성) | `scripts/generate-sitemap.js` |
| 작업물 공유 그림 1200×630 | `scripts/generate-og-images.js` → `public/og/` |
| 글자만 추린 글꼴 | `scripts/collect-font-chars.mjs` → `scripts/subset-fonts.mjs`, `src/libs/bookFonts.ts` |
| 캐시·보안 헤더 | `firebase.json` |

## 검색

- 언어마다 주소를 나누고 그 언어로 완성된 HTML 을 냅니다. canonical 은 자기 주소, hreflang 은 모든 언어와 x-default(한국어)를 서로 가리킵니다.
- 화면 안 언어 값은 `jp`, 주소와 hreflang 은 `ja` 입니다. 주소는 끝에 `/` 가 붙은 것이 대표입니다.
- 새 페이지를 만들면 `SeoHead` 에 ko/en/jp 제목·설명을 넘기고 `generate-sitemap.js` 의 `paths` 에 더합니다. 작업물 상세는 `work.json` 에서 자동으로 들어갑니다. 주소 규칙은 `getStaticPaths` 와 같아야 합니다.
- `public/sitemap.xml`, `public/robots.txt` 는 생성물이라 직접 고치지 않습니다.
- JSON-LD 에는 확인된 사실만 적고 `<` 를 이스케이프합니다. 404 는 noindex 로 두고 canonical 을 적지 않습니다.
- `_document.tsx` 의 `google-site-verification` 은 지우지 않습니다.

## 공유 카드

- 그림은 절대 주소, 1200×630. 없으면 `/og/default.png` 를 씁니다.

## 속도

- 첫 화면에 바로 쓰는 글꼴만 preload 합니다. 글을 바꾸면 `node scripts/collect-font-chars.mjs <도구 폴더> --check` 로 글꼴에 없는 글자를 살피고, 있으면 다시 추립니다. 한 글자만 빠져도 예비 글꼴 조각을 통째로 받습니다(42자가 빠져 475KB 를 더 받은 적이 있습니다). main 으로 가는 PR 에서는 자동으로 살펴 경고합니다.
- 그림·글꼴은 1년 저장되므로 내용이 바뀌면 이름이나 `?v=` 도 바꿉니다.
- 책 그림(`public/img/book`)을 더할 때는 PC 용 `이름.webp`, 모바일용 `이름-m.webp`(가로 420 안팎), 화면 배율 2 이하용 `이름-s.webp`(가로 300)를 함께 둡니다. `ObjImg` 가 셋 가운데 고릅니다.
- 첫 화면의 가장 큰 그림은 먼저 받고, 장식은 `fetchpriority="low"`, 화면 밖은 `loading="lazy"`. 표시 크기에 맞는 파일과 `width`/`height` 를 씁니다.
- 통계는 load 2초 뒤나 첫 조작 때 부릅니다. 다른 바깥 스크립트도 같은 방식으로 넣습니다.

## 모바일

- 320px 부터 가로 넘침 0, 누르는 곳 높이 40px 이상, 가로로 눕힌 화면도 확인합니다.

## 점검

한 번에 한 주소씩 잽니다(함께 돌리면 점수가 흔들립니다).

```bash
npx lighthouse https://baesh.web.app/ --quiet --chrome-flags="--headless=new" --output=json --output-path=/tmp/lh.json
node .github/skills/seo-performance/scripts/lighthouse-summary.cjs /tmp/lh.json   # PC 는 위에 --preset=desktop
```

PR 미리보기 주소는 Firebase 가 noindex 를 붙여 SEO 점수가 낮게 나옵니다. SEO 는 운영 주소에서 봅니다.

한 번 잰 값은 크게 흔들립니다(같은 페이지가 67점과 87점으로 나온 적이 있습니다). 다섯 번 재서 가운데 값을 쓰고, 전후 비교는 같은 서버에서 합니다.

기준(2026-12-26, 모바일 한국어 첫 화면, 로컬 HTTP/2 서버에서 다섯 번 잰 가운데 값): 성능 90, LCP 3.3초, 받는 양 950KB. 고치기 전은 같은 조건에서 76, 6.2초, 1,537KB 였습니다. 운영 주소의 값은 배포 뒤에 다시 재서 적습니다. 남은 과제는 LCP 2.5초 이하입니다.
