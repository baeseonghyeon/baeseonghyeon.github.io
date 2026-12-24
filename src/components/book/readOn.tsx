import cb from "classnames/bind";
import { useEffect, useRef, useState } from "react";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

/**
 * 「(뒷장에 계속…)」 — 작업 설명이 다른 쪽으로 이어질 때 본문 바로 아래에 놓는다.
 * 글이 끊기는 줄은 화면 크기·언어마다 달라, 첫 단(이 쪽)에 보이는 마지막 줄의 아래를 재서 자리를 잡는다.
 */
const ReadOn = ({ label, shown, onClick, deps }: { label: string; shown: boolean; onClick: () => void; deps: unknown[] }) => {
    const ref = useRef<HTMLButtonElement>(null);
    const [top, setTop] = useState<number>();
    useEffect(() => {
        const place = () => {
            const face = ref.current?.parentElement;
            const flow = face?.querySelector("[data-work-flow]");
            if (!face || !flow || !face.offsetHeight) return;
            const page = face.getBoundingClientRect();
            const col = flow.getBoundingClientRect();
            const k = page.height / face.offsetHeight || 1; // 책 배율
            const range = document.createRange();
            const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
            let bottom = 0;
            while (walker.nextNode()) {
                range.selectNodeContents(walker.currentNode);
                Array.from(range.getClientRects()).forEach((r) => {
                    const x = (r.left + r.right) / 2;
                    if (r.height > 0 && x > col.left && x < col.right) bottom = Math.max(bottom, r.bottom); // 옆 단(이어지는 쪽)은 뺀다
                });
            }
            if (bottom) setTop(Math.round((bottom - page.top) / k) + 8);
        };
        place();
        const id = window.setTimeout(place, 200); // 글자 크기를 맞춘 뒤 한 번 더
        document.fonts?.addEventListener?.("loadingdone", place);
        return () => {
            window.clearTimeout(id);
            document.fonts?.removeEventListener?.("loadingdone", place);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return (
        <button
            ref={ref}
            type="button"
            className={cn("readOn")}
            style={top === undefined ? { visibility: "hidden" } : { top }}
            onClick={onClick}
            {...(shown ? {} : { tabIndex: -1, "aria-hidden": true })}
        >
            {label}
        </button>
    );
};

export default ReadOn;
