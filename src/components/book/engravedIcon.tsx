import { useId } from "react";
import { faGithub, faLinkedin } from "@fortawesome/free-brands-svg-icons";

/**
 * 동판화 느낌 아이콘: 면은 가는 사선(해칭)으로, 테두리는 잉크 선으로 그린다.
 * 원래 사이트의 아이콘(GitHub·LinkedIn = Font Awesome, Velog·메일)을 같은 모양 그대로 옮겼다.
 */
type Kind = "mail" | "linkedin" | "github" | "velog";

const INK = "#222";

const Hatch = ({ id, gap }: { id: string; gap: number }) => (
    <defs>
        <pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2={gap} stroke={INK} strokeWidth={gap * 0.42} />
        </pattern>
    </defs>
);

// Font Awesome 아이콘 데이터 → [가로, 세로, 경로]
const fa = (icon: typeof faGithub) => {
    const [w, h, , , path] = icon.icon;
    return { w, h, d: Array.isArray(path) ? path.join(" ") : path };
};

export const iconKindOf = (label: string, url: string): Kind | null => {
    const s = `${label} ${url}`.toLowerCase();
    if (s.includes("mailto:")) return "mail";
    if (s.includes("linkedin")) return "linkedin";
    if (s.includes("github")) return "github";
    if (s.includes("velog")) return "velog"; // velog 주소에도 @ 가 있어 메일보다 먼저 본다
    if (/^\S+@\S+\.\S+$/.test(label)) return "mail";
    return null;
};

const EngravedIcon = ({ kind, size = 22 }: { kind: Kind; size?: number }) => {
    const id = `hatch-${useId().replace(/:/g, "")}`;

    if (kind === "github" || kind === "linkedin") {
        const { w, h, d } = fa(kind === "github" ? faGithub : faLinkedin);
        return (
            <svg width={size} height={size} viewBox={`0 0 ${w} ${h}`} aria-hidden>
                <Hatch id={id} gap={w / 13} />
                <path d={d} fill={`url(#${id})`} stroke={INK} strokeWidth={w / 30} />
            </svg>
        );
    }

    if (kind === "velog") {
        // 둥근 네모 + 가운데 V (Velog 표지)
        return (
            <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
                <Hatch id={id} gap={1.9} />
                {/* V 둘레는 흰색을 칠하지 않고 사선을 비운다 — 어두운 종이에서도 종이색이 비친다 */}
                <mask id={`${id}-v`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                    <rect width="24" height="24" fill="#fff" />
                    <path d="M7 7.5 L9.6 17 L17 7.5" fill="none" stroke="#000" strokeWidth="3.6" strokeLinejoin="round" />
                </mask>
                <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill={`url(#${id})`} mask={`url(#${id}-v)`} />
                <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="none" stroke={INK} strokeWidth="1" />
                <path d="M7 7.5 L9.6 17 L17 7.5" fill="none" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
            </svg>
        );
    }

    // 편지 봉투 — 덮개는 칠하지 않고 비워 종이색이 비친다
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
            <Hatch id={id} gap={1.9} />
            <path d="M2 5.5 L12 13 L22 5.5 L22.5 18 Q22.5 19.5 21 19.5 H3 Q1.5 19.5 1.5 18 Z" fill={`url(#${id})`} />
            <rect x="1.5" y="4.5" width="21" height="15" rx="1.5" fill="none" stroke={INK} strokeWidth="1" />
            <path d="M2 5.5 L12 13 L22 5.5" fill="none" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
    );
};

export default EngravedIcon;
