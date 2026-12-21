import { NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";

// 작업물 = 책의 차례 쪽을 펼친 상태
const Works: NextPage = () => {
    return (
        <>
            <SeoHead title="Works" />
            <Book initialRoute="/works" />
        </>
    );
};

export default Works;
