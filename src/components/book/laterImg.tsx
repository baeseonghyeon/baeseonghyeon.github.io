import cb from "classnames/bind";
import { useState } from "react";
import ObjImg from "./objImg";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

// on 이 되면 받기 시작해 다 온 뒤에 떠오르는 그림 — 표지가 쓸 회선을 물건이 나눠 쓰지 않게, 반쯤 받은 그림이 보이지 않게
const LaterImg = ({ name, on, first }: { name: string; on: boolean; first?: boolean }) => {
    const [loaded, setLoaded] = useState(false);
    if (!on) return null;
    return (
        <span className={cn("later", loaded && "later--in")} onLoadCapture={() => setLoaded(true)}>
            <ObjImg name={name} first={first} />
        </span>
    );
};

export default LaterImg;
