import type { FallKind } from "components/book/falling";
import { useEffect, useLayoutEffect, useState } from "react";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

// 그림은 public/img/book 의 파일 이름으로 적는다(예: "mug-tea") — 모바일용 "이름-m" 도 함께 둔다
export interface Season {
    id: string;
    from: string; // "월-일" — 보는 사람 기기의 날짜로, 해마다 되풀이된다
    to: string; // 이날까지 포함. from 보다 앞이면 해를 넘기는 기간(예: 12-30 ~ 01-05)
    wear?: string; // 표지 초상 위에 얹는 차림(모자·수염처럼 달라지는 부분만 있는 투명 그림)
    fall?: FallKind; // 표지에 내리는 것
    object?: string; // 표지일 때 책 옆에 놓는 물건(모바일은 표지 모서리에 작게)
    size?: number; // 물건 폭(책 기준 단위, 안 적으면 260) — 안경 폭이 약 370
    mug?: string; // 커피 대신 놓는 잔
    light?: "candle" | "pumpkin" | "cool"; // 다크 모드 표지의 불빛(book.module.scss .glow--*, .lamp--*)
}

/* 특별한 날의 표지 차림. 새 테마는 여기에 한 줄 더하면 된다(겹치면 앞의 것) — 때가 아니어도 주소에 ?season=id 를 붙이면 미리 볼 수 있다 */
export const SEASONS: Season[] = [
    { id: "newyear", from: "01-01", to: "01-05", object: "season-newyear", size: 310 },
    { id: "spring", from: "04-01", to: "04-10", object: "season-spring", size: 320, fall: "petal" },
    { id: "summer", from: "07-15", to: "08-20", wear: "wear-summer", mug: "mug-tea", light: "cool" },
    { id: "halloween", from: "10-25", to: "10-31", wear: "wear-halloween", object: "season-halloween", size: 330, light: "pumpkin" },
    { id: "xmas", from: "12-01", to: "12-31", wear: "wear-xmas", fall: "snow", object: "season-pinecone", light: "candle" },
];

const pick = (): Season | null => {
    const want = new URLSearchParams(window.location.search).get("season");
    if (want) return SEASONS.find((s) => s.id === want) ?? null;
    const d = new Date();
    const day = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return SEASONS.find((s) => (s.from <= s.to ? day >= s.from && day <= s.to : day >= s.from || day <= s.to)) ?? null;
};

// 미리 만들어 둔 화면에는 날짜가 없으니 브라우저에서 정한다(책이 드러나기 전이라 바뀌는 모습은 보이지 않는다)
export const useSeason = () => {
    const [season, setSeason] = useState<Season | null>(null);
    useBeforePaint(() => setSeason(pick()), []);
    return season;
};
