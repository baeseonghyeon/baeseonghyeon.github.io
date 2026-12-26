import cb from "classnames/bind";
import { ReactNode, Ref } from "react";
import { ProfileDTO } from "interface/dto/profile";
import { Language } from "interface/enums";
import { getLocalizedText } from "libs/languageHelper";
import { t } from "./bookText";
import ObjImg from "./objImg";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

// 소개 한 줄의 처음 글자 크기(px) — 넘치면 책 화면이 여기서부터 줄인다
export const COVER_LEAD_SIZE = 14;

// 표지는 책 부제목처럼 짧게 — 긴 소개 문장은 소개 쪽 첫 줄에 그대로 둔다
export const coverLead = (profile: ProfileDTO | null, language: Language) => {
    const textOf = (key: string) => profile?.text.find((x) => x.common === key);
    return getLocalizedText(textOf("cover-subtitle") ?? textOf("bae-seonghyeon"), language);
};

interface CoverFaceProps {
    language: Language;
    lead?: string;
    leadRef?: Ref<HTMLDivElement>;
    wear?: ReactNode; // 초상 위에 얹는 특별한 날의 차림
    copy?: boolean; // 책이 준비되기 전에 먼저 보이는 그림일 뿐인 표지 — 제목(h1)이 두 개가 되지 않게
}

// 표지에 적힌 것 — 책 속 표지와 먼저 그리는 표지(firstCover.tsx)가 함께 쓴다
const CoverFace = ({ language, lead, leadRef, wear, copy }: CoverFaceProps) => {
    const Name = copy ? "div" : "h1";
    return (
        <div className={cn("pg", "pg--cover")}>
            <div className={cn("cover__rule")} aria-hidden />
            <div className={cn("cover__portrait")}>
                <ObjImg name="portrait" alt={copy ? "" : t("name", language)} first />
                {wear}
            </div>
            <Name className={cn("cover__name")}>{t("name", language)}</Name>
            <div className={cn("cover__sub")}>{t("nameSub", language)}</div>
            <div className={cn("cover__orn")} aria-hidden />
            <div className={cn("cover__lead")} ref={leadRef} style={copy ? { fontSize: COVER_LEAD_SIZE } : undefined}>
                {lead ? <p>{lead}</p> : null}
            </div>
            <div className={cn("cover__years")}>2018 — 2026</div>
            {/* 휴대폰에는 넘김 안내 줄이 없다 — 표지에서만 한 줄로 알린다(PC 는 scss 에서 숨긴다) */}
            <div className={cn("cover__hint")} aria-hidden>{t("openHint", language)} →</div>
        </div>
    );
};

export default CoverFace;
