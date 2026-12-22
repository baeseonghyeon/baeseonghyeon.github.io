import type { GetStaticProps, NextPage } from "next";
import Book from "components/book/book";
import SeoHead, { SITE_URL } from "components/seoHead/seoHead";
import profileJson from "data/profile.json";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

interface HomeProps extends BookStaticProps {
    // 공개 프로필 주소(링크드인·깃허브·벨로그 등) — 메일 주소는 넣지 않는다
    sameAs: string[];
}

// 첫 화면 = 책 표지
const Home: NextPage<HomeProps> = ({ sameAs, initialProfile, initialWorks }) => {
    // 검색엔진용 인물 정보(JSON-LD)
    const person = {
        "@context": "https://schema.org",
        "@type": "Person",
        name: "배성현",
        alternateName: ["Bae Seonghyeon", "ペ・ソンヒョン"],
        url: `${SITE_URL}/`,
        jobTitle: "Software Engineer / Technical Lead",
        sameAs,
    };
    return (
        <>
            <SeoHead jsonLd={person} />
            <Book initialRoute="/" initialProfile={initialProfile} initialWorks={initialWorks} />
        </>
    );
};

export const getStaticProps: GetStaticProps<HomeProps> = async () => {
    // 연락처 목록 중 웹 주소만(mailto 제외)
    const contact = profileJson.list.find((x) => x.title.toLowerCase() === "contact");
    const sameAs = (contact?.listData ?? [])
        .map((x) => (x as { url?: string }).url)
        .filter((url): url is string => !!url && /^https?:\/\//.test(url));
    return { props: { sameAs, ...bookStaticProps() } };
};

export default Home;
