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
- 세워 든 휴대폰이 표지 주소(`/`, `/en/`, `/ja/`)로 들어오면 HTML 만으로 덮인 표지를 먼저 그리고(`firstCover.tsx`), 책이 준비되면 같은 자리에서 바꿉니다. 책과 자리가 어긋나지 않게 크기는 `src/libs/mobileLayout.ts` 한곳에서 계산합니다. 표지 모양은 `coverFace.tsx` 에서 고칩니다.
- 표지 글자(이름·직함·소개 한 줄·안내)를 바꾸면 표지 글꼴(`src/libs/coverFonts.ts`)도 `subset-fonts.mjs` 로 다시 만듭니다. HTML 에 직접 들어가니 표지 밖의 글자는 넣지 않습니다.
- 표지에 필요 없는 그림은 `LaterImg` 로 책이 드러난 뒤에 받습니다. 떠오르는 연출은 투명도 0.01 에서 시작합니다. 0 이면 한참 뒤에 그려진 것으로 재져 LCP 가 7초로 나온 적이 있습니다.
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

기준(2026-12-26, 운영 모바일 한국어 첫 화면, 일곱 번 잰 가운데 값): 성능 88(80~90), LCP 3.6초(3.6~5.2), 받는 양 868KB, 접근성·권장사항·SEO 100. 글꼴·그림을 줄이기 전(다섯 번)은 79, 5.3초, 1,472KB 였습니다. 표지를 먼저 그리게 바꾼 뒤(2026-12-27, 로컬 같은 서버에서 전후 다섯 번씩)는 재는 방식에 따라 다릅니다. 회선을 실제로 늦추면(`--throttling-method=devtools`) 성능 76 → 97, LCP 4.5 → 1.9초이고, 기본 방식(빠른 회선 기록으로 계산)은 89 → 88, 3.7 → 3.4초입니다. 운영에서는 아직 재지 않았습니다.

로컬이나 미리보기를 잴 때는 `--blocked-url-patterns='*googletagmanager.com*' --blocked-url-patterns='*google-analytics.com*'` 를 붙입니다. 빼면 측정이 실제 방문 통계에 섞입니다.
