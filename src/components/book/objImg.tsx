import { MOBILE_QUERY } from "libs/mobileView";

// 글꼴·초상화를 먼저 받게 책상 물건은 뒤로 미룬다(이 React 판의 타입에는 없는 속성이라 펼쳐 넣는다)
export const LATER = { fetchpriority: "low" };

// public/img/book 의 그림 — 모바일은 작게 놓으니 작은 그림(이름-m)을 받는다(PC 는 원래 크기)
const ObjImg = ({ name, alt = "", first }: { name: string; alt?: string; first?: boolean }) => (
    <picture>
        <source media={MOBILE_QUERY} srcSet={`/img/book/${name}-m.webp`} />
        <img src={`/img/book/${name}.webp`} alt={alt} {...(first ? {} : LATER)} />
    </picture>
);

export default ObjImg;
