import cb from "classnames/bind";
import { useRecoilState } from "recoil";
import { darkModeState, languageState } from "recoil/ui";
import styles from "./darkModeLanguageToggle.module.scss";
import Globe, { GlobeHandle } from "./globe";
import LampCord, { LampCordHandle } from "./lampCord";
import { Language } from "interface/enums";
import {
    darkModeStateCookieKey,
    getCookie,
    languageStateCookieKey,
    setCookie,
} from "libs/cookies";
import { langOfPath } from "libs/langRoute";
import { useEffect, useCallback, useRef, useState } from "react";

const cn = cb.bind(styles);

// 전역 플래그로 최초 1회만 초기화 (페이지 이동 시에도 유지)
let hasInitialized = false;

// 화면 읽기용 단추 이름
const DARK_LABEL = { ko: "다크 모드", en: "Dark mode", jp: "ダークモード" };
const LANGS = [
    { value: Language.ko, name: "한국어", lang: "ko" },
    { value: Language.en, name: "English", lang: "en" },
    { value: Language.jp, name: "日本語", lang: "ja" },
];
const LANG_LABEL = { ko: "언어 선택", en: "Choose language", jp: "言語を選ぶ" };

// 다크 모드 = 독서등을 켠 방: 켜지면 전구에 빛살이 돋고, 라이트 모드에선 빈 전구
const Bulb = ({ on }: { on: boolean }) => (
    <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9.2 18.5h5.6M10.3 21.3h3.4" />
        <path
            className={cn("bulb", on && "bulb--on")}
            d="M9 15.8C7.2 14.7 6 12.8 6 10.5a6 6 0 0 1 12 0c0 2.3-1.2 4.2-3 5.3v.2H9z"
        />
        {on && <path d="M12 1v1.2M4 3.8l.9.9M20 3.8l-.9.9M1.5 10.5h1.2M21.3 10.5h1.2" />}
    </svg>
);

// 지구본을 누르면 언어 목록이 펼쳐진다. 고르거나 바깥을 누르거나 Esc 면 닫힌다
const LanguageMenu = ({ language, onPick }: { language: Language; onPick: (l: Language) => void }) => {
    const [open, setOpen] = useState(false);
    const boxRef = useRef<HTMLSpanElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const globeRef = useRef<GlobeHandle>(null);
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
        };
        // 책의 Esc(크게 보기 끄기 등)보다 먼저 받아 목록만 닫는다
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            setOpen(false);
            buttonRef.current?.focus();
        };
        document.addEventListener("pointerdown", onDown, true);
        window.addEventListener("keydown", onKey, true);
        return () => {
            document.removeEventListener("pointerdown", onDown, true);
            window.removeEventListener("keydown", onKey, true);
        };
    }, [open]);
    return (
        <span
            ref={boxRef}
            className={cn("toggle__lang")}
            onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
            }}
        >
            <button
                ref={buttonRef}
                type="button"
                className={cn("toggle__wrapper")}
                onPointerEnter={(e) => {
                    if (e.pointerType === "mouse" && !open) globeRef.current?.spin(0.125, 700);
                }}
                onClick={() => {
                    if (!open) globeRef.current?.spin(0.5, 1100);
                    setOpen((v) => !v);
                }}
                aria-label={LANG_LABEL[language]}
                aria-expanded={open}
            >
                <span className={cn("toggle__darkmode", "toggle__globe")}>
                    <Globe ref={globeRef} />
                </span>
            </button>
            {open && (
                <span className={cn("menu")}>
                    {LANGS.map((l) => (
                        <button
                            key={l.lang}
                            type="button"
                            lang={l.lang}
                            className={cn("menu__item", language === l.value && "menu__item--on")}
                            aria-pressed={language === l.value}
                            onClick={() => {
                                // 다른 언어를 고르면 지구본이 한 바퀴 돌아 그 나라로 간다
                                if (l.value !== language) globeRef.current?.spin(1, 1500);
                                onPick(l.value);
                                setOpen(false);
                                buttonRef.current?.focus({ preventScroll: true });
                            }}
                        >
                            {l.name}
                        </button>
                    ))}
                </span>
            )}
        </span>
    );
};

// cord: 전구에 당김줄을 매단다(책 화면) — "tucked" 면 걷어 올려 두고 전구를 누를 때만 내려온다
const DarkModeLanguageToggle = ({ cord = false }: { cord?: boolean | "tucked" }) => {
    const [darkMode, setDarkMode] = useRecoilState(darkModeState);
    const [language, setLanguage] = useRecoilState(languageState);
    const cordRef = useRef<LampCordHandle>(null);
    const [isInitialized, setIsInitialized] = useState(hasInitialized);

    // darkModeCookieHandler를 useCallback으로 메모이제이션
    const darkModeCookieHandler = useCallback(
        (darkModeValue: boolean) => {
            setCookie(darkModeStateCookieKey, darkModeValue, { path: "/" });
            setDarkMode(darkModeValue);
        },
        [setDarkMode],
    );

    // languageCookieHandler를 useCallback으로 메모이제이션
    const languageCookieHandler = useCallback(
        (languageValue: Language) => {
            setCookie(languageStateCookieKey, languageValue, { path: "/" });
            setLanguage(languageValue);
        },
        [setLanguage],
    );

    // toggleDarkMode를 useCallback으로 메모이제이션
    const toggleDarkMode = useCallback(() => {
        darkModeCookieHandler(!darkMode);
    }, [darkMode, darkModeCookieHandler]);

    // 클라이언트에서만 쿠키 읽어서 초기화 (Hydration 에러 방지)
    // 전역 플래그로 최초 1회만 실행 (페이지 이동 시에도 다시 실행 안 함)
    useEffect(() => {
        if (!hasInitialized) {
            // 다크모드 초기화
            const darkModeCookie = getCookie(darkModeStateCookieKey);
            if (darkModeCookie !== null && darkModeCookie !== undefined) {
                setDarkMode(darkModeCookie === "true");
            } else {
                // 쿠키가 없으면 시스템 설정 사용
                const isSystemThemeDark =
                    typeof window !== "undefined" &&
                    window.matchMedia("(prefers-color-scheme: dark)").matches;
                setDarkMode(isSystemThemeDark);
            }

            // 언어 초기화 — /en·/ja 주소로 들어오면 주소 언어가 우선(공유받은 링크는 그 언어로). 한국어 주소면 고른 적 있는 언어(쿠키)로
            const pathLang = langOfPath(window.location.pathname);
            const languageCookie = getCookie(languageStateCookieKey);
            if (pathLang !== Language.ko) {
                setLanguage(pathLang);
            } else if (languageCookie !== undefined && languageCookie !== null) {
                let langValue = Language.ko;
                if (languageCookie === "en") langValue = Language.en;
                else if (languageCookie === "jp") langValue = Language.jp;
                setLanguage(langValue);
            }

            hasInitialized = true;
            setIsInitialized(true);
        }
    }, [setDarkMode, setLanguage]);

    return (
        <div className={cn("container", !isInitialized && "hidden")}>
            <span className={cn("toggle__container")}>
                <LanguageMenu language={language} onPick={languageCookieHandler} />
                <span className={cn("toggle__lamp")}>
                    <button
                        type="button"
                        className={cn("toggle__wrapper")}
                        onClick={() => {
                            toggleDarkMode();
                            cordRef.current?.kick();
                        }}
                        aria-label={DARK_LABEL[language]}
                        aria-pressed={!!darkMode}
                    >
                        <span className={cn("toggle__darkmode")}>
                            <Bulb on={!!darkMode} />
                        </span>
                    </button>
                    {cord && <LampCord ref={cordRef} onPull={toggleDarkMode} tucked={cord === "tucked"} />}
                </span>
            </span>
        </div>
    );
};

export default DarkModeLanguageToggle;
