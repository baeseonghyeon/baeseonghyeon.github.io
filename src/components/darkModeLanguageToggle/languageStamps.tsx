import cb from "classnames/bind";
import { Language } from "interface/enums";
import { memo, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { JAPAN, KOREA, UK, US } from "./countryShapes";
import styles from "./languageStamps.module.scss";
import { screenRect } from "libs/screenRect";

const cn = cb.bind(styles);
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const W = 80; // 우표 한 장
const H = 100;
const REACH = 312; // 지구본에서 가장 먼 우표 끝까지 — 화면이 이보다 좁으면 그만큼 줄인다
const OPEN_MS = 620;
const CLOSE_MS = 220;

const shape = (rings: string[], x: number, y: number, size: number) =>
    rings
        .map((ring) => {
            const n = ring.split(" ").map(Number);
            const p: string[] = [];
            for (let i = 0; i < n.length; i += 2)
                p.push(`${(x + (n[i] * size) / 1000).toFixed(1)} ${(y + (n[i + 1] * size) / 1000).toFixed(1)}`);
            return `M${p.join("L")}Z`;
        })
        .join("");

// x·y: 지구본 아래 끝을 0 으로 한 우표 가운데, tilt: 걸린 기울기, delay: 나오는 차례(먼 것부터)
const STAMPS = [
    { value: Language.ko, lang: "ko", name: "한국어", place: "KOREA", x: -262, y: 124, tilt: -7, delay: 0, land: shape(KOREA, 40, 36, 46) },
    { value: Language.jp, lang: "ja", name: "日本語", place: "JAPAN", x: -162, y: 106, tilt: -4, delay: 0.12, land: shape(JAPAN, 40, 36, 46) },
    {
        value: Language.en,
        lang: "en",
        name: "English",
        place: "UK · US",
        x: -62,
        y: 90,
        tilt: -8,
        delay: 0.24,
        land: shape(UK, 24, 36, 32) + shape(US, 53, 36.5, 30),
    },
];
const STRING = "M0 2C-6 42 -62 42 -264 80";
// 톱니 테두리: 한 변마다 반달 홈을 가운데 맞춰 늘어놓는다
const EDGE = (() => {
    const side = (len: number, n: number, dx: number, dy: number) => {
        const pad = (len - n * 5 - (n - 1) * 3) / 2;
        const go = (l: number) => `l${dx * l} ${dy * l}`;
        const notch = `a2.5 2.5 0 0 0 ${dx * 5} ${dy * 5}`;
        return go(pad) + Array(n).fill(notch).join(go(3)) + go(pad);
    };
    return `M0 0${side(W, 9, 1, 0)}${side(H, 11, 0, 1)}${side(W, 9, -1, 0)}${side(H, 11, 0, -1)}Z`;
})();

const clamp = (n: number) => Math.min(1, Math.max(0, n));

// t(0~1) 만큼 나왔을 때 우표의 자리. 지구본에서 아래로 떨어졌다가 옆으로 — 줄처럼 휜 길을 따라간다
const placeOf = (s: (typeof STAMPS)[number], t: number) => {
    const k = clamp((t - s.delay) / 0.76);
    const e = 1 - (1 - k) ** 3;
    const c = 2 * e * (1 - e);
    const x = c * s.x * 0.2 + e * e * s.x;
    const y = c * s.y * 0.95 + e * e * s.y;
    return {
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(s.tilt + 14 * (1 - e)).toFixed(2)}deg) scale(${(0.3 + 0.7 * e).toFixed(3)})`,
        opacity: String(clamp(k * 5)),
    };
};

// 우표 그림 — 움직이는 동안에도 다시 그리지 않는다
const Stamp = memo(({ id, stamp: s }: { id: string; stamp: (typeof STAMPS)[number] }) => (
    <span className={cn("stamp__paper")}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
            <path className={cn("stamp__shadow")} d={EDGE} transform="translate(0 4)" />
            <path className={cn("stamp__edge")} d={EDGE} />
            <rect className={cn("stamp__frame")} x="6.5" y="6.5" width={W - 13} height={H - 13} />
            <rect x="10" y="10" width={W - 20} height="51" fill={`url(#${id}a)`} className={cn("stamp__sea")} />
            {/* 해안 둘레는 줄을 비워 땅이 도드라지게 */}
            <path className={cn("stamp__gap")} d={s.land} />
            {/* 오른쪽 아래 안쪽 가장자리만 겹빗금 — 왼쪽 위에서 빛이 드는 것처럼 */}
            <clipPath id={`${id}${s.lang}`}>
                <path d={s.land} />
            </clipPath>
            <g clipPath={`url(#${id}${s.lang})`}>
                <path d={`M-9 -9H${W + 9}V${H + 9}H-9Z${s.land}`} transform="translate(-3.4 -2.4)" fillRule="evenodd" fill={`url(#${id}b)`} />
            </g>
            <path className={cn("stamp__coast")} d={s.land} />
        </svg>
        <span className={cn("stamp__name")}>
            {s.name}
            <small aria-hidden>{s.place}</small>
        </span>
    </span>
));
Stamp.displayName = "Stamp";

interface Props {
    language: Language;
    open: boolean;
    label: string;
    hrefOf: (l: Language) => string;
    onPick: (l: Language) => void;
    onClosed: () => void;
}

// 지구본에서 줄을 타고 나와 걸리는 우표 석 장. 우표를 누르면 그 나라 말로 바뀐다
const LanguageStamps = ({ language, open, label, hrefOf, onPick, onClosed }: Props) => {
    const id = useId().replace(/:/g, "");
    const boxRef = useRef<HTMLSpanElement>(null);
    const cutRef = useRef<SVGRectElement>(null);
    const progress = useRef(0);
    const [scale, setScale] = useState(1);
    const closed = useRef(onClosed);
    closed.current = onClosed;

    useBeforePaint(() => {
        const fit = () => {
            const host = boxRef.current?.parentElement;
            if (!host) return;
            const r = screenRect(host);
            const zoom = r.width / host.offsetWidth || 1;
            setScale(Math.min(1, ((r.left + r.width / 2) / zoom - 6) / REACH));
        };
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, []);

    useEffect(() => {
        const to = open ? 1 : 0;
        const from = progress.current;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const ms = still ? 0 : (open ? OPEN_MS : CLOSE_MS) * Math.abs(to - from);
        const t0 = performance.now();
        let raf = 0;
        const stamps = Array.from(boxRef.current?.querySelectorAll<HTMLElement>("a") ?? []);
        // 상태로 그리지 않고 자리만 바로 옮긴다. 움직이는 동안만 층을 따로 둔다
        const apply = (t: number) => {
            stamps.forEach((el, i) => Object.assign(el.style, placeOf(STAMPS[i], t), { willChange: t > 0 && t < 1 ? "transform" : "" }));
            cutRef.current?.setAttribute("x", String(-REACH * clamp(t * 1.6)));
        };
        const frame = (now: number) => {
            const k = ms ? clamp((now - t0) / ms) : 1;
            progress.current = from + (to - from) * k;
            apply(progress.current);
            if (k < 1) raf = requestAnimationFrame(frame);
            else if (!open) closed.current();
        };
        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, [open]);

    // 우표에 있을 때 ← → 는 책을 넘기지 않고 옆 우표로 옮겨 간다
    const onKeyDown = (e: React.KeyboardEvent) => {
        // 우표는 링크라 스페이스로는 눌리지 않는다 — 단추처럼 눌리게 한다
        if (e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            (e.target as HTMLElement).click();
            return;
        }
        const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        e.stopPropagation();
        const list = Array.from(boxRef.current?.querySelectorAll<HTMLElement>("a") ?? []);
        const at = list.indexOf(document.activeElement as HTMLElement);
        list[(at + dir + list.length) % list.length]?.focus();
    };

    return (
        <span ref={boxRef} className={cn("stamps")} style={{ transform: `scale(${scale})` }} role="group" aria-label={label} onKeyDown={onKeyDown}>
            <svg className={cn("stamps__string")} width="1" height="1" aria-hidden>
                <defs>
                    {/* 바다의 가로줄(표지 초상화 배경과 같은 결), 땅의 그늘진 쪽 빗금 */}
                    <pattern id={`${id}a`} width="4" height="1.7" patternUnits="userSpaceOnUse">
                        <path d="M0 0.85H4" className={cn("hatch")} />
                    </pattern>
                    <pattern id={`${id}b`} width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(-42)">
                        <path d="M0 0V1.7" className={cn("hatch", "hatch--deep")} />
                    </pattern>
                </defs>
                {/* 꼰 노끈: 굵은 먹선 속을 종이색으로 비우고 짧은 빗금을 넣는다 */}
                <clipPath id={`${id}s`}>
                    <rect ref={cutRef} x="0" y="0" width={REACH + 10} height={H} />
                </clipPath>
                <g clipPath={`url(#${id}s)`}>
                    <path d={STRING} />
                    <path className={cn("stamps__core")} d={STRING} />
                    <path className={cn("stamps__twist")} d={STRING} />
                </g>
            </svg>
            {STAMPS.map((s) => (
                // 주소가 있는 링크 — 그냥 누르면 책을 그대로 둔 채 말만 바꾸고, 새 탭으로 열기는 브라우저에 맡긴다
                <a
                    key={s.lang}
                    href={hrefOf(s.value)}
                    lang={s.lang}
                    hrefLang={s.lang}
                    draggable={false}
                    className={cn("stamp", language === s.value && "stamp--on")}
                    aria-current={language === s.value ? "true" : undefined}
                    onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        if (open) onPick(s.value);
                    }}
                >
                    <Stamp id={id} stamp={s} />
                </a>
            ))}
        </span>
    );
};

export default LanguageStamps;
