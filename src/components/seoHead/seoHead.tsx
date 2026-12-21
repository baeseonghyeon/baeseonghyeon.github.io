import useDarkMode from "hooks/useDarkMode";
import { Language } from "interface/enums";
import { convertImgurUrlToDirectLink } from "libs/textParser";
import Head from "next/head";
import { useRouter } from "next/router";
import { useRecoilValue } from "recoil";
import { languageState } from "recoil/ui";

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

    const defaultTitle =
        language === Language.ko
            ? "배성현"
            : language === Language.jp
            ? "ペ・ソンヒョン"
            : "Bae Seonghyeon";
    const pageTitle = `${defaultTitle} - ${
        (router && router.pathname === "/") || !title
            ? language === Language.ko
                ? "Bae Seonghyeon"
                : language === Language.jp
                ? "ペ・ソンヒョン"
                : "배성현"
            : title
    }`;

    const defaultDescription =
        "배성현은 프론트엔드 개발자 입니다. 아름답고 효과적인 서비스를 만들고 있습니다.";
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
            <meta name="theme-color" content={isDarkMode ? "#272727" : "#fff"} />
            <link rel="icon" href="/favicon.ico" />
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
            <link
                rel="mask-icon"
                href="/favicon/safari-pinned-tab.svg"
                color="#000000"
            />
            <meta name="/favicon/msapplication-TileColor" content="#ffffff" />
            <meta name="theme-color" content="#ffffff" />

            <script dangerouslySetInnerHTML={{ __html: googleAnalyticsScript }} />
            <script
                async
                src="https://www.googletagmanager.com/gtag/js?id=UA-174985234-1"
            />
        </Head>
    );
};

export default SeoHead;
