import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

const R = 6.3;
const STEP = Math.PI / 2; // 경선 간격 90° — 작은 아이콘이라 멈췄을 때 한 줄은 앞에, 한 줄은 그늘진 가장자리에
const REST = -0.42;
const MERIDIANS = [0, 1];

export interface GlobeHandle {
    spin: (turns: number, ms: number) => void;
}

// 돌아간 각도 → 경선 하나의 앞면 곡선(극에서 극까지). 앞을 지나 옆으로 사라지면 반대쪽에서 다시 나온다
const meridian = (i: number, angle: number) => {
    const lon = ((((i * STEP + REST + angle + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2;
    const x = R * Math.sin(lon);
    return `M0 ${-R}A${Math.abs(x).toFixed(2)} ${R} 0 0 ${x > 0 ? 1 : 0} 0 ${R}`;
};

/*
 * 받침 있는 지구본(기운 축). spin 을 부르면 경선이 옆으로 흘러 공이 도는 것처럼 보이고, 서서히 멈춘다.
 * 그림을 통째로 돌리면 바퀴처럼 보인다. 도는 동안만 계산한다.
 */
const Globe = forwardRef<GlobeHandle, { ballClass?: string; shadeClass?: string; solidClass?: string }>(({ ballClass, shadeClass, solidClass }, ref) => {
    const lines = useRef<(SVGPathElement | null)[]>([]);
    const m = useRef({ angle: 0, raf: 0 }).current;
    useEffect(
        () => () => {
            cancelAnimationFrame(m.raf);
        },
        [m],
    );
    useImperativeHandle(ref, () => ({
        spin: (turns, ms) => {
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            cancelAnimationFrame(m.raf);
            const from = m.angle;
            // 늘 경선 간격에 딱 맞는 자리에서 멈춘다 — 멈춘 그림이 매번 같게
            const to = Math.round((from + turns * 2 * Math.PI) / STEP) * STEP;
            const t0 = performance.now();
            const frame = (now: number) => {
                const t = Math.min(1, Math.max(0, now - t0) / ms);
                m.angle = from + (to - from) * (1 - (1 - t) ** 3);
                lines.current.forEach((el, i) => el?.setAttribute("d", meridian(i, m.angle)));
                if (t < 1) m.raf = requestAnimationFrame(frame);
                else m.angle %= Math.PI;
            };
            m.raf = requestAnimationFrame(frame);
        },
    }));
    return (
        <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <g transform="translate(12 9.3) rotate(22)">
                <circle className={ballClass} r={R} />
                <path d={`M${-R} 0H${R}`} />
                {MERIDIANS.map((i) => (
                    <path key={i} ref={(el) => (lines.current[i] = el)} d={meridian(i, 0)} />
                ))}
                {/* 적도 아래 그늘 빗금 — 다른 선과 겹치지 않는 자리에만 */}
                <path className={shadeClass} d="M-.6 1.7L1.7 5.2M1.5 1.6L3.5 4.5M3.6 1.5L4.8 3.2" />
                {/* 축을 잡는 테 */}
                <path d="M0 -8.6A8.6 8.6 0 0 1 0 8.6" />
            </g>
            {/* 먹으로 채운 받침 */}
            <path d="M12 18.4v2" />
            <path className={solidClass} d="M8.3 21.7c.7-1.6 6.7-1.6 7.4 0z" />
        </svg>
    );
});
Globe.displayName = "Globe";

export default Globe;
