import cb from "classnames/bind";
import BackgroundParticles from "components/backgroundParticles/backgroundParticles";
import Footer from "components/footer/footer";
import Navbar from "components/navbar/navbar";
import ScrollToTopButton from "components/scrollToTopButton/scrollToTopButton";
import SeoHead from "components/seoHead/seoHead";
import useDarkMode from "hooks/useDarkMode";
import { useRouter } from "next/router";
import { HtmlHTMLAttributes, useEffect, useState } from "react";
import { Noto_Sans_KR } from "next/font/google";

import styles from "./layout.module.scss";

const cn = cb.bind(styles);

const notoSansKr = Noto_Sans_KR({
    weight: ["400", "500", "700"],
    subsets: ["latin"],
    display: "swap",
});

interface LayoutProps extends HtmlHTMLAttributes<HTMLDivElement> {
    title?: string;
    description?: string;
    image?: string;
}

const Layout = (props: LayoutProps) => {
    const { title, description, image } = props;
    const router = useRouter();
    useDarkMode();
    const [isLoad, setIsLoad] = useState(false);

    useEffect(() => {
        setIsLoad(true);
    }, [router]);

    return (
        <>
            <SeoHead title={title} description={description} image={image} />
            <div className={notoSansKr.className}>
                <BackgroundParticles />
                <Navbar />
                <div className={cn("container", isLoad && "animated")}>
                    <div
                        className={cn("body", props.className)}
                        data-scroll-container="true"
                    >
                        {props.children}
                    </div>
                </div>
                <Footer />
                <ScrollToTopButton />
            </div>
        </>
    );
};

export default Layout;
