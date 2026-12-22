// 일본어 주소(/ja/works/<id>/) — 한국어 페이지와 같은 화면, 언어만 다르다
import { Language } from "interface/enums";
import { langStaticProps } from "libs/langPages";
import Page, { getStaticPaths, getStaticProps as base } from "../../works/[id]";

export { getStaticPaths };
export const getStaticProps = langStaticProps(Language.jp, base);
export default Page;
