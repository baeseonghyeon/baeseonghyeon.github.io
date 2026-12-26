import cb from "classnames/bind";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { useRecoilValue } from "recoil";
import DarkModeLanguageToggle from "components/darkModeLanguageToggle/darkModeLanguageToggle";
import useDarkMode from "hooks/useDarkMode";
import { ProfileDTO } from "interface/dto/profile";
import { WorkData } from "interface/dto/work";
import { getLocalizedText } from "libs/languageHelper";
import { Language } from "interface/enums";
import { isMobileView } from "libs/mobileView";
import { screenRect } from "libs/screenRect";
import { stripLang, withLang } from "libs/langRoute";
import { languageState } from "recoil/ui";
import BookPageContent from "./bookPageContent";
import ReadOn from "./readOn";
import DeskObjects, { DeskCard } from "./deskObjects";
import { iconKindOf } from "./engravedIcon";
import { BOOK_SANS, BOOK_SERIF, loadMoreFonts } from "libs/bookFonts";
import { t, tabShort } from "./bookText";
import { BookPage, buildPages, followInBook, hrefOfRoute, pageOfRoute, spreadOfPage } from "./buildPages";
import TuckedKeyring from "./tuckedKeyring";
import Falling from "./falling";
import { useSeason } from "libs/season";
import ObjImg from "./objImg";
import styles from "./book.module.scss";

// 화면에 그리기 전에 실행(빌드할 때 서버에서는 그릴 화면이 없어 useEffect 로 — React 경고 방지)
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const cn = cb.bind(styles);

// 책 크기(디자인 기준값). 화면에 맞춰 통째로 줄인다.
const PW = 540;
const PH = 700;
const TAB_W = 83; // 탭 폭(판지에 가려지는 9px 포함) — scss $tab-w 와 같게
// PC 책 양옆 물건 자리(책 배율 1 기준 px) — 장면 폭 = 책+탭 + 양옆 이 폭
const DESK_SIDE = 300;
const RING_ROOM = 278; // 열쇠고리(폭 190)를 펼친 책 옆에 줄이지 않고 놓는 데 드는 자리(책 배율 1 기준 px)
const DESK_GUTTER = 236; // 책 왼쪽 물건(연락처 쪽지·펜·안경) 자리
// 넘김 곡선 cubic-bezier(.3,.08,.2,1) 에서 장이 90° 를 지나는 시간 비율
const TURN_CROSS = 0.3;
const BOARD_SQ = 9; // 양장본 판지가 쪽보다 큰 만큼(px)
const CORD_TOP = 64; // 모바일 쪽이 이보다 위에서 시작하면 당김줄 손잡이가 글에 닿는다(px)
const CLOSED_IN = 4; // 덮인 책에서 밑판지를 왼쪽 끝보다 안에서 시작하는 폭(px) — 끝선은 .frame--closed 띠만 그린다
const HINGE_X = 12; // 표지가 열리는 축 = 표지 홈 자리(장 왼쪽에서, px) — scss .pg--cover::before 와 같게
const MOBILE_SQ = 6; // 모바일 판지가 쪽보다 큰 만큼(px) — 좁은 화면이라 조금 작게
const M_OBJ = 104; // 모바일: 화면 아래 물건 줄이 보이는 높이(px) — 물건은 아래 끝에 걸쳐 놓인다
const SHORT_ROW = 52; // 모바일 키 작은 폰: 탐색줄 대신 물건을 작게 놓는 줄 높이(px)
const LOW_MAX = 500; // 이 높이 이하로 납작한 가로 화면 = 옆으로 눕힌 휴대폰
const M_TABS = 50; // 모바일: 책 아래 가장자리에 붙인 갈피 탭이 내려오는 자리(px) — scss --m-tabs 와 같게

// 모바일 쪽 = 원래 쪽(i)의 몇 번째 조각(part). 한 쪽에 다 담기지 않는 글 쪽은 이어지는 쪽으로 나눈다
type MPage = { i: number; part: number };
const expandPages = (pages: BookPage[], parts: Record<number, number>): MPage[] => {
    const out: MPage[] = [];
    for (let i = 0; i < pages.length; i++) {
        const n = Math.max(1, parts[i] ?? 1);
        out.push({ i, part: 0 });
        // 작업 설명이 길면 대표 그림·기술 쪽을 먼저 보이고 나머지 글을 잇는다(데스크톱 buildPages 와 같은 차례)
        const rest = i;
        if (n > 1 && pages[i].kind === "workLeft" && pages[i + 1]?.kind === "workRight") out.push({ i: ++i, part: 0 });
        for (let part = 1; part < n; part++) out.push({ i: rest, part });
    }
    return out;
};
// 다른 쪽 목록에서 같은 쪽 찾기(이름으로). 이어지는 글 쪽이 없는 목록이면 그 글의 첫 쪽으로
const pageIndexLike = (list: BookPage[], page?: BookPage) => {
    if (!page) return 0;
    const same = list.findIndex((p) => p.key === page.key);
    if (same >= 0) return same;
    return Math.max(0, list.findIndex((p) => p.workId === page.workId && p.kind === page.kind && !p.part));
};
// 갈피 탭 길이를 탭마다 조금씩 다르게 — 손으로 붙인 듯(같은 탭은 늘 같은 값)
const tabJitter = (n: number) => [0, 2, -1, 1, -2, 1, 0, -1][n % 8];

interface BookProps {
    // 처음 펼칠 주소 (/, /profile, /works, /works/<id>)
    initialRoute: string;
    // 빌드 때 넣은 처음 데이터(저장소 JSON) — 이것으로 HTML 에 책 내용을 미리 그리고, 브라우저에서 Firestore 로 새로 고친다
    initialProfile?: ProfileDTO | null;
    initialWorks?: WorkData[];
    // 없는 주소로 들어왔을 때(404): 덮인 책 위에 「찾는 쪽이 없어요」 쪽지를 붙인다
    notFound?: boolean;
}

// Next 페이지 라우터 상태를 유지한 채 주소만 바꾼다(책을 다시 그리지 않기 위해). 언어 접두어(/en·/ja)도 함께 맞춘다.
// 끝의 / 는 책 안 링크·canonical·사이트맵과 같게 붙인다(호스팅이 / 붙은 주소로 내준다 — 들어온 주소를 그대로 둔다)
// page = 지금 펼친 쪽 번호 — 한 작업이 여러 쪽이어도 뒤로 가기로 보던 쪽에 돌아오게 기록에 함께 적는다.
// push = 새 기록을 남긴다(뒤로 가기로 여기 오기 전 쪽에 돌아온다)
const syncUrl = (route: string, lang: Language, page?: number, push?: boolean) => {
    if (typeof window === "undefined") return;
    const target = hrefOfRoute(route, lang);
    const same = window.location.pathname + window.location.hash === target;
    const state = window.history.state || {};
    if (same && (page === undefined || state.bookPage === page)) return;
    const m = route.match(/^\/works\/(.+)$/);
    const url = m ? `${withLang("/works/[id]", lang)}?id=${m[1]}` : target;
    const next = same ? { ...state, bookPage: page } : { ...state, url, as: target, bookPage: page };
    if (push && !same) window.history.pushState(next, "", target);
    else window.history.replaceState(next, "", target);
};

// 색인 탭 글: 이름 한 줄(넘치면 … ) + 아래 작게 기간. 작업물이 많아 탭이 촘촘히 겹치면(보이는 높이 24px 미만) 이름만
const TabLabel = ({ tab, compact }: { tab: { label: string; sub?: string }; compact?: boolean }) => (
    <>
        <span className={cn("tab__title")} title={tab.label}>
            {tab.label}
        </span>
        {tab.sub && !compact && <span className={cn("tab__sub")}>{tab.sub}</span>}
    </>
);

// 두 데이터가 같은지(키 순서는 무시) — Firestore 에서 받은 값이 처음 데이터와 같으면 상태를 바꾸지 않아 다시 그리지 않는다
const sameData = (a: unknown, b: unknown): boolean => {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a as object);
    const kb = Object.keys(b as object);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => sameData((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
};

const Book = ({ initialRoute, notFound = false, initialProfile = null, initialWorks = [] }: BookProps) => {
    useDarkMode();
    const language = useRecoilValue(languageState);
    // 언어별 줄바꿈 규칙(일본어 구 단위 등)과 읽기 도구가 알맞게 동작하도록 문서 언어를 맞춘다
    const htmlLang = language === "jp" ? "ja" : language;
    useEffect(() => {
        document.documentElement.lang = htmlLang;
    }, [htmlLang]);
    const [profile, setProfile] = useState<ProfileDTO | null>(initialProfile);
    const [works, setWorks] = useState<WorkData[]>(initialWorks);
    const [isMobile, setIsMobile] = useState(false);
    const [scale, setScale] = useState(1);
    const [mobileSize, setMobileSize] = useState({ w: 360, h: 640 });
    // 펼침면(데스크톱) 또는 쪽(모바일) 번호. from = 넘기기 시작한 자리
    const [pos, setPos] = useState({ cur: 0, from: 0 });
    const [card, setCard] = useState<DeskCard | null>(null); // 책상 물건 카드
    const [reading, setReading] = useState(false); // 안경 → 크게 보기
    const [low, setLow] = useState(false); // 옆으로 눕힌 휴대폰처럼 납작한 화면
    const [view, setView] = useState({ w: 1440, h: 900 }); // 데스크톱 책 위치 계산용 화면 크기
    const [shiftX, setShiftX] = useState(0); // 왼쪽 물건 자리만큼 책을 오른쪽으로
    const [ringNear, setRingNear] = useState(false); // 펼친 책 옆에 열쇠고리 자리가 없어 덮인 책 옆에 두는지
    const [roomy, setRoomy] = useState(true); // 책상에 물건을 다 펼칠 자리가 있는지
    const uiScale = useRef(1); // 머리글·넘김 줄 배율(크게 보기와 상관없이 늘 평소 책 배율)
    const [objScale, setObjScale] = useState(1); // 여백에 맞춘 안경·만년필 크기
    const [lampK, setLampK] = useState(1); // 다크 모드 빛 타원 배율 — 크게 보기로 책이 커진 만큼 빛도 키운다
    const [mobileRow, setMobileRow] = useState({ top: 52, row: 0, tabs: true, short: false }); // 모바일: 쪽 위치·아래 물건 줄 높이·갈피 탭 자리·키 작은 폰
    const placed = useRef(false);
    const stageRef = useRef<HTMLDivElement>(null);
    // 손으로 끄는 중인 장(p = 넘긴 정도 0~1)
    const grab = useRef<{ x: number; y: number; t: number; dir: 1 | -1 | 0; moved: boolean; p: number } | null>(null);
    const [drag, setDrag] = useState<{ leaf: number; angle: number } | null>(null);
    const [peek, setPeek] = useState<"next" | "prev" | null>(null);
    // 가장자리에서 마우스가 막 벗어난 동안 — 열릴 때와 같은 빠르기로 내려앉게 한다(숨쉬기 곡선 1.5초를 타지 않게)
    const [unpeek, setUnpeek] = useState(false);
    const prevPeek = useRef(peek);
    useEffect(() => {
        const was = prevPeek.current;
        prevPeek.current = peek;
        if (!was || peek) return setUnpeek(false);
        setUnpeek(true);
        const t = setTimeout(() => setUnpeek(false), 600);
        return () => clearTimeout(t);
    }, [peek]);
    // 넘김 안내: 한동안 손대지 않으면 지금 장 귀퉁이를 한 번 들었다 내려놓는다(넘길 수 있다는 표시) — 두 번 넘기고 나면 그만
    const [nudge, setNudge] = useState(false);
    // 숨쉬기로 들렸던 적이 있는지(내려앉는 빠르기를 고를 때)
    const nudgeSeen = useRef(false);
    if (nudge) nudgeSeen.current = true;
    const turns = useRef(0);

    // 처음 드러내는 단계(아래 「처음 열 때」): hide 감춤 → in 떠오름 → done
    const [boot, setBoot] = useState<"hide" | "in" | "done">("hide");

    // 최신 내용은 Firestore 에서 — 처음 데이터와 다를 때만 바꾼다. 못 읽으면 처음 데이터를 그대로 둔다.
    // 읽는 데 쓰는 코드가 커서 첫 화면 묶음에 넣지 않고, 책이 다 드러난 뒤에 받는다(첫 화면이 쓸 글꼴·그림과 회선을 나누지 않게)
    useEffect(() => {
        if (boot !== "done") return;
        import("libs/firestore")
            .then(({ fetchProfile, fetchWork }) => {
                fetchProfile()
                    .then((p) => setProfile((prev) => (sameData(prev, p) ? prev : p)))
                    .catch(() => undefined);
                fetchWork()
                    .then((w) => setWorks((prev) => (sameData(prev, w.data) ? prev : w.data)))
                    .catch(() => undefined);
            })
            .catch(() => undefined);
    }, [boot]);

    // 화면 크기 → 데스크톱 배율 / 모바일 쪽 크기
    // 그리기 전에 맞춘다 — 그린 뒤에 맞추면 크게 보기를 끌 때 큰 배율로 한 번 그려졌다 줄어 화면이 반짝였다
    // 다가가 영상을 보는 동안은 크기를 바꾸지 않는다 — 영상 전체화면·기기 회전도 창 크기 변화라, 확대가 풀리며 영상이 닫혔다
    const holdSize = useRef(false);
    useBeforePaint(() => {
        const onResize = () => {
            if (holdSize.current) return;
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            setView((p) => (p.w === vw && p.h === vh ? p : { w: vw, h: vh }));
            const mobile = isMobileView();
            setIsMobile(mobile);
            const flat = vw > vh && vh <= LOW_MAX;
            setLow(flat);
            if (mobile && flat) {
                // 눕힌 폰: 높이에 맞춰 줄이면 쪽이 납작해지고 글씨가 작아진다 —
                // 책의 원래 비율(PW:PH)로 두고 책상을 위아래로 스크롤한다(높이는 아래 deskH)
                const w = Math.min(vw - 32, 460);
                const h = Math.round((w * PH) / PW);
                setMobileSize((p) => (p.w === w && p.h === h ? p : { w, h }));
                setMobileRow({ top: 52, row: M_OBJ, tabs: true, short: false });
                setLampK(1);
                return;
            }
            if (mobile) {
                // 쪽은 세로로 넉넉히(가로:세로 최대 1:1.75) 두고, 아래에 물건 자리(최대 130px)를 남긴다.
                // 자리가 모자라면 쪽을 화면 높이만큼 키운다.
                // 크게 보기도 쪽 크기는 그대로다 — 종이를 키우면 글이 다시 흘러 쪽 수·구성이 달라졌다. 책째 확대만 한다(아래 mZoom)
                const w = Math.min(vw - 32, 460); // 판지·왼쪽 넘긴 쪽 조각 자리만 남긴다
                const full = vh - 128;
                // 책 아래 가장자리 갈피 탭 자리(M_TABS)도 남긴다 — 물건 줄은 그 아래
                // 쪽 넘김 줄을 없앴으니(2026-12-22) 머리글(52) 아래부터 물건 줄(M_OBJ) 위까지를 책·갈피가 쓴다
                const room = vh - 52 - M_OBJ;
                const tallPage = Math.round(w * 1.75); // 글이 많은 쪽도 담기게 세로로 넉넉히
                // 높이가 넉넉한 폰은 쪽을 조금 줄여서라도 책 위에 당김줄 손잡이 자리(CORD_TOP)를 남긴다
                const cordRoom = tallPage <= room - 54 ? (CORD_TOP - 52) * 2 : 8;
                const ideal = Math.min(tallPage, room - M_TABS - cordRoom);
                const fits = ideal >= w * 1.2;
                // 물건 줄이 들어가지 않는 작은 폰에서도 갈피 탭 자리는 남긴다
                // 크게 보기에서도 갈피 탭은 남긴다 — 지금 어느 쪽인지 보이게
                const tabs = true;
                // 키 작은 폰: 앞 쪽·다음 쪽 글자를 빼고(밀기·가장자리·왼쪽 조각·갈피로 넘긴다) 쪽 번호만 맨 아래 작게,
                // 그 자리(탐색줄 높이 중 SHORT_ROW)에 물건을 작게 놓는다 — 쪽 크기는 그대로
                const short = !fits && tabs;
                const row = fits ? M_OBJ : short ? SHORT_ROW : 0;
                const h = fits ? ideal : full - (tabs ? M_TABS : 0);
                setMobileSize((p) => (p.w === w && p.h === h ? p : { w, h })); // 같으면 그대로 — 크게 보기를 켤 때 쪽을 다시 재지 않는다
                // 남는 높이는 머리글과 물건 줄 사이 가운데로 나눠 책을 내린다(갈피 아래에 빈 띠가 남지 않게)
                const top = fits
                    ? 52 + Math.max(0, (room - h - M_TABS) / 2)
                    : 52 + Math.max(0, (full - h - row - (tabs ? M_TABS : 0)) / 2);
                setMobileRow({ top, row, tabs, short });
                setLampK(1);
                return;
            }
            const span = PW * 2 + TAB_W * 2; // 양쪽 색인 탭까지 포함한 책 폭
            // 책은 늘 가운데. 양옆에 물건 자리가 남으면 물건을 다 펼치고, 모자라면 쪽지만 살짝 보이게
            // 양옆에 물건 놓을 여백(150px)을 남기도록 책을 조금 줄이되, 글이 작아지지 않게 0.85배까지만
            // 큰 화면에서도 책과 양옆 물건 자리(DESK_SIDE)를 한 장면으로 보고 그 비율대로 키운다 —
            // 책만 1.15배에서 멈추면 큰 화면에선 물건이 책에서 멀고 작아 보였다(2026-12-22)
            // 세로로 긴 태블릿(아이패드 세로 등)은 물건을 책 위아래에 두므로 양옆 여백 없이 폭을 거의 다 쓴다
            const tall = vw / vh <= 0.8;
            // 눕힌 폰은 위아래 줄을 좁혀 책을 키우고, 물건은 양옆 여백(84px 이상) 안에만 놓는다(scss .desk--low)
            const next = flat ? Math.min((vh - 84) / PH, (vw - 168) / span) : Math.min(
                (vh - 150) / PH,
                tall ? (vw - 24) / span : Math.max(0.85, Math.min((vw - 300) / span, vw / (span + DESK_SIDE * 2))),
                tall ? (vw - 24) / span : (vw - 64) / (span + 40),
            );
            uiScale.current = Math.max(1, next);
            if (reading) {
                // 크게 보기: 물건 자리 없이 화면에 꽉 차게. 빛 타원도 책이 커진 만큼 키운다
                // 세로 태블릿은 이미 폭을 다 쓰고 있어, 여백 차이로 오히려 작아지지 않게 한다
                const big = Math.max(next, Math.min((vw - 60) / span, (vh - 110) / PH, 1.5));
                setScale(big);
                setLampK(big / next);
                setShiftX(0);
                return;
            }
            setScale(next);
            setLampK(1);
            setShiftX(0);
            const gutter = (vw - span * next) / 2;
            setRoomy(gutter >= DESK_GUTTER);
            setRingNear(!tall && gutter < RING_ROOM * next); // 세로 태블릿은 책 위에 따로 놓는다
            // 안경·만년필은 치우지 않고 여백에 맞춰 작게 놓는다
            setObjScale(Math.max(0.85, Math.min(1, (gutter - 16) / 200)));
        };
        onResize();
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, [reading]);

    // 데스크톱: 작업 설명이 몇 쪽에 걸치는지(잰 값, 작업 id → 쪽 수). 넘치면 이어지는 쪽을 끼운다(모바일은 아래 flowParts 로 따로 나눈다)
    const [deskParts, setDeskParts] = useState<Record<string, number>>({});
    const pages: BookPage[] = useMemo(() => buildPages(works, isMobile ? undefined : deskParts, isMobile), [works, isMobile, deskParts]);
    const pagesRef = useRef(pages);
    const spreadCount = Math.floor((pages.length + 1) / 2); // 데스크톱 펼침면 수
    // 모바일: 글 쪽마다 몇 조각으로 나눌지(잰 값), 조금만 넘쳐 간격을 좁혀 한 쪽에 담는 쪽
    const [flowParts, setFlowParts] = useState<Record<number, number>>({});
    const [tight, setTight] = useState<Record<number, boolean>>({});
    // 데스크톱에서는 쓰지 않는다(펼침면은 원래 쪽 그대로) — 모바일 ↔ 데스크톱 전환 때 자리를 잇는 데만 쓴다
    const mpages = useMemo(() => expandPages(pages, flowParts), [pages, flowParts]);
    const mpagesRef = useRef(mpages);
    mpagesRef.current = mpages;
    // 원래 쪽 → 모바일 쪽(첫 조각)
    const mIndexOf = useCallback((p: number) => Math.max(0, mpages.findIndex((m) => m.i === p)), [mpages]);
    const last = isMobile ? mpages.length - 1 : spreadCount - 1;

    // 처음 펼친 자리·주소. 그 펼침면에 머무는 동안은 들어온 주소를 그대로 둔다
    // (예: /profile 로 들어오면 차례·소개 펼침이지만 주소는 /profile 유지)
    const landing = useRef<{ at: number; route: string; key?: string } | null>(null);

    // 데스크톱 ↔ 모바일 전환 시 같은 쪽 유지(아래 효과). 처음 펼칠 때 쓴 화면 종류도 여기 적는다
    const prevMobile = useRef(isMobile);

    // 데이터가 오면 주소에 맞는 쪽으로 한 번 펼친다(넘김 연출 없이)
    useEffect(() => {
        if (placed.current || works.length === 0) return;
        // 처음 데이터가 빌드 때 들어와 첫 효과에서 바로 펼치게 되었다 — 화면 크기를 재어 모바일 여부가
        // 상태에 반영된 뒤에 펼친다(아직 데스크톱 값이면 펼침면 번호로 잡혀 모바일에서 한 쪽 앞이 열렸다)
        if (isMobileView() !== isMobile) return;
        placed.current = true;
        prevMobile.current = isMobile; // 이 화면 종류로 펼쳤으니 아래 전환 효과가 다시 바꾸지 않게
        const p = Math.max(0, pageOfRoute(pages, initialRoute + window.location.hash));
        const at = isMobile ? mIndexOf(p) : spreadOfPage(p);
        // 여러 작업이 한 쪽에 모인 대학 시절 작업은 쪽 주소가 첫 작업 것이라, 들어온 주소를 그대로 둔다
        const route = pages[p].alias?.includes(initialRoute) ? initialRoute : pages[p].route;
        landing.current = { at, route, key: pages[p].key };
        setPos({ cur: at, from: at });
    }, [pages, works.length, initialRoute, isMobile, mIndexOf]);

    // 예비 글꼴(책 글꼴에 없는 글자만, libs/bookFonts)은 책 글꼴이 다 온 뒤에 잇는다 — 먼저 이어 두면 받는 동안 브라우저가 조각까지 함께 받는다.
    // 목록만 72KB 라 책이 다 드러난 뒤로 미룬다(책 글꼴이 쓰는 글자를 모두 담고 있어 보통은 쓸 일이 없다)
    const [moreFonts, setMoreFonts] = useState(false);
    useEffect(() => {
        if (boot !== "done" || language === Language.jp || !document.fonts?.load) return; // 일본어는 기기 글꼴
        let alive = true;
        Promise.all([
            document.fonts.load(`400 16px "${BOOK_SANS}"`),
            document.fonts.load(`300 16px "${BOOK_SERIF}"`),
            document.fonts.load(`400 16px "${BOOK_SERIF}"`),
        ])
            .catch(() => undefined) // 못 받았으면 예비 글꼴이 대신한다
            .then(loadMoreFonts)
            .then(() => alive && setMoreFonts(true))
            .catch(() => undefined); // 예비 글꼴도 없으면 기기 글꼴로 보인다
        return () => {
            alive = false;
        };
    }, [language, boot]);

    // 처음 열 때: 크기를 재고·데이터가 와서 주소의 쪽으로 펼치고·글꼴이 준비될 때까지 책·물건을 감췄다가 한 번에 드러낸다
    // (그 전엔 잰 값 없이 그려 책·물건이 엉뚱한 자리에 있다가 튀어 흩어져 보였다). 데이터가 늦으면 2.5초 뒤엔 그냥 보인다
    const season = useSeason();
    const [calm, setCalm] = useState(false);
    useEffect(() => setCalm(!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches), []);
    useEffect(() => {
        if (boot !== "hide") return;
        let alive = true;
        const show = () => alive && setBoot("in");
        const late = window.setTimeout(show, 2500);
        // 처음 데이터는 빌드 때 들어오지만, 화면 종류(모바일 여부)가 상태에 반영돼 주소의 쪽으로 펼친 뒤에 드러낸다
        if (works.length > 0 && isMobileView() === isMobile)
            Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 800))]).then(() =>
                // 모바일은 글 쪽 나눔을 80ms 뒤에 재서 자리를 다시 잡으므로 조금 더 기다린다
                window.setTimeout(() => requestAnimationFrame(show), 160),
            );
        return () => {
            alive = false;
            window.clearTimeout(late);
        };
    }, [boot, works.length, isMobile]);
    useEffect(() => {
        if (boot !== "in") return;
        const t = window.setTimeout(() => setBoot("done"), 1400);
        return () => window.clearTimeout(t);
    }, [boot]);

    useEffect(() => {
        if (prevMobile.current === isMobile) return;
        prevMobile.current = isMobile;
        // 데스크톱은 이어지는 글 쪽이 끼어 있어 쪽 번호가 다르다 — 보던 쪽을 이름(key)으로 찾아 잇는다
        const old = pagesRef.current;
        setPos(({ cur }) => {
            const list = mpagesRef.current;
            const oldIdx = isMobile ? Math.max(0, cur * 2 - 1) : list[cur]?.i ?? cur;
            const p = pageIndexLike(pages, old[oldIdx]);
            const at = isMobile ? Math.max(0, list.findIndex((m) => m.i === p)) : spreadOfPage(p);
            return { cur: at, from: at };
        });
    }, [isMobile, pages]);
    useEffect(() => {
        pagesRef.current = pages;
    }, [pages]);

    const goTo = useCallback(
        (k: number) =>
            setPos(({ cur }) => {
                const next = Math.max(0, Math.min(last, k));
                return next === cur ? { cur, from: cur } : { cur: next, from: cur };
            }),
        [last],
    );
    // 더 넘길 쪽이 없는데 넘기려 하면(표지에서 앞으로·끝에서 뒤로) 책이 그쪽으로 덜그럭하고 제자리로 온다
    const rattling = useRef<Animation | null>(null);
    const rattle = useCallback(
        (dir: 1 | -1) => {
            const stage = stageRef.current;
            // 모바일은 판지·쪽 두께가 무대 밖에 따로 있어 그 묶음째 움직인다
            const el = isMobile ? stage?.parentElement : stage;
            if (!el?.animate || calm) return;
            const at = (x: number, y: number, deg: number) => ({ translate: `${x * dir}px ${y}px`, rotate: `${deg * dir}deg` });
            rattling.current?.cancel();
            rattling.current = el.animate(
                [at(0, 0, 0), at(7, -3, 0.8), at(-4, 0, -0.45), at(3, -1, 0.3), at(-1, 0, -0.1), at(0, 0, 0)],
                { duration: 440, easing: "ease-out" },
            );
        },
        [isMobile, calm],
    );
    // 한 장 넘기기 — 끝이면 덜그럭
    const turn = useCallback(
        (dir: 1 | -1) => {
            const to = pos.cur + dir;
            if (to >= 0 && to <= last) goTo(to);
            else if (pos.cur === pos.from) rattle(dir); // 아직 넘어가는 중이면 겹치지 않게
        },
        [goTo, last, pos.cur, pos.from, rattle],
    );
    // 쪽 번호로 이동 (차례·탭·링크)
    const goPage = useCallback(
        (p: number) => goTo(isMobile ? mIndexOf(p) : spreadOfPage(p)),
        [goTo, isMobile, mIndexOf],
    );

    // 실제로 쪽이 바뀐 횟수만 센다(개발 모드에서 효과가 두 번 돌아도 늘지 않게)
    const lastCur = useRef<number | null>(null);
    useEffect(() => {
        if (lastCur.current !== null && lastCur.current !== pos.cur) turns.current += 1;
        lastCur.current = pos.cur;
    }, [pos.cur]);

    // 지금 보이는 쪽들(원래 쪽 번호)
    const visiblePages = isMobile
        ? [mpages[pos.cur]?.i ?? pos.cur]
        : [pos.cur * 2 - 1, pos.cur * 2].filter((i) => i >= 0 && i < pages.length);
    const mainPage = pages[visiblePages[0]] ?? pages[0];
    const mainIndex = visiblePages[0] ?? 0;

    // 뒤로·앞으로 가기: 책을 다시 그리지 않고 그 기록의 쪽으로 넘긴다. 라우터가 쪽을 새로 부르지 않게 막는다
    const popping = useRef(false);
    const router = useRouter();
    useEffect(() => {
        if (notFound) return;
        router.beforePopState(() => false);
        const onPop = () => {
            const saved = window.history.state?.bookPage;
            const p = typeof saved === "number" && pages[saved] ? saved : pageOfRoute(pages, stripLang(window.location.pathname) + window.location.hash);
            if (p < 0) return;
            const at = isMobile ? mIndexOf(p) : spreadOfPage(p);
            popping.current = at !== lastCur.current; // 같은 쪽이면 넘길 것이 없다
            setZoom(null);
            setCard(null);
            setReading(false);
            goTo(at);
        };
        window.addEventListener("popstate", onPop);
        return () => {
            window.removeEventListener("popstate", onPop);
            router.beforePopState(() => true);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pages, goTo, isMobile, mIndexOf, notFound]);

    // 주소·제목 동기화
    useEffect(() => {
        if (!placed.current || !mainPage) return;
        const land = landing.current;
        if (land && pos.cur !== land.at && pos.from === pos.cur) return; // 첫 펼침이 아직 그려지기 전
        if (land && pos.cur === land.at) {
            // 404: 표지에 머무는 동안은 잘못 들어온 주소를 그대로 둔다(주소를 확인·복사할 수 있게)
            if (!notFound) syncUrl(land.route, language);
            return; // 제목도 그 주소의 것(SeoHead 가 언어별로 그린다)을 그대로 둔다
        } else {
            landing.current = null;
            // 표지를 떠날 때와 차례·탭으로 건너뛸 때만 기록을 남긴다 — 한 장씩 넘길 때마다 남기면 나가려고 수십 번 눌러야 한다
            const jumped = pos.from !== pos.cur && (pos.from === 0 || Math.abs(pos.cur - pos.from) > 1);
            syncUrl(mainPage.route, language, mainIndex, jumped && !popping.current);
            popping.current = false;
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
                      : mainPage.kind === "early"
                      ? "early"
                      : "about",
                  language,
              );
        // 표지는 「이름 — 포트폴리오」, 나머지는 지금 쪽이 앞에 오게(탭이 좁아도 구분되도록)
        document.title =
            mainPage.kind === "cover" || mainPage.kind === "back"
                ? `${name} — ${t("docPortfolio", language)}`
                : `${section} — ${name}`;
    }, [mainPage, language, pos, notFound]);

    // ---------- 도판 가까이 보기(카메라 확대) ----------
    // 덧씌우는 창 없이 책상째(책·물건) 도판 쪽으로 다가간다. 머리글·넘김 줄은 잠시 숨기고,
    // 누르거나 Esc 면 원래대로, ← → 는 지금 펼친 면의 다른 도판으로 옮겨 간다
    const camRef = useRef<HTMLDivElement>(null);
    const [zoom, setZoom] = useState<{ n: number; items: { el: HTMLElement; r: DOMRect }[]; tf: string } | null>(null);
    const film = zoom?.items[zoom.n]?.el.dataset.film; // 다가간 도판에 영상이 있으면 그 자리에서 재생
    useBeforePaint(() => {
        if (!film) return;
        holdSize.current = true;
        return () => {
            holdSize.current = false;
            window.dispatchEvent(new Event("resize")); // 보는 동안 바뀐 크기는 닫을 때 맞춘다
        };
    }, [film]);
    const camTransform = useCallback(
        (r: DOMRect) => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            // 눕힌 폰은 도판이 화면보다 커서, 키우는 대신 한 화면에 다 들어오게 맞춘다
            const s = isMobile && low ? Math.min(4, (vw * 0.94) / r.width, (vh * 0.86) / r.height) : Math.max(
                1.15,
                Math.min(4, Math.min((vw * (isMobile ? 0.94 : 0.62)) / r.width, (vh * (isMobile ? 0.7 : 0.6)) / r.height)),
            );
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const tx = vw / 2 - s * cx;
            // 눕힌 폰은 책상이 스크롤된 만큼 기준점이 위로 올라가 있다(다른 화면은 0)
            const sy = window.scrollY;
            const ty = vh / 2 - (isMobile ? (low ? 0 : 10) : 20) + sy - s * (cy + sy);
            return `translate(${tx}px, ${ty}px) scale(${s})`;
        },
        [isMobile, low],
    );
    const zoomTo = useCallback(
        (el: HTMLElement) => {
            const stage = stageRef.current;
            if (!stage) return;
            // 이미 가까이 보는 중(키보드 Enter 등)이면 원래대로 — 확대된 좌표로 다시 재면 카메라가 엉뚱한 곳으로 간다
            if (zoom) {
                setZoom(null);
                return;
            }
            // 지금 보이는 도판만(넘긴 장 뒷면에 가려진 것은 빼고) — 확대 전 자리를 적어 둔다.
            // 누른 도판은 가운데가 쪽 밖(스크롤)이라도 넣는다
            const items = Array.from(stage.querySelectorAll<HTMLElement>("[data-zoom]"))
                .map((x) => ({ el: x, r: screenRect(x) }))
                .filter(({ el: x, r }) => {
                    if (x === el) return true;
                    if (r.width < 20 || r.height < 20) return false;
                    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                    return !!hit && x.contains(hit);
                })
                // 읽는 순서: 위아래로 쌓인 도판(가로로 겹침)은 위부터, 나란한 도판은 왼쪽부터
                .sort((a, b) =>
                    a.r.left < b.r.right && b.r.left < a.r.right ? a.r.top - b.r.top : a.r.left - b.r.left,
                );
            const n = items.findIndex((x) => x.el === el);
            if (n < 0) return;
            setPeek(null);
            setZoom({ n, items, tf: camTransform(items[n].r) });
        },
        [camTransform, zoom],
    );
    const zoomStep = (dir: 1 | -1) =>
        setZoom((z) => {
            if (!z) return z;
            const n = Math.max(0, Math.min(z.items.length - 1, z.n + dir));
            return n === z.n ? z : { ...z, n, tf: camTransform(z.items[n].r) };
        });
    // 화면 크기가 바뀌거나 쪽이 넘어가면 원래대로
    useEffect(() => {
        setZoom(null);
    }, [view, pos.cur, isMobile]);

    // 옆으로 눕힌 폰은 책상째 위아래로 스크롤한다. 쪽을 넘기면 새 쪽의 첫 줄부터 보이게 위로 올린다
    const scrolls = isMobile && low && !notFound;
    useEffect(() => {
        if (scrolls && window.scrollY > 0) window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    }, [scrolls, pos.cur, calm]);

    // 넘김 안내 — 쪽에 머무는 동안 귀퉁이가 천천히 들렸다 내려가기를 두 번 한다(숨쉬기).
    // 끝 쪽·가까이 보기·카드·크게 보기·끄는 중엔 하지 않는다. 가장자리에 올리면(peek) 더 크게 열린다
    useEffect(() => {
        if (pos.cur >= last || zoom || card || reading || drag) return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        // 모바일은 한 번만(처음 넘기기 전, 들었다 내려놓기 1회) — 들린 동안 쪽 안 스크롤이 먹지 않을 수 있다(3D 로 놓임)
        if (isMobile) {
            if (turns.current >= 1) return;
            const up = window.setTimeout(() => setNudge(true), 1600);
            const down = window.setTimeout(() => setNudge(false), 1600 + 1600);
            return () => {
                window.clearTimeout(up);
                window.clearTimeout(down);
                setNudge(false);
            };
        }
        // PC 는 두 번 넘기면 넘기는 법을 안 것으로 보고 멈춘다(읽는 동안 옆에서 계속 들썩이지 않게)
        if (turns.current >= 2) return;
        // 한 쪽에 머무는 동안 두 번만 — 열었다(1.4초 머묾) 닫고, 여유를 둔 뒤 한 번 더
        const plan: [number, boolean][] = [
            [2000, true],
            [3400, false],
            [6400, true],
            [7800, false],
        ];
        const ids = plan.map(([at, on]) => window.setTimeout(() => setNudge(on), at));
        return () => {
            ids.forEach((id) => window.clearTimeout(id));
            setNudge(false);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pos.cur, last, zoom, card, reading, !!drag, isMobile]);

    const deskDown = useRef(false);
    const deskOverlay = useRef(false);
    const cardTap = useRef(false); // 카드가 열린 채 카드·물건 밖을 손가락으로 눌렀는지 — 그 누름은 카드만 닫는다
    // 빈 책상: 책상·카메라 층 자체, 또는 모바일 물건 줄의 물건 사이 빈 곳(물건 줄 상자 자체가 눌린 경우)
    const isDeskTarget = (target: EventTarget, desk: EventTarget) =>
        target === desk || target === camRef.current || (target as Element).classList?.contains(cn("objs--mobile"));
    // 키보드 ← →, Esc: 열린 것(커피챗·크게 보기)만 닫는다 — 책까지 덮으면 읽던 자리를 잃었다(덮기는 이름·빈 책상)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            // Alt+← (뒤로 가기) 같은 브라우저 단축키는 건드리지 않는다
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            if (zoom) {
                if (e.key === "Escape") setZoom(null);
                if (e.key === "ArrowRight") zoomStep(1);
                if (e.key === "ArrowLeft") zoomStep(-1);
                return;
            }
            if (e.key === "Escape") {
                if (card || reading) {
                    setCard(null);
                    setReading(false);
                }
                return;
            }
            const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            // 누르고 있어 끝까지 넘어온 것이면 덜그럭하지 않는다
            if (dir && e.repeat) goTo(pos.cur + dir);
            else if (dir) turn(dir);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [goTo, turn, pos.cur, card, reading, zoom, camTransform]);

    // 넘김: 사이 장들을 차례로 빠르게 넘긴다
    const leafCount = isMobile ? mpages.length - 1 : spreadCount - 1;
    const { cur, from } = pos;
    const dist = Math.abs(cur - from) || 1;
    // 한 장은 천천히 들어 올렸다 내려놓듯, 여러 장은 촤르륵 빠르게
    // 모바일은 단순하게: 몇 장을 건너든 한 번에, 짧게
    // 기기에서 「동작 줄이기」를 켰으면 넘김 연출 없이 바로 바뀐다
    const step = isMobile || calm ? 0 : Math.min(0.12, 0.8 / dist);
    const dur = calm ? 0.01 : isMobile ? 0.5 : dist > 2 ? 0.5 : 0.95;
    // 다 넘어가면 「넘기는 중」을 푼다 — 풀지 않으면 멀리 건너뛴 뒤 사이의 장 수십 장이 다음에 넘길 때까지
    // 모두 그려진 채 남아, 이어서 크게 보기·다크 모드를 누르면 사파리가 메모리가 모자라 새로고침됐다
    useEffect(() => {
        if (cur === from) return;
        const id = window.setTimeout(
            () => setPos((p) => (p.cur === cur && p.from === from ? { cur, from: cur } : p)),
            (step * (dist - 1) + dur) * 1000 + 150,
        );
        return () => window.clearTimeout(id);
    }, [cur, from, step, dist, dur]);
    const turnOrder = (i: number) => {
        if (cur > from && i >= from && i < cur) return i - from;
        if (cur < from && i >= cur && i < from) return from - 1 - i;
        return -1;
    };
    // 표지 장(데스크톱): 홈(HINGE_X)을 축으로 돈다. 넘어간 정도(0~1)만큼 왼쪽으로 HINGE_X*2 옮겨
    // 다 넘어가면 장 왼쪽 끝이 책등에 맞는다(축이 장 끝이 아니라 홈이라서)
    const coverTurn = (i: number, angle: number) =>
        !isMobile && i === 0
            ? { transform: `translateX(${(-2 * HINGE_X * -angle) / 180}px) rotateY(${angle}deg)`, transformOrigin: `${HINGE_X}px 50%` }
            : { transform: `rotateY(${angle}deg)` };
    const leafStyle = (i: number) => {
        const flipped = i < cur;
        const k = turnOrder(i);
        const delay = k < 0 ? 0 : k * step;
        // 손으로 끄는 장: 손을 그대로 따라가고 맨 위에
        if (drag && drag.leaf === i)
            return { ...coverTurn(i, drag.angle), zIndex: 4 * leafCount, transition: "none" };
        // 가장자리에 마우스를 올리면 귀퉁이가 살짝 들린다
        const lift = !drag && (((peek === "next" || nudge) && i === cur) || (peek === "prev" && i === cur - 1));
        if (lift)
            return {
                // 숨쉬기도 가장자리에 올렸을 때만큼 연다(작게 열면 눈에 띄지 않는다) — 숨쉬기는 조금 천천히
                // 안쪽 쪽은 표지의 70% 만 든다 — 얇은 종이가 표지만큼 들리면 과해 보였다(2026-12-22)
                ...coverTurn(i, flipped ? (i === 0 ? -174 : -175.8) : (isMobile ? -14 : -20) * (i === 0 ? 1 : 0.7)),
                zIndex: flipped ? i + 1 : 2 * leafCount - i,
                // 내려앉을 땐 열릴 때보다 조금 더 천천히(급하게 닫혀 보이지 않게)
                transition: peek
                    ? "transform .3s cubic-bezier(.3,.08,.2,1)"
                    : unpeek
                      ? "transform .55s cubic-bezier(.35,.1,.25,1)"
                      : "transform .9s ease-in-out",
            };
        // 모바일에서 지금 펼친 장은 넘기지 않는 동안 3D 를 풀어 둔다 — 3D 로 놓인 장 안은
        // 모바일 브라우저(특히 iOS Safari)에서 손가락 스크롤이 먹지 않는다
        const settled = isMobile && i === cur && k < 0;
        return {
            ...(settled ? { transform: "none" } : coverTurn(i, flipped ? -180 : 0)),
            transformStyle: settled ? ("flat" as const) : undefined,
            zIndex: flipped ? i + 1 : 2 * leafCount - i,
            // 겹침 순서는 장이 한가운데(90°)를 지나는 순간에 바꾼다. 이 곡선은 시간의 30% 에 90° 를 지난다 —
            // 절반(50%)에 바꾸면 뒤로 넘길 때 장이 오른쪽 더미 밑에 숨었다가 툭 튀어나온다
            // 넘기지 않는 장(가장자리에서 살짝 들렸다 내려앉는 장 포함)은 짧게
            // 들렸던 장이 내려앉을 땐 서두르지 않게 — 가장자리에서 벗어난 직후는 조금 느긋하게, 숨쉬기는 열릴 때처럼 천천히
            transition: `transform ${
                k >= 0
                    ? `${dur}s cubic-bezier(.3,.08,.2,1)`
                    : unpeek
                      ? ".55s cubic-bezier(.35,.1,.25,1)"
                      : i === cur && nudgeSeen.current
                        ? ".9s ease-in-out"
                        : ".25s cubic-bezier(.3,.08,.2,1)"
            } ${delay}s, z-index 0s linear ${
                k < 0 ? 0 : delay + dur * TURN_CROSS
            }s`,
            // 넘어가는 동안 종이에 드리우는 그늘(scss 의 turn 애니메이션이 씀)
            ["--turn-dur" as string]: `${dur}s`,
            ["--turn-delay" as string]: `${delay}s`,
        };
    };
    // 왼쪽 쪽(바닥·테두리·책등): 표지를 넘길 땐 넘긴 장이 내려앉을 때, 덮을 땐 장이 일어설 때
    const opening = from === 0 && cur > 0;
    const closing = cur === 0 && from > 0;
    // 모바일: 표지가 넘어가는 동안만 쪽 무대 밖(판지 가장자리)도 보이게 — 끝나면 넘긴 장이 왼쪽 엿보는 쪽을 덮지 않게 다시 자른다
    const [coverTurning, setCoverTurning] = useState(false);
    useEffect(() => {
        if (!isMobile || !opening) return;
        setCoverTurning(true);
        const id = window.setTimeout(() => setCoverTurning(false), dur * 1000 + 80);
        // 다 넘어가기 전에 또 넘기면(opening 이 꺼지면) 타이머만 지우고 끝나 표지 상태가 굳었다 — 같이 푼다
        return () => {
            window.clearTimeout(id);
            setCoverTurning(false);
        };
    }, [isMobile, opening, dur]);
    // 쪽 두께(옆면 줄무늬) 폭 — 판지는 이것까지 감싼다
    const edgeL = Math.round(cur * 0.9);
    const edgeR = Math.round((last - cur) * 0.9);
    // 모바일: 쪽은 늘 가운데. 펼친 뒤에는 왼쪽 넘긴 쪽이 화면 밖까지 이어져 왼쪽 여백에 끝자락이 보인다
    // 쪽 옆면 줄무늬(2px 에 한 줄): 남은 쪽이 몇 장뿐이어도 한 줄은 보이게(끝 가까이에서 폭이 0 이 되어 판지만 보였다)
    const edgeW = (n: number) => (n <= 0 ? 0 : Math.max(2, Math.min(6, Math.round(n * 0.1))));
    const mEdgeL = edgeW(cur);
    const mEdgeR = cur === 0 ? 0 : edgeW(mpages.length - 1 - cur);
    const seasonOn = cur === 0 && !notFound; // 특별한 날의 눈·불빛은 표지에서만
    // 모바일 표지 모서리에 놓는 특별한 날 물건의 폭 — 쪽 폭에 맞춰 키우되(358 = 보통 폰), 낮은 폰에서는 소개 글에 닿지 않게 덜 키운다
    const toyW = Math.round(Math.min((season?.size ?? 260) * 0.38 * Math.max(1, mobileSize.w / 358), mobileSize.h * 0.23));
    const mStageLeft = Math.round((view.w - mobileSize.w) / 2);
    const mLeftPage = mStageLeft - mobileSize.w; // 넘긴 쪽(대부분 화면 밖)
    // 모바일 크게 보기: 쪽 나눔은 그대로 두고 책(판지·쪽·갈피)을 통째로 확대한다. 좌우는 쪽이 화면 끝 4px 까지,
    // 아래는 「크게 보기 끄기」 단추(64px) 위까지 — 남는 높이는 가운데로
    const mZoom = (() => {
        if (!isMobile || !reading) return undefined;
        const tabsH = mobileRow.tabs ? M_TABS : 0;
        // 눕힌 폰은 스크롤로 보니 폭에만 맞춘다
        const room = low ? Infinity : view.h - 52 - 64;
        const z = Math.max(1, Math.min(1.5, (view.w - 8) / mobileSize.w, room / (mobileSize.h + tabsH)));
        const top = 52 + (low ? 0 : Math.max(0, (room - (mobileSize.h + tabsH) * z) / 2));
        return {
            z,
            transform: `translateY(${Math.round(top - mobileRow.top)}px) scale(${z})`,
            transformOrigin: `50% ${Math.round(mobileRow.top)}px`,
        };
    })();
    // 경력 마지막 쪽(글이 이어지면 이어진 끝 쪽)에 열쇠고리를 얹는다
    const ringPage = mpages[cur];
    const ringHere = isMobile && !!ringPage && pages[ringPage.i]?.kind === "experience" && mpages[cur + 1]?.i !== ringPage.i;
    // 책이 머리말에 붙는 폰에서는 당김줄이 쪽 첫 줄을 가린다 — 표지에만 걸어 두고 펼치면 걷어 올린다
    const cordTucked = isMobile && !scrolls && cur > 0 && mobileRow.top < CORD_TOP;
    // 옆으로 눕힌 폰: 책상 전체 높이 = 머리글 + 책 + 갈피 + 물건 줄(크게 보기는 끄기 단추 자리 64)
    const deskH = Math.round(mobileRow.top + (mobileSize.h + M_TABS) * (mZoom?.z ?? 1) + (reading ? 64 : M_OBJ + 8));
    const leftSide = {
        opacity: cur === 0 ? 0 : 1,
        // 넘김 곡선이 앞쪽에서 빨라 55% 시점엔 장이 아직 떠 있다 → 거의 내려앉은 88% 에 나타나게
        // 모바일은 넘긴 쪽이 화면 밖이라 왼쪽에 엿보이는 조각뿐 — 펼칠 때 기다리면 표지 왼쪽 띠가 사라졌다 다시 생겨 보이니 바로 보인다
        transition: `opacity .12s linear ${cur === 0 ? dur * 0.15 : opening && !isMobile ? dur * 0.88 : 0}s`,
        pointerEvents: cur === 0 ? ("none" as const) : undefined, // 덮인 책의 빈 왼쪽은 마우스를 가로채지 않게
    };
    // 넘어가는 장: 방향마다 다른 이름이라 같은 장이 되돌아갈 때도 그늘이 다시 돈다
    // 여러 장을 촤르륵 넘길 땐 처음·마지막 장 사이의 장은 빈 종이로(깔끔하고 그릴 것도 줄어든다)
    // 모바일은 몇 장을 건너든 겹쳐서 한 번에 넘어가 앞뒤 몇 장만 보인다 — 사이의 장은 넘기는 중에도 그리지 않는다
    // (표지로 덮거나 갈피로 멀리 건너뛸 때 60장 가까이를 한꺼번에 그려 사파리가 새로고침됐다)
    const isFar = (i: number) =>
        i !== 0 && (isMobile || turnOrder(i) < 0) && drag?.leaf !== i && Math.abs(i - cur) > 2 && Math.abs(i - from) > 2;
    const leafClass = (i: number) => {
        const k = isFar(i) ? -1 : turnOrder(i);
        return cn(
            "leaf",
            i === 0 && !isMobile && "leaf--cover",
            k >= 0 && (cur > from ? "leaf--fwd" : "leaf--back"),
            // 넘어가거나 손으로 끄는 장 — 모바일은 흰 쪽 위에 흰 장이 들려 위·왼쪽 경계가 안 보여 테두리를 두른다(scss)
            (k >= 0 || drag?.leaf === i) && "leaf--moving",
            dist > 2 && k > 0 && k < dist - 1 && "leaf--blank",
            // 들린 장 아래로 드러나는 뒷 쪽은 종이색을 조금 진하게(들린 앞 장은 그대로)
            !drag && (peek === "next" || nudge) && i === cur + 1 && "leaf--underF",
            !drag && peek === "prev" && i === cur - 2 && "leaf--underB",
            // 지금 펼친 곳·떠나온 곳에서 세 장 넘게 떨어져 있고 넘기는 중도 아닌 장은 그리지 않는다(사파리 메모리)
            isFar(i) && "leaf--far",
            isMobile && i === cur && turnOrder(i) < 0 && drag?.leaf !== i && "leaf--still",
        );
    };
    // 화면 근처의 장만 그림을 그린다(그림을 한꺼번에 받지 않도록) — 지금 쪽과 앞뒤 두 쪽, 그리고 넘기기 직전 펼침면.
    // 앞뒤 한 쪽만이면 넘어가는 장의 뒷면·그 아래 쪽(두 쪽 거리)이 빈 채로 넘어오고, 떠나는 쪽 그림도 넘기는 도중에 빠졌다
    const fromPages = isMobile
        ? [mpages[pos.from]?.i ?? pos.from]
        : [pos.from * 2 - 1, pos.from * 2];
    const near = (pageIndex: number) =>
        [...visiblePages, ...fromPages].some((v) => Math.abs(v - pageIndex) <= 2);

    // 색인 탭: 차례·작업물·연락이 시작하는 펼침면
    const tabs = useMemo(() => {
        const list: { spread: number; page: number; label: string; sub?: string }[] = [];
        pages.forEach((p, i) => {
            // 차례·소개는 한 펼침면, 경력·기술도 한 펼침면
            if (p.kind === "contents") list.push({ spread: spreadOfPage(i), page: i, label: t("tabIntro", language) });
            if (p.kind === "experience") list.push({ spread: spreadOfPage(i), page: i, label: t("tabCareer", language) });
            // 이어지는 글 쪽(part)은 같은 작업물이라 탭을 따로 달지 않는다(달면 탭 줄에 빈 칸이 생겼다)
            if (p.kind === "workLeft" && !p.part)
                list.push({
                    spread: spreadOfPage(i),
                    page: i,
                    // 작업물 탭 = 프로젝트 이름 + 연도 (번호 대신)
                    label: getLocalizedText(p.work!.title, language),
                    sub: p.work!.info.date,
                });
            if (p.key === "early") {
                const years = pages.filter((q) => q.kind === "early").flatMap((q) => q.early!).map((w) => w.info.date.slice(0, 4)).sort();
                list.push({ spread: spreadOfPage(i), page: i, label: t("early", language), sub: `${years[0]}-${years[years.length - 1]}` });
            }
            if (p.kind === "contact") list.push({ spread: spreadOfPage(i), page: i, label: t("contact", language) });
        });
        return list;
    }, [pages, language]);
    const tabStep = Math.min(42, (PH - 70) / Math.max(1, tabs.length - 1));
    const tabTop = (n: number) => 28 + n * tabStep;
    // 탭 깊이: 펼친 면에서 몇 장 아래에 붙은 탭인지 — 깊을수록 쪽 두께만큼 바깥으로 밀리고 조금 어둡다.
    // 탭이 겹치면(쪽 수가 많을 때) 위 장의 탭이 아래 장 탭의 윗부분을 덮으니 글자는 보이는 부분에 둔다
    const tabVis = Math.min(30, tabStep);
    const tabDepth = (d: number) =>
        ({ ["--d" as string]: Math.max(0, d), ["--vis" as string]: `${tabVis}px`, ["--k" as string]: cur === 0 ? "0.3px" : "0.9px" }) as React.CSSProperties;
    const tabFor = (spread: number) => {
        const n = tabs.findIndex((x) => x.spread === spread);
        return n < 0 ? null : { ...tabs[n], top: tabTop(n) };
    };

    // 모바일 갈피 탭: 책 아래 가장자리에 세로쓰기로 붙인다. 지금 장 탭만 길게 나와 이름 전체가 보이고,
    // 앞으로 넘길 장의 탭은 몇 장 아래에 붙었는지(깊이)만큼 살짝 어둡고 짧으며, 이미 넘긴 장의 탭은 넘긴 쪽 밑으로 접혀 들어가 더 짧다
    const mTabs = isMobile
        ? tabs.map((tb, n) => ({ ...tb, n, at: mIndexOf(tb.page) }))
        : [];
    const mTabOn = (() => {
        if (cur === 0) return -1;
        let on = -1;
        mTabs.forEach((tb, n) => {
            if (tb.at <= cur) on = n;
        });
        return on;
    })();
    const mTabStyle = (tb: (typeof mTabs)[number]) => {
        const on = tb.n === mTabOn;
        const d = tb.at - cur; // + 앞으로 넘길 장, - 이미 넘긴 장
        // 쪽 아래 끝에 겹쳐 붙인 포스트잇 플래그: 지금 장이어도 길이·글자는 그대로(색만). 탭이 쪽 아래 선을 덮어
        // 선이 탭을 가로지르지 않는다(선은 탭 사이·바깥에만). 깊을수록 조금 짧게
        const hang = 49 + tabJitter(tb.n) - Math.min(3, Math.floor(Math.max(0, d) / 12));
        const slot = (mobileSize.w - 12) / Math.max(1, mTabs.length);
        const tw = Math.min(22, slot - 2);
        const GLUE = 14; // 쪽 위에 겹쳐 붙인 길이 — 탭이 쪽 아래 선 위에 그려져 선이 탭을 가로지르지 않는다
        return {
            height: hang + GLUE,
            width: tw,
            left: Math.round(5 + tb.n * slot + (slot - tw) / 2),
            top: `calc(100% + ${MOBILE_SQ - 2 - GLUE}px)`,
            ["--d" as string]: on ? 0 : Math.abs(d),
        } as React.CSSProperties;
    };
    // 갈피 탭은 그 장 첫 쪽(장)에 붙어 함께 넘어간다 — 넘긴 장의 탭은 왼쪽(화면 밖)으로 따라간다
    // pin = 넘긴 뒤에도 제자리에 남기는 차례 탭
    const renderMTab = (k: number, pin?: boolean) => {
        if (!isMobile || !mobileRow.tabs) return null;
        const tb = mTabs.find((x) => x.at === k);
        if (!tb) return null;
        const name = tabShort(pages[tb.page]?.workId ?? pages[tb.page]?.kind, tb.label, language);
        // 보이는 짧은 이름이 제목에 따로 떨어져 있지 않으면(「KT스마트메시지」의 KT) 앞에 붙인다 — 음성 명령으로 보이는 글자를 불러 누를 수 있게
        const words = (text: string) => ` ${text.replace(/[\s·・()]+/g, " ").trim()} `;
        const label = words(tb.label).includes(words(name)) ? tb.label : `${name}, ${tb.label}`;
        return (
            <a
                href={hrefOfRoute(pages[tb.page]?.route ?? "/", language)}
                className={cn("mtab", tb.n === mTabOn && "mtab--on", tb.at < cur && tb.n !== mTabOn && "mtab--past")}
                style={pin ? { ...mTabStyle(tb), top: "100%", height: 44 + tabJitter(tb.n), zIndex: 0 } : mTabStyle(tb)}
                onClick={(e) => followInBook(e, () => goTo(tb.at))}
                aria-label={tb.sub ? `${label} · ${tb.sub}` : label}
                aria-current={tb.n === mTabOn ? "page" : undefined}
            >
                {/* 짧은 이름을 세로로 — 연도 두 자리는 여러 탭이 같아 무엇인지 알 수 없었다. 로마자는 옆으로 눕혀 적는다 */}
                <span className={cn("mtab__text", /^[\x20-\x7e]+$/.test(name) && "mtab__text--latin")}>
                    {tb.label === t("contact", language) ? (
                        // 연락 장은 글자 대신 편지 봉투
                        <svg className={cn("mtab__icon")} viewBox="0 0 12 9" width="12" height="9" aria-hidden>
                            <rect x="0.5" y="0.5" width="11" height="8" rx="0.8" fill="none" stroke="currentColor" />
                            <path d="M0.8 1 6 5l5.2-4" fill="none" stroke="currentColor" />
                        </svg>
                    ) : (
                        name
                    )}
                </span>
            </a>
        );
    };
    // 화면에 적는 쪽 번호: 모바일은 나눈 조각까지 센 번호
    const numOf = useCallback((p: number) => (isMobile ? mIndexOf(p) : p), [isMobile, mIndexOf]);

    // 쪽 내용을 끌 때마다 다시 그리지 않도록 늘 같은 함수를 넘긴다(알맹이는 아래에서 매번 갈아 끼운다)
    const zoomClick = useRef<(el: HTMLElement) => void>(() => undefined);
    const zoomByClick = useCallback((el: HTMLElement) => zoomClick.current(el), []);

    const renderPage = (pageIndex: number, part = 0, mNo?: number) => {
        const page = pages[pageIndex];
        if (!page) return null;
        const no = mNo ?? pageIndex;
        const shown = isMobile ? mNo === pos.cur : visiblePages.includes(pageIndex);
        // 데스크톱의 이어지는 글 쪽은 쪽 자체에 조각 번호가 있다
        if (!isMobile) part = page.part ?? 0;
        // 작업 설명 첫 쪽: 나머지 글이 대표 그림 쪽 뒤에 있다 — 뒤에 글이 더 있다고 알린다
        const rest = page.kind !== "workLeft" || part ? -1
            : isMobile ? mpages.findIndex((m) => m.i === pageIndex && m.part === 1)
            : pages.findIndex((p) => p.workId === page.workId && p.kind === "workLeft" && p.part === 1);
        return (
            <>
                {/* 지금 보이지 않는 쪽의 링크로 키보드 초점·화면 읽기가 들어가지 않게 한다(빌드된 HTML 에는 달지 않는다) */}
                <div style={{ display: "contents" }} {...(boot !== "hide" && !shown ? { inert: "" } : {})}>
                    <BookPageContent
                        page={page}
                        pages={pages}
                        profile={profile}
                        language={language}
                        isNear={near(pageIndex)}
                        isShown={visiblePages.includes(pageIndex)}
                        onGo={goPage}
                        part={part}
                        num={numOf}
                        onZoom={zoomByClick}
                        film={shown ? film : undefined} // 모바일은 같은 쪽을 조각마다 그리니 보이는 조각에서만 — 소리가 겹치지 않게
                    />
                </div>
                {pageIndex > 0 && page.kind !== "back" && page.kind !== "contact" && (
                    <div className={cn("folio", no % 2 ? "folio--l" : "folio--r")}>
                        {no}
                    </div>
                )}
                {rest > 0 && (
                    <ReadOn
                        label={t("readOn", language)}
                        deps={[shown, pos.cur === pos.from, language, mobileSize, scale, pages, mpages, profile]}
                    />
                )}
                {/* 이어지는 쪽: 제목이 없으니 왼쪽 아래에 어느 장인지 작게(책의 난외 표제처럼) */}
                {part > 0 && page.kind !== "plates" && (
                    <div className={cn("runFoot", { "runFoot--l": !isMobile && no % 2 })}>
                        {page.work
                            ? `${getLocalizedText(page.work.title, language)} · ${page.work.info.date}`
                            : t(
                                  page.kind === "contents"
                                      ? "contents"
                                      : page.kind === "experience"
                                      ? "experience"
                                      : page.kind === "skills"
                                      ? "skills"
                                      : page.kind === "early"
                                      ? "early"
                                      : "about",
                                  language,
                              )}
                    </div>
                )}
            </>
        );
    };

    // 포스트잇에 적을 연락처 (프로필 contact 목록)
    const contacts = (profile?.list.find((x) => x.title.toLowerCase() === "contact")?.listData ?? [])
        .filter((x) => x.url)
        .map((x) => ({ url: x.url as string, label: getLocalizedText(x.title, language) }));

    const mail = contacts.find((c) => c.url.startsWith("mailto:"))?.url;
    const blog = contacts.find((c) => iconKindOf(c.label, c.url) === "velog")?.url;

    const folioText = isMobile
        ? `— ${cur + 1} / ${mpages.length} —`
        : cur === 0
        ? t("cover", language)
        : `— ${visiblePages.join(" · ")} —`;

    // ---------- 손으로 넘기기: 가장자리 누르기·끌기 ----------
    // 가장자리(PC: 쪽 바깥 14%, 모바일: 오른쪽 22%·왼쪽 18%)나 덮인 표지를 누르면 넘기고,
    // 모바일에서 쪽 안 글이 아래로 더 있으면 아래 가장자리를 흐리게(더 있다는 표시) — 끝까지 내리면 사라진다.
    // 스크롤마다 React 상태를 바꾸지 않고 해당 쪽 요소에 표시만 단다
    useEffect(() => {
        const stage = stageRef.current;
        if (!isMobile || !stage) return;
        const pgClass = cn("pg");
        const mark = (el: Element) => {
            el.toggleAttribute("data-more", el.scrollHeight - el.scrollTop - el.clientHeight > 4);
        };
        const markAll = () => stage.querySelectorAll(`.${pgClass}`).forEach(mark);
        const onScroll = (e: Event) => {
            const t = e.target;
            if (t instanceof Element && t.classList.contains(pgClass)) mark(t);
        };
        const id = window.setTimeout(markAll, 60); // 그림·글꼴이 자리 잡은 뒤
        stage.addEventListener("scroll", onScroll, true);
        return () => {
            window.clearTimeout(id);
            stage.removeEventListener("scroll", onScroll, true);
        };
    }, [isMobile, pos.cur, mobileSize, language, works.length, mpages.length]);

    // 데스크톱: 작업 설명이 한 쪽에 다 담기는지 잰다(글은 단으로 흘러 옆으로 이어지므로 단 수 = 쪽 수).
    // 쪽 수가 바뀌면 쪽 목록이 달라지니, 보던 쪽을 이름(key)으로 찾아 그 펼침면에 머문다
    useEffect(() => {
        const stage = stageRef.current;
        if (isMobile || !stage || !profile) return;
        let alive = true;
        const measure = () => {
            if (!alive) return;
            const parts: Record<string, number> = {};
            stage.querySelectorAll<HTMLElement>('[data-work-flow][data-part="0"]').forEach((f) => {
                const id = f.dataset.workFlow;
                const w = f.clientWidth;
                if (!id || !w) return;
                const gap = parseFloat(getComputedStyle(f).columnGap) || 0;
                const n = Math.max(1, Math.round((f.scrollWidth + gap) / (w + gap)));
                if (n > 1) parts[id] = n;
            });
            const keys = new Set([...Object.keys(parts), ...Object.keys(deskParts)]);
            if (Array.from(keys).every((k) => (parts[k] ?? 1) === (deskParts[k] ?? 1))) return;
            const next = buildPages(works, parts);
            const old = pagesRef.current;
            // 처음 펼친 자리는 들어온 쪽(키)으로 다시 찾는다 — 펼침면 왼쪽 쪽으로 옮기면 그 쪽이 오른쪽에 있던 경우 한 펼침면 어긋났다
            const land = landing.current;
            const landIdx = land?.key ? next.findIndex((p) => p.key === land.key) : -1;
            const map = (s: number) =>
                land && landIdx >= 0 && s === land.at
                    ? spreadOfPage(landIdx)
                    : spreadOfPage(pageIndexLike(next, old[s <= 0 ? 0 : s * 2 - 1]));
            pagesRef.current = next; // 다시 그리기 전에 또 재면 옮긴 자리를 한 번 더 옮긴다 — 바로 새 목록 기준으로
            setDeskParts(parts);
            setPos(({ cur: c, from: f0 }) => ({ cur: map(c), from: map(f0) }));
            if (land) landing.current = { ...land, at: map(land.at) };
        };
        const id = window.setTimeout(measure, 80);
        const later = () => window.setTimeout(measure, 0); // 글자 크기를 맞춘 뒤(useFitText)에 잰다
        document.fonts?.ready.then(later);
        document.fonts?.addEventListener?.("loadingdone", later);
        return () => {
            alive = false;
            document.fonts?.removeEventListener?.("loadingdone", later);
            window.clearTimeout(id);
        };
    }, [isMobile, language, profile, works, deskParts]);

    // 모바일: 글 쪽이 한 쪽에 다 담기는지 잰다. 넘치는 글은 단(column)으로 흘러 옆으로 이어지므로 단 수 = 쪽 수.
    // 마지막 단에 한두 줄(64px 이하)만 넘친 쪽은 나누지 않고 간격을 좁혀 한 쪽에 담는다(차례 등).
    // 쪽 수가 바뀌면 지금 보던 쪽(원래 쪽·조각)을 그대로 이어 본다
    useEffect(() => {
        setTight({});
    }, [mobileSize.w, mobileSize.h, language]);
    useEffect(() => {
        const stage = stageRef.current;
        if (!isMobile || !stage || !profile) return;
        let alive = true;
        const measure = () => {
            if (!alive) return;
            const parts: Record<number, number> = {};
            const nextTight: Record<number, boolean> = { ...tight };
            stage.querySelectorAll<HTMLElement>('[data-flow][data-part="0"]').forEach((f) => {
                const i = Number(f.dataset.flow);
                const w = f.clientWidth;
                if (!w || Number.isNaN(i)) return;
                const gap = parseFloat(getComputedStyle(f).columnGap) || 0;
                const n = Math.max(1, Math.round((f.scrollWidth + gap) / (w + gap)));
                parts[i] = n;
                if (n === 2 && !tight[i]) {
                    const box = f.getBoundingClientRect();
                    // 넘긴 장은 뒤집혀 있어 화면 좌표의 좌우가 반대다 — 그대로 재면 넘친 줄을 못 찾아,
                    // 어느 쪽으로 들어왔는지에 따라 쪽 수가 달라졌다(60쪽·63쪽)
                    const leaf = f.closest(`.${cn("leaf")}`);
                    const flipped = !!leaf && new DOMMatrix(getComputedStyle(leaf).transform).m11 < 0;
                    const k = box.width / w || 1; // 크게 보기로 확대한 배율 — 화면 좌표를 쪽 크기로 되돌려 잰다
                    let fill = 0;
                    f.querySelectorAll("*").forEach((el) => {
                        Array.from(el.getClientRects()).forEach((r) => {
                            const x = flipped ? box.right - r.right : r.left - box.left;
                            if (x / k >= w + gap / 2 && r.height > 0) fill = Math.max(fill, (r.bottom - box.top) / k);
                        });
                    });
                    if (fill > 0 && fill <= 64) nextTight[i] = true;
                }
            });
            if (Object.keys(nextTight).some((k) => nextTight[+k] !== tight[+k])) {
                setTight(nextTight); // 좁힌 뒤 다시 잰다
                return;
            }
            const prev = mpagesRef.current;
            const same =
                Object.keys(parts).every((k) => (flowParts[+k] ?? 1) === parts[+k]) &&
                Object.keys(flowParts).every((k) => (parts[+k] ?? 1) === flowParts[+k]);
            if (same) return;
            const next = expandPages(pages, parts);
            const map = (k: number) => {
                const m = prev[k];
                if (!m) return k;
                const part = Math.min(m.part, (parts[m.i] ?? 1) - 1);
                return Math.max(0, next.findIndex((x) => x.i === m.i && x.part === part));
            };
            mpagesRef.current = next; // 다시 그리기 전에 또 재면 옮긴 자리를 한 번 더 옮겨 한 쪽 밀렸다
            setFlowParts(parts);
            if (isMobile && landing.current) landing.current = { ...landing.current, at: map(landing.current.at) };
            setPos(({ cur: c, from: f0 }) => ({ cur: map(c), from: map(f0) }));
        };
        const id = window.setTimeout(measure, 80);
        document.fonts?.ready.then(() => window.setTimeout(measure, 0));
        return () => {
            alive = false;
            window.clearTimeout(id);
        };
    }, [isMobile, mobileSize, language, profile, works.length, tight, flowParts, pages.length]);

    // 쪽을 끌면 장이 손을 따라 들리다 놓는 자리에 따라 넘어가거나 제자리로 돌아온다.
    // 책 크기는 transform scale 대신 zoom 으로 맞춘다. scale 은 쪽(3D 층)을 원래 크기로 그린 뒤 늘이거나 줄여서
    // 글씨가 뿌옇게 되지만, zoom 은 실제 크기로 다시 그려 선명하다. zoom 은 left·top 에도 곱해지므로 배율로 나누고,
    // 화면 위치는 정수 픽셀에 맞춰 반 픽셀 번짐을 없앤다
    // 배율(zoom)이 바뀌는 순간에는 책 안 전환을 끈다 — px 로 적은 이동(덮인 책 -PW/2 등)이 옛 배율 값에서 새 배율 값으로
    // 다시 재생돼, 크게 보기를 켜면 책이 오른쪽에 나타났다 가운데로 미끄러졌다
    const lastScale = useRef(scale);
    const rescaled = lastScale.current !== scale;
    const [, bumpScale] = useState(0);
    useEffect(() => {
        lastScale.current = scale;
        // 다음 프레임에 한 번 더 그려 전환을 되살린다(값은 그대로라 움직임은 없다)
        const id = requestAnimationFrame(() => bumpScale((n) => n + 1));
        return () => cancelAnimationFrame(id);
    }, [scale]);
    const stageBox: React.CSSProperties = {
        zoom: scale,
        left: Math.round(view.w / 2 + shiftX - PW * scale) / scale,
        top: Math.round(view.h / 2 + 4 - (PH * scale) / 2) / scale,
    };
    const zoneOf = (x: number): 1 | -1 | 0 => {
        const el = stageRef.current;
        if (!el) return 0;
        const r = screenRect(el);
        if (isMobile) {
            if (cur === 0) return x > r.left && x < r.right ? 1 : 0; // 덮인 책: 표지 어디든(데스크톱과 같게)
            if (cur < last && x > r.right - r.width * 0.22) return 1;
            if (cur > 0 && x < r.left + r.width * 0.18) return -1;
            return 0;
        }
        const W = PW * scale;
        const c = r.left + r.width / 2;
        if (cur === 0) return x > c - W / 2 && x < c + W / 2 ? 1 : 0; // 덮인 책: 표지 어디든
        if (cur < last && x > c + W * 0.86 && x < c + W + 4) return 1;
        if (x < c - W * 0.86 && x > c - W - 4) return -1;
        return 0;
    };
    // 도판 액자([data-zoom])는 누르면 확대지만, 그 위에서 밀면 넘겨야 한다(모바일 도판 쪽은 그림이 대부분을 덮는다) — 끌기 판정에서 뺀다
    const interactive = (t: EventTarget | null) =>
        t instanceof Element && !!t.closest("a, button, iframe, input, textarea, video, [role=button]:not([data-zoom])");
    // 모바일은 화면 끝에서 끝까지가 넘기는 자리다 — 책 밖 좁은 띠에서 시작해도, 링크 위에서 시작해도(차례는 줄 전체가 링크) 밀면 넘긴다.
    // 책상 물건·카드, 영상처럼 스스로 손을 받는 것만 뺀다
    const canGrab = (e: React.PointerEvent) => {
        if (!isMobile) return !interactive(e.target);
        const r = stageRef.current?.getBoundingClientRect();
        if (!r || e.clientY < r.top - 8 || e.clientY > r.bottom + M_TABS) return false;
        return !(e.target as Element).closest(`iframe, input, textarea, video, .${cn("obj")}, .${cn("chat")}`);
    };
    const onPlate = (t: EventTarget | null) => t instanceof Element && !!t.closest("[data-zoom]");
    // 방금 끌어서 넘겼으면 손을 뗄 때 따라오는 클릭으로 확대하지 않는다
    const dragged = useRef(false);
    zoomClick.current = (el) => {
        if (dragged.current) return;
        zoomTo(el);
    };
    const onPointerDown = (e: React.PointerEvent) => {
        dragged.current = false;
        if (e.button !== 0 || zoom || !canGrab(e)) return;
        const el = stageRef.current;
        let dir: 1 | -1 | 0 = 0;
        if (!isMobile && el) {
            const r = screenRect(el);
            dir = cur === 0 ? 1 : cur === last ? -1 : e.clientX > r.left + r.width / 2 ? 1 : -1;
        }
        grab.current = { x: e.clientX, y: e.clientY, t: performance.now(), dir, moved: false, p: 0 };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const g = grab.current;
        if (!g) {
            // 마우스를 가장자리에 올리면 장 귀퉁이가 살짝 들린다(누를 수 있다는 표시)
            if (e.pointerType === "mouse" && !reading && !zoom) {
                const z = !canGrab(e) || interactive(e.target) || onPlate(e.target) ? 0 : zoneOf(e.clientX);
                setPeek(z === 1 ? "next" : z === -1 ? "prev" : null);
            }
            return;
        }
        if (e.pointerType === "mouse" && !(e.buttons & 1)) return endPointer(e, true); // 이미 뗀 마우스
        const dx = e.clientX - g.x;
        const dy = e.clientY - g.y;
        if (!g.moved) {
            if (Math.abs(dx) < 8) return;
            if (Math.abs(dy) > Math.abs(dx)) {
                grab.current = null; // 세로로 미는 건 쪽 안 스크롤
                return;
            }
            if (isMobile) g.dir = dx < 0 ? 1 : -1;
            if ((g.dir === 1 && cur >= last) || (g.dir === -1 && cur <= 0) || g.dir === 0) {
                grab.current = null;
                if (g.dir) rattle(g.dir);
                return;
            }
            g.moved = true;
            setPeek(null);
            window.getSelection()?.removeAllRanges();
            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        }
        const el = stageRef.current;
        const span = (isMobile ? el?.getBoundingClientRect().width ?? 300 : PW * scale * 2) * 0.9;
        const p = Math.max(0, Math.min(1, (g.dir === 1 ? -dx : dx) / span));
        g.p = p;
        setDrag({ leaf: g.dir === 1 ? cur : cur - 1, angle: g.dir === 1 ? -180 * p : -180 + 180 * p });
    };
    const endPointer = (e: React.PointerEvent, cancel = false) => {
        const g = grab.current;
        grab.current = null;
        if (!g) return;
        if (!g.moved) {
            if (cardTap.current) return; // 카드만 닫는다
            // 도판을 누른 건 확대(액자 클릭)가 맡는다 — 가장자리 넘김 구역이어도 넘기지 않는다
            if (cancel || onPlate(e.target) || interactive(e.target)) return;
            // 책 밖 띠: 왼쪽에 엿보이는 앞 쪽(mPeek)은 스스로 넘긴다. 오른쪽 쪽 두께는 다음 쪽으로
            if (isMobile && !stageRef.current?.contains(e.target as Node)) {
                if (cur > 0 && cur < last && e.clientX > (stageRef.current?.getBoundingClientRect().right ?? Infinity)) goTo(cur + 1);
                return;
            }
            const z = zoneOf(e.clientX);
            if (z) {
                setPeek(null);
                goTo(cur + z);
            }
            return;
        }
        // 3분의 1 넘게 넘겼거나 빠르게 튕기면 넘기고, 아니면 제자리로
        const v = Math.abs(e.clientX - g.x) / Math.max(1, performance.now() - g.t);
        // 모바일은 미는 쪽 끝 가까이에서 시작하면 3분의 1을 밀 자리가 없다 — 남은 거리의 절반만 밀어도 넘긴다
        const room = (g.dir === 1 ? g.x : view.w - g.x) / Math.max(1, view.w * 0.9);
        const need = isMobile ? Math.min(0.28, Math.max(0.06, room * 0.5)) : 0.33;
        const commit = !cancel && (g.p > need || (v > (isMobile ? 0.4 : 0.6) && g.p > 0.05));
        dragged.current = true;
        setDrag(null);
        if (commit) goTo(cur + g.dir);
    };
    // 손을 뗀 신호를 놓쳐도(창 밖에서 떼기·창 전환, 끄는 중 표지·키보드로 이동) 장이 잡힌 채 남지 않게 놓는다 —
    // 표지로 돌아온 뒤에도 끌던 쪽이 왼쪽에 펼쳐진 채 남아 있었다
    useEffect(() => {
        const release = () => {
            grab.current = null;
            setDrag(null);
        };
        release();
        window.addEventListener("blur", release);
        return () => window.removeEventListener("blur", release);
    }, [pos.cur]);
    const handDrag = {
        onPointerDown,
        onPointerMove,
        onPointerUp: (e: React.PointerEvent) => endPointer(e),
        onPointerCancel: (e: React.PointerEvent) => endPointer(e, true),
        // 터치는 누른 요소가 먼저 손을 쥐고 있다가 끌기 시작할 때 이쪽으로 넘어온다 — 그 신호는 뗀 것이 아니다
        onLostPointerCapture: (e: React.PointerEvent) => e.target === e.currentTarget && endPointer(e, true),
        onPointerLeave: () => !grab.current && setPeek(null),
        onDragStart: (e: React.DragEvent) => e.preventDefault(),
    };

    return (
        <div
            lang={htmlLang}
            className={cn("desk", notFound && "desk--lost", moreFonts && "desk--more", ringNear && "desk--ringNear", zoom && "desk--zoom", isMobile && mobileRow.short && "desk--short", low && "desk--low", scrolls && "desk--scroll", reading && "desk--reading", card && "desk--card", boot !== "done" && `desk--boot-${boot}`)}
            // 가까이 보는 중에는 어디를 누르든 원래대로(넘기기·물건 카드는 열지 않는다)
            onClickCapture={(e) => {
                if (!zoom) return;
                e.stopPropagation();
                e.preventDefault();
                setZoom(null);
            }}
            // 카드가 열려 있을 때 책을 누르면 카드만 닫는다 — 닫히면서 쪽까지 넘어가거나 링크·도판이 열리지 않게(밀기는 그대로 넘긴다)
            onPointerDownCapture={(e) => {
                cardTap.current =
                    !!card &&
                    (isMobile || e.pointerType !== "mouse") &&
                    !(e.target as Element).closest(`[data-card], .${cn("obj")}, .${cn("chat")}`);
            }}
            // 빈 책상을 누르면 열린 카드·크게 보기부터 닫고, 없으면 책을 덮는다.
            // 책을 끌다가 책상 위에서 놓은 경우는 빼려고 누른 곳과 뗀 곳이 모두 책상일 때만
            onPointerDown={(e) => {
                deskDown.current = isDeskTarget(e.target, e.currentTarget);
                // 누를 때 카드·크게 보기가 열려 있었으면 그것만 닫는다 — 카드는 누르는 순간(deskObjects) 먼저 닫혀서 뗄 때는 이미 없다
                deskOverlay.current = !!(card || reading);
            }}
            onClick={(e) => {
                if (!deskDown.current || !isDeskTarget(e.target, e.currentTarget)) return;
                deskDown.current = false;
                // 책 가장자리 가까이(48px 안)는 넘기려다 빗나간 것일 수 있어 덮지 않는다.
                // 모바일은 책 바로 위아래까지 책상으로 치되, 책 높이 안의 좌우 좁은 띠는 넘기려고 끝을 누른 것이라 덮지 않는다
                const near = Array.from(e.currentTarget.querySelectorAll(`.${cn("board")}`)).some((el) => {
                    const r = screenRect(el);
                    const m = 48;
                    if (isMobile) return r.height > 0 && e.clientY > r.top && e.clientY < r.bottom;
                    return r.width > 0 && Number(getComputedStyle(el).opacity) > 0 &&
                        e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m;
                });
                if (card || reading || deskOverlay.current) {
                    deskOverlay.current = false;
                    setCard(null);
                    setReading(false);
                    return;
                }
                if (pos.cur !== 0 && !near) goTo(0);
            }}
            // 다크 모드 조명은 책 가운데를 비춘다(책을 옆으로 민 만큼 따라감)
            style={
                {
                    "--lamp-x": `calc(50% + ${shiftX}px)`,
                    "--lamp-k": lampK,
                    "--obj-s": objScale,
                    // PC 물건은 책 기준으로 놓고 책과 같은 비율로 키운다(scss .objs:not(.objs--mobile))
                    "--bs": scale,
                    // 머리글·아래 넘김 줄 배율: 큰 화면에서 책이 커진 만큼(크게 보기 배율은 따르지 않는다). 모바일·작은 화면은 1
                    "--ui": uiScale.current,
                    "--bw": `${((PW * 2 + TAB_W * 2) * scale) / 2}px`,
                    "--bh": `${(PH * scale) / 2}px`,
                    "--cx": `${shiftX}px`,
                    "--bl": `${((cur === 0 ? PW / 2 : PW + edgeL) + BOARD_SQ) * scale}px`, // 책 가운데에서 왼쪽 판지 끝까지(다크 모드 쪽지를 이 앞까지만 그린다)
                    "--desk-h": scrolls ? `${deskH}px` : undefined,
                    "--m-top": `${mobileRow.top}px`,
                    "--m-h": `${mobileSize.h}px`,
                    "--m-row": `${mobileRow.row}px`,
                    "--m-tabs": `${mobileRow.tabs ? M_TABS : 0}px`,
                } as React.CSSProperties
            }
        >
            <header className={cn("head")}>
                <button type="button" className={cn("head__name")} onClick={() => goTo(0)}>
                    {t("name", language)}
                </button>
                {mainPage?.work && <span className={cn("head__bar")} />}
                <span className={cn("head__section")}>
                    {mainPage?.work
                        ? `${getLocalizedText(mainPage.work.title, language)} · ${mainPage.work.info.date}`
                        : null}
                </span>
                <span className={cn("head__hint")}>{t("hint", language)}</span>
                <DarkModeLanguageToggle cord={!reading && (cordTucked ? "tucked" : true)} />
            </header>

            {/* 카메라: 책상 위 모든 것(책·물건)을 한 층으로 묶어 도판 가까이 보기 때 함께 다가간다 */}
            {/* 다크 모드 독서등 그늘(scss .lamp) — 카메라와 같은 transform 이라 도판을 가까이 볼 때 빛도 함께 다가간다.
                첫 칸은 단색 그늘, 나머지 셋은 빗금(지금은 꺼 둠, scss $lamp-hatch) */}
            <div className={cn("lamp", season?.light && `lamp--${season.light}`, seasonOn && "lamp--on")} aria-hidden style={{ transform: zoom?.tf }}>
                <i />
                <i />
                <i />
                <i />
            </div>
            {season?.light && <div className={cn("glow", `glow--${season.light}`, seasonOn && "glow--on", boot === "done" && "glow--lit")} aria-hidden />}
            {season?.fall && !calm && <Falling kind={season.fall} on={boot === "done" && seasonOn && !reading} />}
            <div
                ref={camRef}
                className={cn("cam", isMobile && "cam--mobile")}
                style={{ transform: zoom?.tf }}
                {...(isMobile ? handDrag : {})}
                // 밀어서 넘긴 뒤 따라오는 클릭으로 링크가 열리거나 책이 덮이지 않게
                onClickCapture={(e) => {
                    if (!cardTap.current && (!isMobile || !dragged.current)) return;
                    cardTap.current = false;
                    dragged.current = false;
                    e.preventDefault();
                    e.stopPropagation();
                }}
            >
            {/* 책상 위 물건 — 저마다 하는 일이 있다(카드로 뜻을 말한다) */}
            <DeskObjects
                language={language}
                isMobile={isMobile}
                low={low}
                tight={!roomy}
                hidden={reading || (isMobile && !mobileRow.row)}
                reading={reading}
                onToggleReading={() => setReading((v) => !v)}
                card={card}
                setCard={setCard}
                mail={mail}
                blog={blog}
                contacts={contacts}
                season={season}
                onCover={cur === 0}
            />
            {reading && (
                <button type="button" className={cn("readingOff")} onClick={() => setReading(false)}>
                    {t("glassesOff", language)}
                    {!isMobile && " (Esc)"}
                </button>
            )}

            {notFound && (
                // 404 — 책을 치운 빈 책상 가운데에 테이프로 붙인 쪽지 하나(.desk--lost 가 책·물건·쪽 넘김을 숨긴다)
                <div className={cn("lost")} role="alert">
                    <div className={cn("lost__no")}>— 404 —</div>
                    <div className={cn("lost__title")}>{t("lostTitle", language)}</div>
                    <p className={cn("lost__body")}>{t("lostBody", language)}</p>
                    <a href={hrefOfRoute("/", language)} className={cn("lost__go")}>
                        {t("lostGo", language)}
                    </a>
                </div>
            )}
            {isMobile ? (
                <div style={mZoom && { transform: mZoom.transform, transformOrigin: mZoom.transformOrigin }}>
                {/* 양장본 판지 — 데스크톱과 같은 천. 쪽보다 위·아래·바깥쪽으로 MOBILE_SQ 만큼 크다.
                    펼친 뒤에는 왼쪽에 넘긴 쪽(조각 + 쪽 두께)이, 오른쪽에 남은 쪽 두께가 보여 한 쪽만 보여도 책으로 읽힌다
                    왼쪽(넘긴 쪽·판지)은 자리를 옮기지 않고 데스크톱 왼쪽 면처럼 나타나고 사라지기만 한다 —
                    판지 폭을 늘였다 줄이면 덮을 때 판지 끝이 화면을 가로질러 미끄러져 어색하다 */}
                    <div className={cn("mLeft")} style={leftSide} aria-hidden>
                        <div
                            className={cn("board", "board--mobile", "board--l")}
                            style={{
                                left: mLeftPage - mEdgeL - MOBILE_SQ,
                                top: Math.round(mobileRow.top) - MOBILE_SQ,
                                width: mobileSize.w + mEdgeL + MOBILE_SQ + 3,
                                height: mobileSize.h + MOBILE_SQ, // 펼친 책: 아래는 쪽 끝에 맞춘다(갈피 사이로 판지 아래 선이 두 줄로 보였다)
                            }}
                        />
                        <div
                            className={cn("edge", "edge--mobile")}
                            style={{ left: mLeftPage - mEdgeL, width: mEdgeL, top: Math.round(mobileRow.top) + 2, height: mobileSize.h - 4 }}
                        />
                        <div
                            className={cn("mPeek", cur > 0 && "mPeek--go")}
                            // 왼쪽에 엿보이는 넘긴 쪽을 누르면 앞 쪽으로
                            onClick={cur > 0 ? () => goTo(cur - 1) : undefined}
                            // 보이는 조각 폭(--peek) 전체에 책등 굴곡 그늘을 깐다 — 화면 왼쪽 끝까지 휘어 보이게
                            style={{ left: mLeftPage, width: mobileSize.w, top: Math.round(mobileRow.top), height: mobileSize.h, ["--peek" as string]: `${Math.max(8, mStageLeft)}px` } as React.CSSProperties}
                        />
                    </div>
                    <div
                        className={cn("board", "board--mobile", "board--r", cur === 0 && "board--closed")}
                        style={{
                            left: mStageLeft,
                            top: Math.round(mobileRow.top) - MOBILE_SQ,
                            width: mobileSize.w + mEdgeR + MOBILE_SQ,
                            height: mobileSize.h + MOBILE_SQ * (cur > 0 ? 1 : 2), // 덮인 책만 아래로도 판지가 나온다
                        }}
                    />
                    <div
                        className={cn("edge", "edge--mobile", cur === 0 && "edge--hidden")}
                        style={{ left: mStageLeft + mobileSize.w, width: mEdgeR, top: Math.round(mobileRow.top) + 2, height: mobileSize.h - 4 }}
                    />
                <div
                    ref={stageRef}
                    className={cn("stage", "stage--mobile", cur === 0 && "stage--closed", (cur === 0 || coverTurning || drag?.leaf === 0) && "stage--cover", drag && "stage--drag", peek && "stage--peek")}
                    style={{ width: mobileSize.w, height: mobileSize.h, top: Math.round(mobileRow.top), left: mStageLeft }}
                >
                    <div className={cn("base")} style={{ width: mobileSize.w, height: mobileSize.h }}>
                        {(() => {
                            const k = mpages.length - 1;
                            const mp = mpages[k];
                            return mp ? (
                                <>
                                    {renderPage(mp.i, mp.part, k)}
                                    {renderMTab(k)}
                                </>
                            ) : null;
                        })()}
                    </div>
                    {/* 차례 탭은 넘긴 뒤에도 남긴다 — 다른 탭처럼 넘어가 버리면 몇 쪽 뒤에서 차례로 갈 길이 없었다 */}
                    {mTabs[0] && cur > mTabs[0].at && from >= mTabs[0].at && renderMTab(mTabs[0].at, true)}
                    {mpages.slice(0, -1).map((mp, k) => (
                        <div
                            key={`${pages[mp.i]?.key}-${mp.part}`}
                            className={leafClass(k)}
                            style={{ ...leafStyle(k), left: 0, width: mobileSize.w, height: mobileSize.h }}
                        >
                            {/* 표지 판지: 표지 쪽과 함께 넘어간다(판지만 남고 속 쪽만 열려 보이지 않게) */}
                            {k === 0 && <div className={cn("leafBoard", "leafBoard--front", "leafBoard--m")} aria-hidden />}
                            <div className={cn("face", "face--front", tight[mp.i] && "face--tight")}>
                                {renderPage(mp.i, mp.part, k)}
                                {!isFar(k) && renderMTab(k)}
                                {k === cur && <div className={cn("turnHint", k === 0 && "turnHint--cover")} aria-hidden />}
                            </div>
                            <div className={cn("face", "face--back", "face--blank")} />
                            {/* 먼 장의 갈피는 숨긴 면 밖에 — 면 안에 보이는 것이 있으면 사파리가 면 전체 크기의 층을 다시 잡는다 */}
                            {isFar(k) && renderMTab(k)}
                        </div>
                    ))}
                </div>
                    {/* 특별한 날의 물건: 모바일은 책상에 자리가 없어 덮인 표지 오른쪽 아래 모서리에 작게 얹는다 */}
                    {season?.object && !low && (
                        <div
                            className={cn("coverToy", cur === 0 && !drag && "coverToy--on")}
                            style={{ width: toyW, left: mStageLeft + mobileSize.w - toyW + 4, top: Math.round(mobileRow.top) + mobileSize.h - Math.round(toyW * 0.66) }}
                            aria-hidden
                        >
                            <ObjImg name={season.object} />
                        </div>
                    )}
                    <TuckedKeyring
                        stageRef={stageRef}
                        leaf={cur}
                        show={ringHere && !drag}
                        up={(mpages[cur]?.part ?? 0) > 0}
                        soon={isMobile && boot === "done" && cur > 0}
                        dur={dur}
                        label={t("keyring", language)}
                        open={card === "keyring"}
                        onToggle={() => !reading && setCard(card === "keyring" ? null : "keyring")} // 크게 보기에서는 카드 자리가 없다
                        deps={[language, mobileSize, mpages, profile]}
                    />
                </div>
            ) : (
                <div
                    ref={stageRef}
                    className={cn("stage", drag && "stage--drag", peek && "stage--peek", peek && `stage--peek-${peek}`, rescaled && "stage--rescale")}
                    {...handDrag}
                    style={stageBox}
                >
                    <div
                        className={cn("book", cur === 0 && "book--closed")}
                        style={{
                            transform: `translateX(${cur === 0 ? -PW / 2 : 0}px)`,
                            // 덮을 땐 표지가 거의 닫힐 무렵(70%)부터 가운데로 옮기기 시작해 닫힘에 이어 자연스럽게 자리에 온다.
                            // 깊은 쪽에서 덮으면 장들이 차례로 넘어오고 표지는 맨 마지막이라, 표지 장이 출발하는 때((from-1)×step)부터 잰다
                            // (동시에 옮기면 미끄러지며 닫히고, 다 덮은 뒤 옮기면 두 동작으로 끊겨 보였다). 펼칠 땐 옮기면서 펼친다
                            transition: closing
                                ? `transform .6s ease-in-out ${(from - 1) * step + dur * 0.7}s`
                                : `transform ${dur}s cubic-bezier(.3,.08,.2,1)`,
                        }}
                    >
                        {/* 양장본 판지: 쪽(과 쪽 두께)보다 BOARD_SQ 만큼 크게, 쪽 밑에 깐다. 덮인 책은 앞판지만 보인다 */}
                        <div
                            className={cn("board", "board--l", cur > 0 && "board--open")}
                            style={{ left: -(edgeL + BOARD_SQ), width: PW + edgeL + BOARD_SQ + 1, ...leftSide }}
                        />
                        {/* 덮인 책은 앞판지와 딱 겹치게. 왼쪽 끝은 .frame--closed 띠만 그리도록 CLOSED_IN 만큼 안에서 시작한다 */}
                        <div
                            className={cn("board", "board--r", cur > 0 && "board--open")}
                            style={{ left: cur === 0 ? PW + CLOSED_IN : PW - 1, width: PW + BOARD_SQ + (cur === 0 ? -CLOSED_IN : edgeR + 1) }}
                        />
                        <div className={cn("frame", cur === 0 && "frame--closed")} style={{ left: PW, width: PW }} />
                        <div className={cn("frame")} style={{ left: 0, width: PW, ...leftSide }} />
                        <div className={cn("spine")} style={leftSide} />
                        {/* 왼쪽 쪽 두께도 왼쪽 판지처럼 장이 내려앉은 뒤에 나타난다(펼치는 중 책 바깥에 선이 먼저 생겨 보였다) */}
                        <div
                            className={cn("edge")}
                            style={{ left: -edgeL, width: edgeL, opacity: leftSide.opacity, transition: `${leftSide.transition}, width .6s, left .6s` }}
                        />
                        <div
                            className={cn("edge", cur === 0 && "edge--hidden")}
                            style={{ left: PW * 2, width: edgeR }}
                        />
                        <div className={cn("base", "base--l")} style={leftSide} />
                        <div className={cn("base", "base--r")}>
                            {renderPage(pages.length - 1)}
                            {(() => {
                                const tab = tabFor(last);
                                return tab ? (
                                    <a
                                        href={hrefOfRoute(pages[tab.page]?.route ?? "/", language)}
                                        className={cn("tab", cur === last && "tab--on")}
                                        style={{ top: tab.top, ...tabDepth(last - cur) }}
                                        onClick={(e) => followInBook(e, () => goTo(last))}
                                    >
                                        <TabLabel tab={tab} compact={tabVis < 24} />
                                    </a>
                                ) : null;
                            })()}
                        </div>
                        {Array.from({ length: leafCount }, (_, i) => {
                            const tab = tabFor(i);
                            return (
                                <div key={i} className={leafClass(i)} style={leafStyle(i)}>
                                    {/* 앞판지: 표지 장과 함께 넘어가 펼치면 왼쪽 판지가 된다(앞·뒤에서 각각 쪽 뒤에 깔림) */}
                                    {i === 0 && <div className={cn("leafBoard", "leafBoard--front")} aria-hidden />}
                                    {i === 0 && (
                                        // 넘어가는 동안만 보인다 — 내려앉으면 고정 왼쪽 판지(.board--l)와 왼쪽 쪽 두께가 대신 보인다
                                        // (남아 있으면 왼쪽 쪽 두께 줄무늬를 덮어 왼쪽만 종이가 안 쌓여 보인다)
                                        <div
                                            className={cn("leafBoard", "leafBoard--back")}
                                            style={{
                                                opacity: cur === 0 || drag?.leaf === 0 ? 1 : 0,
                                                transition: `opacity .12s linear ${cur === 0 ? 0 : opening ? dur * 0.88 : 0}s`,
                                            }}
                                            aria-hidden
                                        />
                                    )}
                                    <div className={cn("face", "face--front")}>
                                        {renderPage(i * 2)}
                                        {/* 책등 그늘은 속지에만 — 표지(천 판지)에 깔면 쪽 높이에서 끊겨 보인다 */}
                                        {i !== 0 && <div className={cn("shade", "shade--r")} />}
                                        {/* 넘길 수 있는 쪽 바깥 가장자리: 옅은 빗금으로 「여기를 누르면 넘어간다」 */}
                                        {i === cur && <div className={cn("turnHint", i === 0 && "turnHint--cover")} aria-hidden />}
                                        {tab && (
                                            <a
                                                href={hrefOfRoute(pages[tab.page]?.route ?? "/", language)}
                                                className={cn("tab", cur === i && "tab--on")}
                                                {...(i < cur ? { tabIndex: -1, "aria-hidden": true } : {})}
                                                style={{ top: tab.top, ...tabDepth(i - cur) }}
                                                onClick={(e) => followInBook(e, () => goTo(i))}
                                            >
                                                <TabLabel tab={tab} compact={tabVis < 24} />
                                            </a>
                                        )}
                                    </div>
                                    <div className={cn("face", "face--back")}>
                                        {renderPage(i * 2 + 1)}
                                        <div className={cn("shade", "shade--l")} />
                                        {/* 왼쪽(앞 쪽으로 되넘기는) 가장자리 — 올리면 옅은 빗금 */}
                                        {i === cur - 1 && <div className={cn("turnHint", "turnHint--l", i === 0 && "turnHint--coverL")} aria-hidden />}
                                        {tab && (
                                            <a
                                                href={hrefOfRoute(pages[tab.page]?.route ?? "/", language)}
                                                className={cn("tab", "tab--l")}
                                                {...(i >= cur ? { tabIndex: -1, "aria-hidden": true } : {})}
                                                style={{ top: tab.top, ...tabDepth(cur - 1 - i) }}
                                                onClick={(e) => followInBook(e, () => goTo(i))}
                                            >
                                                <TabLabel tab={tab} compact={tabVis < 24} />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
            </div>

            {zoom && (
                <div className={cn("zoomHint")} aria-live="polite">
                    {t(film ? "zoomHintFilm" : isMobile ? "zoomHintMobile" : "zoomHint", language)}
                </div>
            )}

            <nav className={cn("nav")} aria-label={t("contents", language)}>
                <button type="button" onClick={() => turn(-1)} aria-disabled={cur === 0}>
                    {t("prev", language)}
                </button>
                <span className={cn("nav__folio")}>
                    {folioText}
                    
                </span>
                <button type="button" onClick={() => turn(1)} aria-disabled={cur === last}>
                    {t("next", language)}
                </button>
            </nav>
        </div>
    );
};

export default Book;
