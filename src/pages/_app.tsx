import "../styles/globals.scss";
import type { AppProps } from "next/app";
import { RecoilRoot } from "recoil";
import { Language } from "interface/enums";
import { languageState } from "recoil/ui";

function MyApp({ Component, pageProps }: AppProps) {
    // 언어별 주소(/en·/ja)로 빌드한 페이지는 처음부터 그 언어로 그린다(검색엔진이 읽는 HTML 도 그 언어)
    const lang = (pageProps as { lang?: Language }).lang;
    return (
        <RecoilRoot initializeState={lang ? ({ set }) => set(languageState, lang) : undefined}>
            <Component {...pageProps} />
        </RecoilRoot>
    );
}

export default MyApp;
