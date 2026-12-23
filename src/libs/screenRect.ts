// 요소가 화면에서 실제로 차지하는 자리(누른 자리 clientX·clientY 와 같은 좌표).
// 사파리 18 까지는 css zoom 이 걸린 요소의 getBoundingClientRect 를 확대 전 크기로 돌려준다 — 그대로 누른 자리와 견주면
// 넘기는 구역이 책 밖으로 어긋나 아이패드에서 눌러도 쪽이 넘어가지 않았다. 그런 브라우저에서만 배율을 곱해 되돌린다
let raw: boolean | undefined;
const isRaw = () => {
    if (raw === undefined) {
        const probe = document.createElement("div");
        probe.style.cssText = "position:absolute;visibility:hidden;width:10px;height:10px;zoom:2";
        document.body.appendChild(probe);
        raw = Math.round(probe.getBoundingClientRect().width) === 10;
        probe.remove();
    }
    return raw;
};

export const screenRect = (el: Element): DOMRect => {
    const r = el.getBoundingClientRect();
    if (!isRaw()) return r;
    let k = 1;
    for (let e: Element | null = el; e; e = e.parentElement) k *= parseFloat(getComputedStyle(e).getPropertyValue("zoom")) || 1;
    return new DOMRect(r.left * k, r.top * k, r.width * k, r.height * k);
};
