import cb from "classnames/bind";
import { RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./book.module.scss";

const cn = cb.bind(styles);
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const SRC = "/img/book/keyring.webp?v=2";
const FULL = 168; // 자리가 넉넉할 때 그림 폭(px, 쪽 폭 PAGE 기준 — 쪽이 넓으면 그만큼 키운다)
const PAGE = 358;
const SMALL = 84; // 이보다 작아져야 하면 놓지 않는다
const DROP = 0.46; // 떨어지는 시간(초) — scss .tucked--drop 과 같은 값
const SETTLE = 0.3; // 내려앉은 뒤 누를 수 있게 되기까지(초) — 앞 쪽으로 잇달아 넘기는 손가락이 막 내려앉은 열쇠고리를 누르지 않게
// 기울기별 실제로 차지하는 높이·왼쪽/아래로 비어져 나오는 만큼(그림 폭에 대한 비율, 그림에서 잰 값). 자리가 낮을수록 눕힌다
const LAY = [
    { deg: -20, tall: 1.08, left: -0.115, below: -0.046 },
    { deg: -28, tall: 1.03, left: -0.147, below: -0.046 },
    { deg: -36, tall: 0.95, left: -0.17, below: -0.036 },
    { deg: -44, tall: 0.86, left: -0.185, below: -0.014 },
];

type Props = {
    stageRef: RefObject<HTMLDivElement>;
    leaf: number; // 지금 펼친 장
    show: boolean; // 경력 마지막 쪽이 펼쳐져 있고 넘기는 중이 아닐 때
    up: boolean; // 이어지는 쪽 — 아래에 장 이름이 있다
    soon: boolean; // 책을 펼쳤을 때 — 그 쪽에 닿기 전에 그림을 미리 받아 둔다
    dur: number; // 한 장 넘어가는 시간(초)
    label: string;
    open: boolean;
    onToggle: () => void;
    deps: unknown[];
};

/*
 * 모바일은 책상에 자리가 없어, 지게차 열쇠고리를 경력 마지막 쪽에 얹어 둔다. 고리는 제본선을 넘어 옆 쪽까지 걸친다.
 * 쪽 무대는 넘치는 것을 자르므로 장 안이 아니라 무대 위에 놓고, 넘기는 동안에는 숨긴다.
 * 언어·화면 크기마다 글이 끝나는 자리가 달라, 마지막 줄 아래 남은 높이를 재서 크기와 기울기를 정한다.
 */
const TuckedKeyring = ({ stageRef, leaf, show, up, soon, dur, label, open, onToggle, deps }: Props) => {
    const ref = useRef<HTMLButtonElement>(null);
    const [put, setPut] = useState<{ w: number; h: number; top: number; lay: (typeof LAY)[number] } | null>(null);
    useIsoLayoutEffect(() => {
        if (!show) return;
        let alive = true;
        const fit = () => {
            const el = ref.current;
            const stage = stageRef.current;
            if (!alive || !el || !stage) return;
            // 넘어가는 중에는 장이 기울어 화면 좌표로는 잴 수 없다 — 기울기와 무관한 offset 으로 잰다
            const face = stage.querySelectorAll<HTMLElement>(`.${cn("leaf")}`)[leaf];
            const pg = face?.querySelector<HTMLElement>(`.${cn("pg")}`);
            const rows = face?.querySelectorAll<HTMLElement>(`[data-flow] .${cn("row")}`);
            const lastRow = rows?.[rows.length - 1];
            if (!pg || !lastRow) return setPut(null);
            let bottom = lastRow.offsetHeight;
            for (let n: HTMLElement | null = lastRow; n && n !== pg; n = n.offsetParent as HTMLElement | null) bottom += n.offsetTop;
            const foot = up ? 46 : 14;
            const room = pg.clientHeight - bottom - foot - 8;
            const full = Math.round(FULL * Math.max(1, pg.clientWidth / PAGE));
            const lay = LAY.find((l) => room >= full * l.tall) ?? LAY[LAY.length - 1];
            const w = Math.min(full, Math.floor(room / lay.tall));
            if (w < SMALL) return setPut(null);
            const h = Math.round(w * lay.tall);
            const top = stage.offsetTop + pg.clientHeight - foot - h;
            setPut({ w, h, top, lay });
            // 카드는 열쇠고리 바로 위에 뜬다
            const objs = el.parentElement?.closest(`.${cn("cam")}`)?.querySelector<HTMLElement>(`.${cn("objs")}`);
            objs?.style.setProperty("--ring-up", `${objs.offsetTop - top + 8}px`);
        };
        fit();
        document.fonts?.ready.then(fit);
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, leaf, up, ...deps]);
    useEffect(() => {
        if (soon) new Image().src = SRC;
    }, [soon]);
    // 그 쪽으로 넘어올 때는 공중에서 톡 떨어져 얹힌다(장이 다 넘어갈 즈음 내려앉게). 넘기려다 만 때는 그 자리에 바로 다시 보인다
    const last = useRef({ leaf, shown: false, drop: true });
    if (last.current.leaf !== leaf) last.current = { leaf, shown: false, drop: true };
    else if (show) last.current.shown = true;
    else if (last.current.shown) last.current.drop = false;
    const on = show && !!put;
    // 왼쪽 끝을 눌러 앞 쪽으로 넘기면 손가락 자리에 열쇠고리가 나타나, 이어서 누르면 넘어가는 대신 카드가 열렸다 —
    // 내려앉기 전에는 누름을 밑의 쪽으로 흘려보낸다
    const [ready, setReady] = useState(false);
    useEffect(() => {
        if (!on) return setReady(false);
        if (!last.current.drop) return setReady(true);
        const id = window.setTimeout(() => setReady(true), (dur * 0.3 + DROP + SETTLE) * 1000);
        return () => window.clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [on, leaf]);
    return (
        <button
            ref={ref}
            type="button"
            className={cn("tucked", on && "tucked--on", on && last.current.drop && "tucked--drop", on && open && "tucked--open")}
            style={{ top: put?.top, width: put ? put.w * 1.1 : 0, height: put?.h, animationDelay: `${dur * 0.3}s`, pointerEvents: ready ? undefined : "none" }}
            aria-label={label}
            aria-expanded={open}
            aria-controls="desk-card"
            data-card="keyring"
            onClick={onToggle}
        >
            {put && (
                <img
                    src={SRC}
                    alt=""
                    style={{ width: put.w, left: -put.lay.left * put.w, bottom: -put.lay.below * put.w, transform: `rotate(${put.lay.deg}deg)` }}
                />
            )}
        </button>
    );
};

export default TuckedKeyring;
