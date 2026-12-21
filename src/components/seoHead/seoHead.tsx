import useDarkMode from "hooks/useDarkMode";
import { Language } from "interface/enums";
import { convertImgurUrlToDirectLink } from "libs/textParser";
import Head from "next/head";
import { useRouter } from "next/router";
import { useRecoilValue } from "recoil";
import { languageState } from "recoil/ui";
import { t } from "components/book/bookText";

export interface SeoHeadProps {
    title?: string;
    description?: string;
    image?: string;
}

// 페이지 제목·설명·OG 태그. 기존 Layout 의 <Head> 를 그대로 옮겨 책 화면과 함께 쓴다.
const SeoHead = (props: SeoHeadProps) => {
    const { title, description, image } = props;
    const router = useRouter();
    const isDarkMode = useDarkMode();
    const language = useRecoilValue(languageState);

    const lang = language ?? Language.ko;
    const name = t("name", lang);
    // 첫 화면은 「이름 — 포트폴리오」, 그 밖은 「쪽 — 이름」 (책 화면이 넘길 때마다 같은 형식으로 갱신한다)
    const pageTitle =
        (router && router.pathname === "/") || !title
            ? `${name} — ${t("docPortfolio", lang)}`
            : `${title} — ${name}`;

    const defaultDescription = t("docDescription", lang);
    const pageDescription =
        description != undefined ? description : defaultDescription;

    const googleAnalyticsScript = `
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());

        gtag('config', 'UA-174985234-1');
    `;

    return (
        <Head>
            <title>{pageTitle}</title>
            <meta name="description" content={pageDescription} />
            <meta property="og:title" content={pageTitle} />
            {router.pathname !== "/works" && (
                <meta
                    property="og:image"
                    content={convertImgurUrlToDirectLink(
                        image ? image : "1yMHIgjjWl4YKRpM9HPdta1YhAjqya6nD",
                    )}
                />
            )}
            <meta property="og:description" content={pageDescription} />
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
            <link rel="manifest" href="/favicon/site.webmanifest" />
            <meta name="msapplication-TileColor" content="#fdfcf9" />

            <script dangerouslySetInnerHTML={{ __html: googleAnalyticsScript }} />
            <script
                async
                src="https://www.googletagmanager.com/gtag/js?id=UA-174985234-1"
            />
        </Head>
    );
};

export default SeoHead;
