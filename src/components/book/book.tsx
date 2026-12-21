import cb from "classnames/bind";
import { Nanum_Pen_Script, Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRecoilValue } from "recoil";
import DarkModeLanguageToggle from "components/darkModeLanguageToggle/darkModeLanguageToggle";
import useDarkMode from "hooks/useDarkMode";
import { ProfileDTO } from "interface/dto/profile";
import { WorkData } from "interface/dto/work";
import { fetchProfile, fetchWork } from "libs/firestore";
import { getLocalizedText } from "libs/languageHelper";
import { languageState } from "recoil/ui";
import BookPageContent from "./bookPageContent";
import { t } from "./bookText";
import { BookPage, buildPages, pageOfRoute, spreadOfPage } from "./buildPages";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

const sans = Noto_Sans_KR({ weight: ["400", "500"], subsets: ["latin"], display: "swap" });
const serif = Noto_Serif_KR({
    weight: ["300", "400"],
    subsets: ["latin"],
    display: "swap",
    variable: "--font-serif",
});
const pen = Nanum_Pen_Script({
    weight: "400",
    subsets: ["latin"],
    display: "swap",
    variable: "--font-pen",
    adjustFontFallback: false, // 이 글꼴은 대체 글꼴 보정값이 없어 빌드 경고가 난다
});

// 책 크기(디자인 기준값). 화면에 맞춰 통째로 줄인다.
const PW = 540;
const PH = 700;
const TAB_W = 74;
const MOBILE_MAX = 767;

interface BookProps {
    // 처음 펼칠 주소 (/, /profile, /works, /works/<id>)
    initialRoute: string;
}

// Next 페이지 라우터 상태를 유지한 채 주소만 바꾼다(책을 다시 그리지 않기 위해)
const syncUrl = (route: string) => {
    if (typeof window === "undefined") return;
    if (window.location.pathname + window.location.hash === route) return;
    const m = route.match(/^\/works\/(.+)$/);
    const url = m ? `/works/[id]?id=${m[1]}` : route;
    window.history.replaceState(
        { ...(window.history.state || {}), url, as: route },
        "",
        route,
    );
};

const Book = ({ initialRoute }: BookProps) => {
    useDarkMode();
    const language = useRecoilValue(languageState);
    const [profile, setProfile] = useState<ProfileDTO | null>(null);
    const [works, setWorks] = useState<WorkData[]>([]);
    const [isMobile, setIsMobile] = useState(false);
    const [scale, setScale] = useState(1);
    const [mobileSize, setMobileSize] = useState({ w: 360, h: 640 });
    // 펼침면(데스크톱) 또는 쪽(모바일) 번호. from = 넘기기 시작한 자리
    const [pos, setPos] = useState({ cur: 0, from: 0 });
    const [mugTilt, setMugTilt] = useState(0);
    const placed = useRef(false);
    const touch = useRef<{ x: number; y: number } | null>(null);

    useEffect(() => {
        fetchProfile().then(setProfile);
        fetchWork().then((w) => setWorks(w.data));
    }, []);

    // 화면 크기 → 데스크톱 배율 / 모바일 쪽 크기
    useEffect(() => {
        const onResize = () => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const mobile = vw <= MOBILE_MAX;
            setIsMobile(mobile);
            if (mobile) {
                setMobileSize({ w: Math.min(vw - 32, 460), h: vh - 128 });
            } else {
                setScale(
                    Math.min(
                        (vw - 64) / (PW * 2 + TAB_W * 2 + 40),
                        (vh - 150) / PH,
                        1.15,
                    ),
                );
            }
        };
        onResize();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    const pages: BookPage[] = useMemo(() => buildPages(works), [works]);
    const spreadCount = Math.floor((pages.length + 1) / 2); // 데스크톱 펼침면 수
    const last = isMobile ? pages.length - 1 : spreadCount - 1;

    // 처음 펼친 자리·주소. 그 펼침면에 머무는 동안은 들어온 주소를 그대로 둔다
    // (예: /profile 로 들어오면 차례·소개 펼침이지만 주소는 /profile 유지)
    const landing = useRef<{ at: number; route: string } | null>(null);

    // 데이터가 오면 주소에 맞는 쪽으로 한 번 펼친다(넘김 연출 없이)
    useEffect(() => {
        if (placed.current || works.length === 0) return;
        placed.current = true;
        const p = Math.max(0, pageOfRoute(pages, initialRoute + window.location.hash));
        const at = isMobile ? p : spreadOfPage(p);
        landing.current = { at, route: pages[p].route };
        setPos({ cur: at, from: at });
    }, [pages, works.length, initialRoute, isMobile]);

    // 데스크톱 ↔ 모바일 전환 시 같은 쪽 유지
    const prevMobile = useRef(isMobile);
    useEffect(() => {
        if (prevMobile.current === isMobile) return;
        prevMobile.current = isMobile;
        setPos(({ cur }) => {
            const at = isMobile ? Math.max(0, cur * 2 - 1) : spreadOfPage(cur);
            return { cur: at, from: at };
        });
    }, [isMobile]);

    const goTo = useCallback(
        (k: number) =>
            setPos(({ cur }) => {
                const next = Math.max(0, Math.min(last, k));
                return next === cur ? { cur, from: cur } : { cur: next, from: cur };
            }),
        [last],
    );
    // 쪽 번호로 이동 (차례·탭·링크)
    const goPage = useCallback(
        (p: number) => goTo(isMobile ? p : spreadOfPage(p)),
        [goTo, isMobile],
    );

    // 지금 보이는 쪽들
    const visiblePages = isMobile
        ? [pos.cur]
        : [pos.cur * 2 - 1, pos.cur * 2].filter((i) => i >= 0 && i < pages.length);
    const mainPage = pages[visiblePages[0]] ?? pages[0];

    // 주소·제목 동기화
    useEffect(() => {
        if (!placed.current || !mainPage) return;
        const land = landing.current;
        if (land && pos.cur !== land.at && pos.from === pos.cur) return; // 첫 펼침이 아직 그려지기 전
        if (land && pos.cur === land.at) {
            syncUrl(land.route);
        } else {
            landing.current = null;
            syncUrl(mainPage.route);
        }
        const name = t("name", language);
        const section = mainPage.work
            ? getLocalizedText(mainPage.work.title, language)
            : t(
                  mainPage.kind === "cover" || mainPage.kind === "back"
                      ? "cover"
                      : mainPage.kind === "contents"
                      ? "contents"
                      : mainPage.kind === "contact"
                      ? "contact"
                      : "about",
                  language,
              );
        document.title = `${name} - ${section}`;
    }, [mainPage, language, pos]);

    // 키보드 ← →
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "ArrowRight") goTo(pos.cur + 1);
            if (e.key === "ArrowLeft") goTo(pos.cur - 1);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [goTo, pos.cur]);

    // 넘김: 사이 장들을 차례로 빠르게 넘긴다
    const leafCount = isMobile ? pages.length - 1 : spreadCount - 1;
    const { cur, from } = pos;
    const dist = Math.abs(cur - from) || 1;
    const step = Math.min(0.14, 0.75 / dist);
    const dur = dist > 2 ? 0.42 : 0.7;
    const leafStyle = (i: number) => {
        const flipped = i < cur;
        let k = -1;
        if (cur > from && i >= from && i < cur) k = i - from;
        if (cur < from && i >= cur && i < from) k = from - 1 - i;
        const delay = k < 0 ? 0 : k * step;
        return {
            transform: `rotateY(${flipped ? -180 : 0}deg)`,
            zIndex: flipped ? i + 1 : 2 * leafCount - i,
            transition: `transform ${dur}s cubic-bezier(.45,.05,.25,1) ${delay}s, z-index 0s linear ${
                k < 0 ? 0 : delay + dur / 2
            }s`,
        };
    };
    // 화면 근처의 장만 내용을 그린다(그림을 한꺼번에 받지 않도록)
    const near = (pageIndex: number) =>
        visiblePages.some((v) => Math.abs(v - pageIndex) <= 3);

    // 색인 탭: 차례·작업물·연락이 시작하는 펼침면
    const tabs = useMemo(() => {
        const list: { spread: number; label: string }[] = [];
        pages.forEach((p, i) => {
            if (p.kind === "contents") list.push({ spread: spreadOfPage(i), label: t("contents", language) });
            if (p.kind === "workLeft")
                list.push({
                    spread: spreadOfPage(i),
                    label: `${p.work!.info.date.slice(0, 4)} · ${String(p.workNo).padStart(2, "0")}`,
                });
            if (p.kind === "contact") list.push({ spread: spreadOfPage(i), label: t("contact", language) });
        });
        return list;
    }, [pages, language]);
    const tabTop = (n: number) =>
        28 + n * Math.min(42, (PH - 70) / Math.max(1, tabs.length - 1));
    const tabFor = (spread: number) => {
        const n = tabs.findIndex((x) => x.spread === spread);
        return n < 0 ? null : { ...tabs[n], top: tabTop(n) };
    };

    const renderPage = (pageIndex: number) => {
        const page = pages[pageIndex];
        if (!page) return null;
        return (
            <>
                <BookPageContent
                    page={page}
                    pages={pages}
                    profile={profile}
                    language={language}
                    isNear={near(pageIndex)}
                    onGo={goPage}
                />
                {pageIndex > 0 && page.kind !== "back" && (
                    <div className={cn("folio", pageIndex % 2 ? "folio--l" : "folio--r")}>
                        {pageIndex}
                    </div>
                )}
            </>
        );
    };

    const folioText = isMobile
        ? `— ${cur + 1} / ${pages.length} —`
        : cur === 0
        ? t("cover", language)
        : `— ${visiblePages.join(" · ")} —`;

    const onTouchStart = (e: React.TouchEvent) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onTouchEnd = (e: React.TouchEvent) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            goTo(cur + (dx < 0 ? 1 : -1));
        }
    };

    return (
        <div
            className={cn("desk", sans.className, serif.variable, pen.variable)}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
        >
            <header className={cn("head")}>
                <button type="button" className={cn("head__name")} onClick={() => goTo(0)}>
                    {t("name", language)}
                </button>
                {mainPage?.work && <span className={cn("head__bar")} />}
                <span className={cn("head__section")}>
                    {mainPage?.work
                        ? `${String(mainPage.workNo).padStart(2, "0")} · ${getLocalizedText(mainPage.work.title, language)}`
                        : null}
                </span>
                <span className={cn("head__hint")}>{t("hint", language)}</span>
                <DarkModeLanguageToggle />
            </header>

            {/* 책상 위 물건 */}
            <button
                type="button"
                className={cn("obj", "obj--mug")}
                aria-label={t("coffee", language)}
                style={{ transform: `rotate(${mugTilt}deg)` }}
                onClick={() => setMugTilt((v) => (v > 0 ? -18 : 18))}
            >
                <img src="/img/book/mug.webp" alt="" />
            </button>
            <button
                type="button"
                className={cn("obj", "obj--note")}
                onClick={() => goPage(pages.findIndex((p) => p.kind === "contact"))}
            >
                <img src="/img/book/note.webp" alt="" />
                <span>{t("note", language)}</span>
            </button>

            {isMobile ? (
                <div
                    className={cn("stage", "stage--mobile")}
                    style={{ width: mobileSize.w, height: mobileSize.h }}
                >
                    <div className={cn("base")} style={{ width: mobileSize.w, height: mobileSize.h }}>
                        {renderPage(pages.length - 1)}
                    </div>
                    {pages.slice(0, -1).map((p, i) => (
                        <div
                            key={p.key}
                            className={cn("leaf")}
                            style={{ ...leafStyle(i), left: 0, width: mobileSize.w, height: mobileSize.h }}
                        >
                            <div className={cn("face", "face--front")}>{renderPage(i)}</div>
                            <div className={cn("face", "face--back", "face--blank")} />
                        </div>
                    ))}
                </div>
            ) : (
                <div className={cn("stage")} style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
                    <div
                        className={cn("book")}
                        style={{
                            transform: `translateX(${cur === 0 ? -PW / 2 : 0}px)`,
                        }}
                    >
                        <div
                            className={cn("frame")}
                            style={{
                                left: cur === 0 ? PW : 0,
                                width: cur === 0 ? PW : PW * 2,
                            }}
                        />
                        {cur !== 0 && <div className={cn("spine")} />}
                        <div className={cn("edge")} style={{ left: -Math.round(cur * 0.9), width: Math.round(cur * 0.9) }} />
                        <div className={cn("edge")} style={{ left: PW * 2, width: Math.round((last - cur) * 0.9) }} />
                        {cur > 0 && <div className={cn("base", "base--l")} />}
                        <div className={cn("base", "base--r")}>
                            {renderPage(pages.length - 1)}
                            {(() => {
                                const tab = tabFor(last);
                                return tab ? (
                                    <button
                                        type="button"
                                        className={cn("tab", cur === last && "tab--on")}
                                        style={{ top: tab.top }}
                                        onClick={() => goTo(last)}
                                    >
                                        {tab.label}
                                    </button>
                                ) : null;
                            })()}
                        </div>
                        {Array.from({ length: leafCount }, (_, i) => {
                            const tab = tabFor(i);
                            return (
                                <div key={i} className={cn("leaf")} style={leafStyle(i)}>
                                    <div className={cn("face", "face--front")}>
                                        {renderPage(i * 2)}
                                        <div className={cn("shade", "shade--r")} />
                                        {tab && (
                                            <button
                                                type="button"
                                                className={cn("tab", cur === i && "tab--on")}
                                                style={{ top: tab.top }}
                                                onClick={() => goTo(i)}
                                            >
                                                {tab.label}
                                            </button>
                                        )}
                                    </div>
                                    <div className={cn("face", "face--back")}>
                                        {renderPage(i * 2 + 1)}
                                        <div className={cn("shade", "shade--l")} />
                                        {tab && (
                                            <button
                                                type="button"
                                                className={cn("tab", "tab--l")}
                                                style={{ top: tab.top }}
                                                onClick={() => goTo(i)}
                                            >
                                                {tab.label}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <nav className={cn("nav")}>
                <button type="button" onClick={() => goTo(cur - 1)} disabled={cur === 0}>
                    {t("prev", language)}
                </button>
                <span className={cn("nav__folio")}>
                    {folioText}
                    
                </span>
                <button type="button" onClick={() => goTo(cur + 1)} disabled={cur === last}>
                    {t("next", language)}
                </button>
            </nav>
        </div>
    );
};

export default Book;
