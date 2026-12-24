import cb from "classnames/bind";
import { useRecoilState } from "recoil";
import { darkModeState, languageState } from "recoil/ui";
import styles from "./darkModeLanguageToggle.module.scss";
import Globe, { GlobeHandle } from "./globe";
import LanguageStamps from "./languageStamps";
import LampCord, { LampCordHandle } from "./lampCord";
import { Language } from "interface/enums";
import {
    darkModeStateCookieKey,
    getCookie,
    languageStateCookieKey,
    setCookie,
} from "libs/cookies";
import { HREFLANG, langOfPath, LANGS, stripLang, withLang } from "libs/langRoute";
import { useRouter } from "next/router";
import { useEffect, useCallback, useRef, useState } from "react";

const cn = cb.bind(styles);

// 전역 플래그로 최초 1회만 초기화 (페이지 이동 시에도 유지)
let hasInitialized = false;

// 화면 읽기용 단추 이름
const DARK_LABEL = { ko: "다크 모드", en: "Dark mode", jp: "ダークモード" };
const LANG_NAME: Record<Language, string> = { [Language.ko]: "한국어", [Language.en]: "English", [Language.jp]: "日本語" };
const LANG_LABEL = { ko: "언어 선택", en: "Choose language", jp: "言語を選ぶ" };

// 다크 모드 = 독서등을 켠 방: 켜지면 전구에 빛살이 돋고, 라이트 모드에선 빈 전구
const Bulb = ({ on }: { on: boolean }) => (
    <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path
            className={cn("bulb", on && "bulb--on")}
            d="M9.3 16.6c0-1.9-3.2-3.3-3.2-7.4a5.9 5.9 0 0 1 11.8 0c0 4.1-3.2 5.5-3.2 7.4z"
        />
        {/* 오른쪽 그늘 빗금과 왼쪽 반사, 먹으로 채운 꼭지 — 당김줄과 같은 동판화 결 */}
        <path className={cn("shade")} d="M14.4 4.6l2.4 2.8M14.2 7l3 3.5M13.7 9.2l2.9 3.4M13 11.4l2.4 2.8" />
        <path className={cn("shade")} d="M8 8.6c.2-1.3.9-2.2 2-2.8" />
        <path className={cn("solid")} d="M9.6 18.2h4.8v1.9l-1.3 1.6h-2.2l-1.3-1.6z" />
        {on && <path d="M12 .4v1M4.7 2.2l.8.8M19.3 2.2l-.8.8M2.2 9.2h1.2M20.6 9.2h1.2" />}
    </svg>
);

// 지구본을 누르면 나라별 우표가 줄을 타고 나와 걸린다. 고르거나 바깥을 누르거나 Esc 면 닫힌다
// lit: 다크 모드 — 전구가 켜진 방이라 공에도 전구처럼 옅은 빛이 찬다
const LanguageMenu = ({ language, onPick, lit }: { language: Language; onPick: (l: Language) => void; lit: boolean }) => {
    const [open, setOpen] = useState(false);
    const [shown, setShown] = useState(false); // 닫을 때는 다 들어간 뒤에 없앤다
    const boxRef = useRef<HTMLSpanElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const globeRef = useRef<GlobeHandle>(null);
    // 지금 쪽의 언어별 주소(끝 / 포함). 없는 쪽(404)은 첫 화면으로. 책장을 넘기면 라우터 모르게 주소가 바뀌므로 우표가 나올 때는 실제 주소를 본다
    const { asPath, pathname } = useRouter();
    const route = pathname === "/404" ? "/" : stripLang((shown ? window.location.pathname : asPath).split(/[?#]/)[0] || "/").replace(/\/?$/, "/");
    const hrefOf = (l: Language) => withLang(route, l);
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
        };
        // 책의 Esc(크게 보기 끄기 등)보다 먼저 받아 우표만 닫는다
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
                    if (!open) globeRef.current?.spin(0.25, 700);
                    if (!open) setShown(true);
                    setOpen(!open);
                }}
                aria-label={LANG_LABEL[language]}
                aria-expanded={open}
            >
                <span className={cn("toggle__darkmode", "toggle__globe")}>
                    <Globe ref={globeRef} ballClass={cn("bulb", lit && "bulb--on")} shadeClass={cn("shade")} solidClass={cn("solid")} />
                </span>
            </button>
            {/* 우표가 나오기 전에도 언어별 주소를 링크로 둔다 — 검색 로봇이 다른 언어 쪽을 찾아가는 길 */}
            {!shown && (
                <span hidden>
                    {LANGS.map((l) => (
                        <a key={l} href={hrefOf(l)} hrefLang={HREFLANG[l]} lang={HREFLANG[l]}>
                            {LANG_NAME[l]}
                        </a>
                    ))}
                </span>
            )}
            {shown && (
                <LanguageStamps
                    language={language}
                    open={open}
                    label={LANG_LABEL[language]}
                    hrefOf={hrefOf}
                    onClosed={() => setShown(false)}
                    onPick={(l) => {
                        // 다른 언어를 고르면 지구본이 돌아 그 나라로 간다
                        if (l !== language) globeRef.current?.spin(0.5, 900);
                        onPick(l);
                        setOpen(false);
                        buttonRef.current?.focus({ preventScroll: true });
                    }}
                />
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
                <LanguageMenu lit={!!darkMode} language={language} onPick={languageCookieHandler} />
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
