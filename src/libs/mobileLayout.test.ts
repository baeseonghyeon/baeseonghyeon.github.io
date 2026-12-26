import { describe, expect, it } from "@jest/globals";
import { MOBILE_LAYOUT, mobileLayout } from "./mobileLayout";

describe("mobileLayout", () => {
    it("높이가 넉넉한 폰은 물건 줄과 당김줄 자리를 남긴다", () => {
        expect(mobileLayout(390, 844, MOBILE_LAYOUT)).toEqual({ w: 358, h: 614, top: 64, row: 104, short: false });
    });

    it("키 작은 폰은 쪽을 키우고 물건 줄을 줄인다", () => {
        expect(mobileLayout(375, 560, MOBILE_LAYOUT)).toEqual({ w: 343, h: 382, top: 52, row: 52, short: true });
    });

    it("넓은 화면에서도 쪽 폭은 460px 를 넘지 않는다", () => {
        expect(mobileLayout(767, 1024, MOBILE_LAYOUT).w).toBe(460);
    });

    it("글자로 바꿔 HTML 에 넣어도 같은 값을 낸다", () => {
        const inlined = new Function("vw", "vh", "m", `return (${mobileLayout.toString()})(vw, vh, m)`);
        expect(inlined(360, 740, MOBILE_LAYOUT)).toEqual(mobileLayout(360, 740, MOBILE_LAYOUT));
    });
});
