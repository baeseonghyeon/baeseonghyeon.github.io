import { MOBILE_QUERY } from "libs/mobileView";

// 글꼴·초상화를 먼저 받게 책상 물건은 뒤로 미룬다(이 React 판의 타입에는 없는 속성이라 펼쳐 넣는다)
const LATER = { fetchpriority: "low" };

// public/img/book 의 그림 — 모바일은 작게 놓으니 작은 그림을 받는다(PC 는 원래 크기).
// 이름-s(가로 300)는 화면 배율 2 이하, 이름-m(가로 420 안팎)은 배율 3 인 폰이나 넓은 모바일 화면이 고른다.
// sizes 는 놓이는 폭 — 표지 초상(first)은 150px, 책상 물건은 가장 큰 잔이 화면 폭의 38%
const ObjImg = ({ name, alt = "", first }: { name: string; alt?: string; first?: boolean }) => (
    <picture>
        <source
            media={MOBILE_QUERY}
            srcSet={`/img/book/${name}-s.webp 300w, /img/book/${name}-m.webp 420w`}
            sizes={first ? "150px" : "38vw"}
        />
        <img src={`/img/book/${name}.webp`} alt={alt} {...(first ? {} : LATER)} />
    </picture>
);

export default ObjImg;
