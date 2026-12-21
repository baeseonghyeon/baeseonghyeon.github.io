import { NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";

// 소개 = 책의 소개 쪽을 펼친 상태
const Profile: NextPage = () => {
    return (
        <>
            <SeoHead title="Profile" />
            <Book initialRoute="/profile" />
        </>
    );
};

export default Profile;
