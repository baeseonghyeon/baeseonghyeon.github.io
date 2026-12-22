import { Language } from "interface/enums";

// 언어별 주소: 한국어는 접두어 없이(기존 주소 그대로), 영어 /en, 일본어 /ja.
// 화면 안 언어 값은 jp 이지만 주소·hreflang 은 표준 코드 ja 를 쓴다
export const LANGS: Language[] = [Language.ko, Language.en, Language.jp];
const PREFIX: Record<Language, string> = { [Language.ko]: "", [Language.en]: "/en", [Language.jp]: "/ja" };
export const HREFLANG: Record<Language, string> = { [Language.ko]: "ko", [Language.en]: "en", [Language.jp]: "ja" };
export const OG_LOCALE: Record<Language, string> = { [Language.ko]: "ko_KR", [Language.en]: "en_US", [Language.jp]: "ja_JP" };

// 주소 → 언어(접두어로 판단)
export const langOfPath = (path: string): Language =>
    /^\/en(\/|$|#|\?)/.test(path) ? Language.en : /^\/ja(\/|$|#|\?)/.test(path) ? Language.jp : Language.ko;

// 언어 접두어를 뗀 책 안 주소(/, /profile, /works/<id> …)
export const stripLang = (path: string) => path.replace(/^\/(en|ja)(?=\/|$|#|\?)/, "") || "/";

// 책 안 주소 + 언어 → 실제 주소. 「/」 는 /en 이 아니라 /en/ 로(사이트가 끝에 / 붙은 주소를 쓴다)
export const withLang = (route: string, lang: Language) => {
    const p = PREFIX[lang] ?? "";
    if (!p) return route;
    if (route === "/" || route === "") return `${p}/`;
    if (route.startsWith("/#")) return `${p}/${route.slice(1)}`;
    return p + route;
};
