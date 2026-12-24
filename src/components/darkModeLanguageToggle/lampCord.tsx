import cb from "classnames/bind";
import { forwardRef, PointerEvent, useEffect, useImperativeHandle, useRef, useState } from "react";
import styles from "./lampCord.module.scss";
import { screenRect } from "libs/screenRect";

const cn = cb.bind(styles);

const CLICK = 34; // 이만큼(px) 끌면 「딸깍」
const REARM = 12; // 다시 이만큼 안으로 올리면 한 번 더 당길 수 있다
const LEN = 130; // 매단 곳에서 손잡이까지 — 옆으로 끈 거리를 기운 각도로 바꿀 때 쓴다
const WIDTH = 160; // .cord 의 폭(scss)
const STEP = 1 / 240;
const FULL = 39; // 손으로 끝까지 당겼을 때 내려오는 거리(travel 의 끝)
const TUCK = -120; // 걷어 올린 자리 — 손잡이까지 가림막 위로 숨는다

export interface LampCordHandle {
    // 전구 단추를 눌렀을 때: 줄을 끝까지 당겼다 놓고, 걸리는 순간 불을 바꾼다.
    // 줄이 보이지 않거나 움직임을 줄인 화면이면 false — 단추가 바로 불을 바꾼다
    tug: () => boolean;
}

// 끈 거리 → 줄이 내려온 거리. 딸깍 전에는 뻑뻑하게 따라오다가, 걸리는 순간 툭 떨어지고 그 뒤로는 거의 늘어나지 않는다
const travel = (d: number) => {
    if (d < 0) return Math.max(-5, d * 0.2);
    return d < CLICK ? d * 0.7 : 32 + Math.min(7, (d - CLICK) * 0.12);
};

/*
 * 독서등 당김줄: 누르거나 아래로 끌면 불이 바뀐다.
 * 위아래는 용수철, 좌우는 추로 계산해 놓는 순간의 속도가 그대로 이어진다(멈추면 계산도 멈춘다).
 * 같은 일을 하는 전구 단추가 바로 위에 있어 화면 읽기·키보드에는 드러내지 않는다.
 */
const LampCord = forwardRef<LampCordHandle, { onPull: () => void; tucked: boolean }>(({ onPull, tucked }, ref) => {
    const cordRef = useRef<HTMLDivElement>(null);
    const swingRef = useRef<HTMLDivElement>(null);
    const lineRef = useRef<HTMLDivElement>(null);
    const pull = useRef(onPull);
    pull.current = onPull;
    const [y0] = useState(tucked ? TUCK : 0); // 걷은 채로 다시 나타날 때 내려왔다 올라가지 않게
    const m = useRef({ y: y0, vy: 0, a: 0, va: 0, ty: 0, ta: 0, rest: y0, held: false, raf: 0, last: 0, side: 1 }).current;
    const drag = useRef<{ x: number; y: number; far: number; armed: boolean; k: number; id: number } | null>(null);
    const tug = useRef<number>();
    const brushed = useRef(""); // 마지막으로 스친 자리
    const owed = useRef(false); // 눌러서 당기는 중 — 딸깍이 아직 남았다

    const run = () => {
        if (m.raf) return;
        m.last = performance.now();
        const frame = (now: number) => {
            let t = Math.min(0.04, (now - m.last) / 1000);
            m.last = now;
            for (; t > 0; t -= STEP) {
                const dt = Math.min(t, STEP);
                // 잡고 있으면 손을 바짝 따라오고, 놓으면 몇 번 튕기며 제자리로
                m.vy += (m.held ? 1500 * (m.ty - m.y) - 52 * m.vy : -300 * (m.y - m.rest) - 11 * m.vy) * dt;
                m.va += (m.held ? 320 * (m.ta - m.a) - 24 * m.va : -40 * m.a - 2.3 * m.va) * dt;
                m.y += m.vy * dt;
                m.a += m.va * dt;
            }
            const rest = !m.held && Math.abs(m.y - m.rest) + Math.abs(m.vy) / 20 < 0.1 && Math.abs(m.a) + Math.abs(m.va) / 6 < 0.002;
            if (rest) {
                m.y = m.rest;
                m.vy = m.a = m.va = 0;
            }
            if (lineRef.current) lineRef.current.style.transform = `translateY(${m.y.toFixed(2)}px)`;
            if (swingRef.current) swingRef.current.style.transform = `rotate(${m.a.toFixed(4)}rad)`;
            m.raf = rest ? 0 : requestAnimationFrame(frame);
        };
        m.raf = requestAnimationFrame(frame);
    };
    useEffect(
        () => () => {
            cancelAnimationFrame(m.raf);
            m.raf = 0;
            window.clearTimeout(tug.current);
        },
        [m],
    );

    const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 쪽 글을 가리는 자리에서는 줄을 걷어 올린다(표지로 돌아오면 다시 내려온다)
    useEffect(() => {
        m.rest = tucked ? TUCK : 0;
        if (m.y === m.rest) return;
        if (still()) m.y = m.rest;
        run();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tucked]);
    // 똑바로 당겨도 손을 떠나면 조금은 흔들린다 — 번갈아 좌우로
    const sway = (v: number) => {
        m.side = -m.side;
        m.va += m.side * v;
    };
    const letGo = () => {
        m.held = false;
        m.ty = m.ta = 0;
        run();
    };

    useImperativeHandle(ref, () => ({
        tug: () => {
            const box = cordRef.current ? screenRect(cordRef.current) : null;
            if (still() || !box?.width) return false;
            window.clearTimeout(tug.current);
            // 빠르게 두 번 누르면 앞 번 딸깍을 먼저 치른다
            if (owed.current) {
                owed.current = false;
                pull.current();
            }
            drag.current = null;
            m.held = true;
            m.ty = FULL / (box.width / WIDTH); // 작게 그린 모바일에서도 화면에서 같은 거리만큼
            m.ta = 0;
            run();
            owed.current = true;
            // 걷어 둔 줄은 위에서부터 내려오느라 조금 더 걸린다
            tug.current = window.setTimeout(
                () => {
                    owed.current = false;
                    pull.current();
                    // 걸린 채로 잠깐 머물렀다 놓는다
                    tug.current = window.setTimeout(() => {
                        sway(0.6);
                        letGo();
                    }, 90);
                },
                tucked ? 200 : 120,
            );
            return true;
        },
    }));

    // 마우스가 스치면 들어온 쪽 반대로 살짝 밀려 흔들린다(당길 수 있다는 귀띔)
    const onEnter = (e: PointerEvent<HTMLDivElement>) => {
        if (e.pointerType !== "mouse" || e.buttons || m.raf || still()) return;
        // 가만히 둔 마우스 밑으로 줄이 되돌아온 것은 스친 게 아니다 — 끝없이 흔들리지 않게
        const at = `${e.clientX},${e.clientY}`;
        if (brushed.current === at) return;
        brushed.current = at;
        const box = screenRect(e.currentTarget);
        m.va += e.clientX < box.left + box.width / 2 ? -0.35 : 0.35;
        m.vy += 50;
        run();
    };
    const onDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button || drag.current) return; // 두 번째 손가락은 무시
        e.currentTarget.setPointerCapture(e.pointerId);
        window.clearTimeout(tug.current);
        // 빠르게 두 번 누르면 앞 번 딸깍을 먼저 치른다
        if (owed.current) {
            owed.current = false;
            pull.current();
        }
        // k: 화면에 그려진 배율(큰 화면은 크게, 모바일은 작게) — 손가락이 간 만큼 그대로 따라오게
        const k = (cordRef.current ? screenRect(cordRef.current).width : WIDTH) / WIDTH || 1;
        drag.current = { x: e.clientX, y: e.clientY, far: 0, armed: true, k, id: e.pointerId };
        if (still()) return;
        m.held = true;
        m.ty = 3; // 잡는 순간 살짝 눌린다
        m.ta = m.a;
        run();
    };
    const onMove = (e: PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        d.far = Math.max(d.far, Math.hypot(dx, dy));
        m.ty = travel(dy) / d.k;
        m.ta = Math.max(-0.35, Math.min(0.35, Math.atan2(-dx, LEN * d.k + Math.max(0, dy))));
        if (d.armed && dy >= CLICK) {
            d.armed = false;
            pull.current();
        } else if (!d.armed && dy < REARM) d.armed = true;
    };
    const onUp = (e: PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = null;
        if (d.far >= 4 || e.type !== "pointerup") {
            if (still()) {
                m.held = false;
                return;
            }
            if (Math.abs(m.va) < 0.4) sway(0.45);
            letGo();
            return;
        }
        // 끌지 않고 눌렀다 떼면 한 번 당겨 준다
        if (still()) {
            pull.current();
            return;
        }
        m.held = true;
        m.ty = travel(CLICK);
        run();
        owed.current = true;
        tug.current = window.setTimeout(() => {
            owed.current = false;
            pull.current();
            sway(0.6);
            letGo();
        }, 110);
    };

    return (
        <div ref={cordRef} className={cn("cord", tucked && "cord--tucked")} aria-hidden>
            <div ref={swingRef} className={cn("swing")}>
                <div ref={lineRef} className={cn("line")} style={{ transform: `translateY(${y0}px)` }}>
                    <div className={cn("beads")} />
                    <div
                        className={cn("grip")}
                        onPointerEnter={onEnter}
                        onPointerDown={onDown}
                        onPointerMove={onMove}
                        onPointerUp={onUp}
                        onPointerCancel={onUp}
                        onLostPointerCapture={onUp} // 우클릭 등으로 놓침을 못 받아도 끝낸다
                        // 책 위로 끌 때 글이 선택되지 않게 — Safari 는 선택된 글을 끄는 동작으로 바뀌어 줄이 먹통이 됐다
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            </div>
        </div>
    );
});
LampCord.displayName = "LampCord";

export default LampCord;
