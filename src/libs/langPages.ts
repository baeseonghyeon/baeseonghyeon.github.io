import type { GetStaticProps } from "next";
import { Language } from "interface/enums";

// 한국어 페이지의 getStaticProps 를 그대로 쓰고 언어만 붙인다 — /en·/ja 페이지 파일이 쓴다(pages/en/…, pages/ja/…)
export const langStaticProps =
    <P extends object>(lang: Language, base: GetStaticProps<P>): GetStaticProps<P & { lang: Language }> =>
    async (ctx) => {
        const r = await base(ctx);
        if (!("props" in r)) return r;
        return { ...r, props: { ...(await r.props), lang } };
    };
