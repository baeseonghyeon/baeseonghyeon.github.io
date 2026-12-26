import cb from "classnames/bind";
import { useEffect, useLayoutEffect } from "react";
import { Language } from "interface/enums";
import { languageStateCookieKey } from "libs/cookies";
import { MOBILE_LAYOUT, mobileLayout } from "libs/mobileLayout";
import CoverFace from "./coverFace";
import styles from "./book.module.scss";

const cn = cb.bind(styles);
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const ID = "first-cover";
// 화면 크기에 맞는 자리를 적고, 준비되기 전에 누른 것을 적어 둔다(data-tapped).
// ⚠️ 글자로 바꿔 HTML 에 넣는다 — 바깥 값을 쓰지 말고 인자로만 받는다
const place = (id: string, language: string, cookieKey: string, layout: typeof mobileLayout, m: typeof MOBILE_LAYOUT) => {
    const el = document.getElementById(id);
    if (!el || el.onclick) return; // onclick 이 있으면 이미 적었다
    // 한국어 주소라도 고른 적 있는 언어로 바뀐다(darkModeLanguageToggle) — 한국어 표지가 먼저 보이지 않게 책을 기다린다
    if (language === "ko" && new RegExp(`(^|; )${cookieKey}=(en|jp)`).test(document.cookie)) el.dataset.off = "";
    el.onclick = () => {
        el.dataset.tapped = "";
    };
    const fit = (): void => {
        if (!el.isConnected) return window.removeEventListener("resize", fit);
        const { w, h, top } = layout(window.innerWidth, window.innerHeight, m);
        el.style.setProperty("--w", `${w}px`);
        el.style.setProperty("--m-h", `${h}px`);
        el.style.setProperty("--top", `${Math.round(top)}px`);
        el.style.setProperty("--left", `${Math.round((window.innerWidth - w) / 2)}px`);
    };
    window.addEventListener("resize", fit);
    fit();
};
const scriptOf = (language: Language) =>
    `(${place.toString()})("${ID}","${language}","${languageStateCookieKey}",${mobileLayout.toString()},${JSON.stringify(MOBILE_LAYOUT)})`;

// 책을 드러낼 때 묻는다: 먼저 그린 표지가 지금 보이는지, 그동안 표지를 눌렀는지
export const firstCoverState = () => {
    const el = document.getElementById(ID);
    const isShown = !!el && getComputedStyle(el).display !== "none";
    return { isShown, isTapped: isShown && el.dataset.tapped !== undefined };
};

/*
 * 책이 준비되기 전에 HTML 만으로 먼저 보이는 덮인 표지(세워 든 휴대폰만, 보이는 조건은 scss .first).
 * 책은 코드·글꼴을 받고 자리를 잰 뒤에 드러나 느린 회선에서 4초 넘게 빈 화면이었다. 책이 드러나는 순간 같은 자리에서 바뀐다.
 */
const FirstCover = ({ language, lead }: { language: Language; lead?: string }) => {
    // 사이트 안에서 옮겨 온 화면에서는 아래 script 가 실행되지 않는다 — 같은 일을 여기서 한 번 더
    useBeforePaint(() => place(ID, language, languageStateCookieKey, mobileLayout, MOBILE_LAYOUT), []); // eslint-disable-line react-hooks/exhaustive-deps
    return (
        <>
            <div id={ID} className={cn("first")} aria-hidden suppressHydrationWarning>
                <div className={cn("board", "board--mobile", "board--r", "board--closed", "first__board")} />
                <div className={cn("stage", "stage--mobile", "stage--closed", "stage--cover", "first__stage")}>
                    <div className={cn("leaf", "first__leaf")}>
                        <div className={cn("leafBoard", "leafBoard--front", "leafBoard--m")} />
                        <div className={cn("face", "face--front")}>
                            <CoverFace language={language} lead={lead} copy />
                        </div>
                    </div>
                </div>
            </div>
            <script dangerouslySetInnerHTML={{ __html: scriptOf(language) }} />
        </>
    );
};

export default FirstCover;
