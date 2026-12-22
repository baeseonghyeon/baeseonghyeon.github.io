// 일본어 주소(/ja/…) — 한국어 페이지와 같은 화면, 언어만 다르다
import { Language } from "interface/enums";
import { langStaticProps } from "libs/langPages";
import Page, { getStaticProps as base } from "../../profile/index";

export const getStaticProps = langStaticProps(Language.jp, base);
export default Page;
