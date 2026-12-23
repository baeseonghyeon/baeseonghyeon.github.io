import cb from "classnames/bind";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

export type FallKind = "snow" | "petal";

const COUNT = 26; // 모바일은 앞의 14개만(scss)
// 늘 같은 자리·빠르기로 흩어 놓는다(그릴 때마다 튀지 않게)
const spread = (i: number, k: number) => ((i + 1) * k) % 1;
// 초상과 이름이 있는 가운데(양쪽 GAP px)는 비워 두고, 바깥으로 흘러가게 한다 — 얼굴 위를 지나면 점처럼 보였다
const GAP = 96;
const PIECES = Array.from({ length: COUNT }, (_, i) => {
    const time = 13 + spread(i, 0.7548) * 11;
    const x = spread(i, 0.618);
    const out = x < 0.5 ? -1 : 1;
    const k = (Math.abs(x - 0.5) * 2).toFixed(3); // 0 = 가운데 빈 곳 바로 옆, 1 = 화면 끝
    return {
        left: `calc(50% + ${out} * (${GAP}px + ${k} * (50% - ${GAP}px)) - 11px)`,
        size: 9 + Math.round(spread(i, 0.3819) ** 2 * 13), // 작은 것이 많고 큰 것은 드물게
        time: `${time.toFixed(1)}s`,
        delay: `${(-spread(i, 0.5698) * time).toFixed(1)}s`,
        drift: `${Math.round((spread(i, 0.8191) * 110 - 12) * out)}px`,
        turn: `${Math.round((spread(i, 0.4142) - 0.5) * 420)}deg`,
        look: i % 4,
    };
});

// 눈송이 한 팔(위쪽) — 여섯 번 돌려 한 송이. 줄기는 굵게, 곁가지는 가늘게 그려 판화처럼 강약을 준다
const ARMS = [
    { stem: "M0-1.5V-9.4", twig: "M0-4.2L-2.3-6.3M0-4.2L2.3-6.3M0-6.6L-1.7-8.3M0-6.6L1.7-8.3", core: "M0-2.4L2.08-1.2" },
    { stem: "M0 0V-7.2", twig: "M0-3.4L-3-5.4M0-3.4L3-5.4M0-7.2L-1.1-8.5L0-9.8L1.1-8.5Z", core: "" },
    { stem: "M0-3V-9.2", twig: "M0-3L-1.6-5.4L0-7.4L1.6-5.4ZM-1.2-9.4H1.2", core: "M0-3L2.6-1.5" },
];
const TURNS = [0, 60, 120, 180, 240, 300];

const Flake = ({ look }: { look: number }) => {
    // 네 개 중 하나는 멀리 있는 눈 — 테두리만 두른 작은 알갱이
    if (look === 3)
        return (
            <>
                <circle r="3.4" className={cn("fall__fill")} />
                <path d="M1.2 2.4A2.7 2.7 0 0 0 2.6-.4M.4 1.5A1.6 1.6 0 0 0 1.5 0" className={cn("fall__thin")} />
            </>
        );
    const arm = ARMS[look];
    const all = (d: string) => TURNS.map((r) => <path key={r} d={d} transform={`rotate(${r})`} />);
    return (
        <>
            {/* 어두운 화면에서만 보이는 가는 먹 테두리(scss) — 밝은 종이 위에서도 흰 눈이 보이게 */}
            <g className={cn("fall__edge")}>{all(arm.stem + arm.twig + arm.core)}</g>
            <g className={cn("fall__bold")}>{all(arm.stem)}</g>
            <g className={cn("fall__thin")}>{all(arm.twig + arm.core)}</g>
        </>
    );
};

// 벚꽃잎: 끝이 갈라진 잎 한 장, 살짝 말린 잎 한 장 — 밑동에서 뻗는 결만 가늘게
const Petal = ({ look }: { look: number }) =>
    look % 2 ? (
        <>
            <path d="M0 8C-4 4-5-2-3-7L-.6-5.6L1.4-8C4-3 3.4 4 0 8Z" className={cn("fall__fill")} />
            <path d="M0 8C-1.4 3-1.2-1-.6-5.6M.4 5C1.6 2 1.8-1 1.6-3.6" className={cn("fall__thin")} />
        </>
    ) : (
        <>
            <path d="M0 8C-6 4-7-3-3.6-8L0-5.4L3.6-8C7-3 6 4 0 8Z" className={cn("fall__fill")} />
            <path d="M0 6.4V.4M-.9 5.6L-2.8.2M.9 5.6L2.8.2M-1.7 4.6L-4-.2M1.7 4.6L4-.2" className={cn("fall__thin")} />
        </>
    );

/* 특별한 날 표지에만 내리는 것(눈·꽃잎) — 가는 먹선으로 그린다. 옮기고 돌리기만 해서 가볍고, 움직임 줄이기에서는 나오지 않는다 */
const Falling = ({ kind, on }: { kind: FallKind; on: boolean }) => (
    <div className={cn("fall", on && "fall--on")} aria-hidden>
        {PIECES.map((f, i) => (
            <svg
                key={i}
                viewBox="-11 -11 22 22"
                style={{
                    left: f.left,
                    width: f.size,
                    height: f.size,
                    animationDuration: f.time,
                    animationDelay: f.delay,
                    ["--drift" as string]: f.drift,
                    ["--turn" as string]: f.turn,
                }}
            >
                {kind === "snow" ? <Flake look={f.look} /> : <Petal look={f.look} />}
            </svg>
        ))}
    </div>
);

export default Falling;
