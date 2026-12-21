import type { NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";

// 첫 화면 = 책 표지
const Home: NextPage = () => {
    return (
        <>
            <SeoHead />
            <Book initialRoute="/" />
        </>
    );
};

export default Home;
