import { Html, Head, Main, NextScript, DocumentProps } from "next/document";
import { HREFLANG, stripLang } from "libs/langRoute";
import { Language } from "interface/enums";
import { COVER_FONT_CSS } from "libs/coverFonts";

export default function Document(props: DocumentProps) {
    // 문서 언어 = 페이지가 빌드된 언어(/en·/ja 주소는 en·ja, 그 밖은 ko)
    const lang = (props.__NEXT_DATA__.props?.pageProps as { lang?: Language } | undefined)?.lang ?? Language.ko;
    // 표지 글자만 담은 글꼴은 표지 주소의 HTML 에만 넣는다. 여기서 넣어야 브라우저가 받는 코드에는 들어가지 않는다
    const coverFonts = stripLang(props.__NEXT_DATA__.page) === "/" ? COVER_FONT_CSS[lang] : undefined;
    return (
        <Html lang={HREFLANG[lang]}>
            <Head>
                {/* 구글 서치 콘솔 소유권 확인 — 지우면 확인이 풀린다 */}
                <meta name="google-site-verification" content="I3hsSn73hCJWA8OpYYr2y8N2OUr8o3r0xmSItUjTiX4" />
                {coverFonts && <style dangerouslySetInnerHTML={{ __html: coverFonts }} />}
            </Head>
            <body>
                {/* 다크모드 FOUC 방지 - HTML 파싱 전에 즉시 실행 */}
                <script
                    dangerouslySetInnerHTML={{
                        __html: `
                            (function() {
                                try {
                                    function getCookie(name) {
                                        const value = document.cookie.match('(^|;)\\\\s*' + name + '\\\\s*=\\\\s*([^;]+)');
                                        return value ? value.pop() : null;
                                    }
                                    
                                    const darkModeCookie = getCookie('darkModeStateCookie');
                                    const isSystemThemeDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                                    
                                    let isDark = false;
                                    if (darkModeCookie === null || darkModeCookie === undefined) {
                                        isDark = isSystemThemeDark;
                                    } else {
                                        isDark = darkModeCookie === 'true';
                                    }
                                    
                                    // 기존 클래스 제거 후 즉시 적용
                                    document.body.className = '';
                                    if (isDark) {
                                        document.body.classList.add('dark-theme');
                                    } else {
                                        document.body.classList.add('bright-theme');
                                    }
                                } catch (e) {
                                    // 에러 발생 시 시스템 설정 따름
                                    console.error('Theme initialization error:', e);
                                }
                            })();
                        `,
                    }}
                />
                <Main />
                <NextScript />
            </body>
        </Html>
    );
}
