// 한 쪽씩 보여 주는 모바일 배치를 쓰는 화면 — 좁은 화면이거나, 옆으로 눕힌 휴대폰(납작하고 손가락으로 쓰는 화면).
// book.module.scss 의 book-mobile 과 같은 조건이어야 한다
export const MOBILE_QUERY =
    "(max-width: 767px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)";

export const isMobileView = () => window.matchMedia(MOBILE_QUERY).matches;
