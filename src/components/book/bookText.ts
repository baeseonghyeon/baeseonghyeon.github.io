import { Language } from "interface/enums";

// 책 화면의 고정 문구 (한국어·영어·일본어)
const TEXT = {
    name: { ko: "배성현", en: "Bae Seonghyeon", jp: "ペ・ソンヒョン" },
    nameSub: { ko: "Bae Seonghyeon", en: "배성현", jp: "Bae Seonghyeon" },
    cover: { ko: "표지", en: "Cover", jp: "表紙" },
    open: { ko: "펼치기", en: "Open", jp: "開く" },
    contents: { ko: "차례", en: "Contents", jp: "目次" },
    contentsHint: {
        ko: "누르면 그 쪽으로 넘어갑니다",
        en: "Tap a title to turn to its page",
        jp: "押すとそのページへめくります",
    },
    about: { ko: "소개", en: "About", jp: "紹介" },
    experience: { ko: "경력", en: "Experience", jp: "経歴" },
    skills: { ko: "기술", en: "Skills", jp: "スキル" },
    contact: { ko: "연락", en: "Contact", jp: "連絡" },
    end: { ko: "— 끝 —", en: "— The End —", jp: "— 終わり —" },
    role: { ko: "역할", en: "Role", jp: "役割" },
    team: { ko: "팀", en: "Team", jp: "チーム" },
    stack: { ko: "기술", en: "Stack", jp: "技術" },
    more: { ko: "다음 쪽에서 더 보기 →", en: "More on the next page →", jp: "次のページで詳しく →" },
    figure: { ko: "그림", en: "Fig.", jp: "図" },
    video: { ko: "영상", en: "Video", jp: "動画" },
    prev: { ko: "← 앞 쪽", en: "← Prev", jp: "← 前へ" },
    next: { ko: "다음 쪽 →", en: "Next →", jp: "次へ →" },
    hint: {
        ko: "← → 키 · 탭 · 차례로 넘기기",
        en: "Turn with ← →, tabs or contents",
        jp: "← → キー・タブ・目次でめくる",
    },
    swipe: { ko: "밀어서 넘기기", en: "Swipe to turn", jp: "スワイプでめくる" },
    note: {
        ko: "연락은\n맨 뒤 쪽에 →",
        en: "Contact is\non the last page →",
        jp: "連絡先は\n最後のページへ →",
    },
    coffee: { ko: "커피", en: "Coffee", jp: "コーヒー" },
    role_Development: { ko: "개발", en: "Development", jp: "開発" },
    role_Planning: { ko: "기획", en: "Planning", jp: "企画" },
    role_Design: { ko: "디자인", en: "Design", jp: "デザイン" },
} as const;

export type BookTextKey = keyof typeof TEXT;

export const t = (key: BookTextKey, language: Language): string =>
    TEXT[key][language] ?? TEXT[key].en;

export const roleText = (role: string, language: Language): string => {
    const key = `role_${role}` as BookTextKey;
    return key in TEXT ? t(key, language) : role;
};
