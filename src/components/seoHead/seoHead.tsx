import useDarkMode from "hooks/useDarkMode";
import { Language } from "interface/enums";
import { convertImgurUrlToDirectLink } from "libs/textParser";
import Head from "next/head";
import Script from "next/script";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { useRecoilValue } from "recoil";
import { languageState } from "recoil/ui";
import { t } from "components/book/bookText";
import { BOOK_FONT_CSS, BOOK_FONT_PRELOADS } from "libs/bookFonts";
import { HREFLANG, LANGS, OG_LOCALE, stripLang, withLang } from "libs/langRoute";

// 사이트 주소(운영 Firebase Hosting). 검색엔진·공유 미리보기에 쓰는 주소는 모두 이 주소 기준의 절대 주소로 적는다
export const SITE_URL = "https://baesh.web.app";
// 기본 공유 그림(1200×630) — 표지 초상 + 이름
const DEFAULT_OG_IMAGE = "/og/default.png";
// GA4 측정 ID (옛 유니버설 애널리틱스 UA-174985234-1 은 지원이 끝나 뺐다)
const GA_ID = "G-EZJMTYC9MW";

// 언어마다 다른 글은 { ko, en, jp } 로 넘긴다(지금 언어 글을 쓴다)
type Localized = string | Partial<Record<Language, string>>;
const pick = (v: Localized | undefined, lang: Language) =>
    v === undefined || typeof v === "string" ? v : v[lang] ?? v[Language.ko];

export interface SeoHeadProps {
    title?: Localized;
    description?: Localized;
    image?: string;
    // 구조화 데이터(JSON-LD). 첫 화면의 Person 정보 등
    jsonLd?: Record<string, unknown>;
}

// 공유 그림 주소를 절대 주소로 — imgur 페이지 주소는 그림 주소로 바꾸고, 사이트 안 경로(/og/…)는 사이트 주소를 붙인다.
// 주소가 아닌 값(옛 데이터의 드라이브 파일 id 등)은 기본 그림으로
const absoluteImage = (image?: string) => {
    if (!image) return SITE_URL + DEFAULT_OG_IMAGE;
    if (/^https?:\/\//.test(image)) return convertImgurUrlToDirectLink(image);
    if (image.startsWith("/")) return SITE_URL + image;
    return SITE_URL + DEFAULT_OG_IMAGE;
};

// 지금 주소 → 언어 접두어를 뗀 책 안 주소(끝 / 포함, 쿼리·# 제외). Firebase Hosting 이 trailingSlash 로 / 붙은 주소를 쓰므로 그것에 맞춘다
const routeOf = (asPath: string) => {
    const path = stripLang(asPath.split(/[?#]/)[0] || "/");
    return path.endsWith("/") ? path : `${path}/`;
};
// 그 언어의 대표 주소
const urlIn = (route: string, lang: Language) => SITE_URL + withLang(route, lang);

// 페이지 제목·설명·OG 태그. 기존 Layout 의 <Head> 를 그대로 옮겨 책 화면과 함께 쓴다.
const SeoHead = (props: SeoHeadProps) => {
    const { image, jsonLd } = props;
    const router = useRouter();
    const isDarkMode = useDarkMode();
    const language = useRecoilValue(languageState);

    // 통계는 화면을 다 받은 뒤 2초, 또는 처음 누를 때(먼저 오는 쪽) 불러온다
    const [stats, setStats] = useState(false);
    useEffect(() => {
        let timer = 0;
        const start = () => setStats(true);
        const wait = () => (timer = window.setTimeout(start, 2000));
        if (document.readyState === "complete") wait();
        else window.addEventListener("load", wait, { once: true });
        window.addEventListener("pointerdown", start, { once: true });
        window.addEventListener("keydown", start, { once: true });
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("load", wait);
            window.removeEventListener("pointerdown", start);
            window.removeEventListener("keydown", start);
        };
    }, []);

    const lang = language ?? Language.ko;
    const title = pick(props.title, lang);
    const description = pick(props.description, lang);
    const name = t("name", lang);
    // 첫 화면은 「이름 — 포트폴리오」, 그 밖은 「쪽 — 이름」 (책 화면이 넘길 때마다 같은 형식으로 갱신한다)
    const pageTitle =
        (router && router.pathname === "/") || !title
            ? `${name} — ${t("docPortfolio", lang)}`
            : `${title} — ${name}`;

    const defaultDescription = t("docDescription", lang);
    const pageDescription =
        description != undefined ? description : defaultDescription;

    // 없는 주소(404)는 대표 주소를 적지 않는다
    const isNotFound = router.pathname === "/404";
    const route = routeOf(router.asPath);
    const isCover = stripLang(router.pathname) === "/";
    const url = isNotFound ? undefined : urlIn(route, lang);
    const ogImage = absoluteImage(image);

    return (
        <>
            <Head>
                <title>{pageTitle}</title>
                <meta name="description" content={pageDescription} />
                {isNotFound && <meta name="robots" content="noindex" />}
                {url && <link rel="canonical" href={url} />}
                {/* 같은 쪽의 다른 언어 주소 — 검색엔진이 언어별로 알맞은 주소를 보여 주게. 기본(x-default)은 한국어 */}
                {!isNotFound &&
                    LANGS.map((l) => <link key={l} rel="alternate" hrefLang={HREFLANG[l]} href={urlIn(route, l)} />)}
                {!isNotFound && <link rel="alternate" hrefLang="x-default" href={urlIn(route, Language.ko)} />}
                <meta property="og:locale" content={OG_LOCALE[lang]} />
                <meta property="og:type" content="website" />
                {url && <meta property="og:url" content={url} />}
                <meta property="og:title" content={pageTitle} />
                <meta property="og:description" content={pageDescription} />
                <meta property="og:image" content={ogImage} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content={pageTitle} />
                <meta name="twitter:description" content={pageDescription} />
                <meta name="twitter:image" content={ogImage} />
                <meta name="theme-color" content={isDarkMode ? "#121211" : "#fdfcf9"} />
                <link rel="icon" href="/favicon.ico" sizes="48x48" />
                <link
                    rel="apple-touch-icon"
                    sizes="180x180"
                    href="/favicon/apple-touch-icon.png"
                />
                <link
                    rel="icon"
                    type="image/png"
                    sizes="32x32"
                    href="/favicon/favicon-32x32.png"
                />
                <link
                    rel="icon"
                    type="image/png"
                    sizes="16x16"
                    href="/favicon/favicon-16x16.png"
                />
                {/* 표지로 들어온 세워 든 휴대폰은 초상을 먼저 받는다 — 표지 글자는 HTML 에 든 글꼴(_document)로 그리니 책 글꼴은 급하지 않다 */}
                {isCover && (
                    <link
                        rel="preload"
                        as="image"
                        href="/img/book/portrait-s.webp"
                        imageSrcSet="/img/book/portrait-s.webp 300w, /img/book/portrait-m.webp 420w"
                        imageSizes="150px"
                        media="(max-width: 767px) and (orientation: portrait)"
                    />
                )}
                {lang !== Language.jp &&
                    BOOK_FONT_PRELOADS.map((href) => (
                        <link key={href} media={isCover ? "(min-width: 768px), (orientation: landscape)" : undefined} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={href} />
                    ))}
                <style key="book-fonts" dangerouslySetInnerHTML={{ __html: BOOK_FONT_CSS }} />
                <link rel="manifest" href="/favicon/site.webmanifest" />
                <meta name="msapplication-TileColor" content="#fdfcf9" />
                {jsonLd && (
                    <script
                        type="application/ld+json"
                        // `<` 를 이스케이프해 글 안의 </script> 가 태그를 끊지 않게 한다
                        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
                    />
                )}
            </Head>
            {/* 방문 통계(GA4) — 170KB 라 화면이 다 뜬 뒤에 불러온다 */}
            {stats && (
                <Script
                    id="ga4-src"
                    src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
                    strategy="afterInteractive"
                />
            )}
            <Script id="ga4-init" strategy="afterInteractive">
                {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
            </Script>
        </>
    );
};

export default SeoHead;
