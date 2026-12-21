import cb from "classnames/bind";
import { Fragment } from "react";
import { ProfileDTO } from "interface/dto/profile";
import { Language } from "interface/enums";
import { getLocalizedText } from "libs/languageHelper";
import { convertImgurUrlToDirectLink } from "libs/textParser";
import YoutubeVideo from "components/youtubeVideo/youtubeVideo";
import { BookPage } from "./buildPages";
import { roleText, t } from "./bookText";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

interface Props {
    page: BookPage;
    pages: BookPage[];
    profile: ProfileDTO | null;
    language: Language;
    // 화면 근처 쪽만 그림·영상을 불러온다
    isNear: boolean;
    onGo: (pageIndex: number) => void;
}

const pad2 = (n?: number) => String(n ?? 0).padStart(2, "0");

const imageSrc = (url: string) => convertImgurUrlToDirectLink(url);

// 작업물 첫 그림: 썸네일 → 첫 이미지 순
const workThumb = (page: BookPage) =>
    page.work?.thumbUrl || page.work?.image?.[0]?.url || null;

const BookPageContent = (props: Props) => {
    const { page, pages, profile, language, isNear, onGo } = props;
    const L = (c: Parameters<typeof getLocalizedText>[0]) =>
        getLocalizedText(c, language);
    const indexOf = (key: string) => pages.findIndex((p) => p.key === key);
    const profileText = (key: string) =>
        profile?.text.find((x) => x.common === key);
    const profileList = (key: string) =>
        profile?.list.find((x) => x.title.toLowerCase() === key.toLowerCase());

    switch (page.kind) {
        case "cover": {
            const lead = profileText("bae-seonghyeon");
            return (
                <div className={cn("pg", "pg--cover")}>
                    <div className={cn("eyebrow")}>PORTFOLIO · 2018 — 2026</div>
                    <div>
                        <img
                            className={cn("cover__portrait")}
                            src="/img/book/portrait.jpg"
                            alt={t("name", language)}
                        />
                        <h1 className={cn("cover__name")}>
                            {t("name", language)}
                        </h1>
                        <div className={cn("cover__sub")}>
                            {t("nameSub", language)}
                        </div>
                    </div>
                    <div className={cn("cover__lead")}>
                        {lead ? L(lead) : null}
                        <button
                            type="button"
                            className={cn("link")}
                            onClick={() => onGo(1)}
                        >
                            → {t("open", language)}
                        </button>
                    </div>
                </div>
            );
        }

        case "contents": {
            const workLefts = pages
                .map((p, i) => ({ p, i }))
                .filter(({ p }) => p.kind === "workLeft");
            let lastYear = "";
            return (
                <div className={cn("pg")}>
                    <h2 className={cn("pg__title")}>{t("contents", language)}</h2>
                    <div className={cn("pg__hint")}>
                        {t("contentsHint", language)}
                    </div>
                    <div className={cn("toc")}>
                        {(["about", "experience", "skills"] as const).map(
                            (k) => (
                                <button
                                    type="button"
                                    className={cn("toc__row")}
                                    key={k}
                                    onClick={() => onGo(indexOf(k))}
                                >
                                    <span className={cn("toc__no")}>§</span>
                                    <span className={cn("toc__title")}>
                                        {t(k, language)}
                                    </span>
                                    <span className={cn("leader")} />
                                    <span className={cn("toc__page")}>
                                        {indexOf(k)}
                                    </span>
                                </button>
                            ),
                        )}
                        {workLefts.map(({ p, i }) => {
                            const year = p.work!.info.date.slice(0, 4);
                            const showYear = year !== lastYear;
                            lastYear = year;
                            return (
                                <Fragment key={p.key}>
                                    {showYear && (
                                        <div className={cn("toc__year")}>
                                            {year}
                                        </div>
                                    )}
                                    <button
                                        type="button"
                                        className={cn("toc__row")}
                                        onClick={() => onGo(i)}
                                    >
                                        <span className={cn("toc__no")}>
                                            {pad2(p.workNo)}
                                        </span>
                                        <span className={cn("toc__title")}>
                                            {L(p.work!.title)}
                                        </span>
                                        <span className={cn("leader")} />
                                        <span className={cn("toc__page")}>
                                            {i}
                                        </span>
                                    </button>
                                </Fragment>
                            );
                        })}
                    </div>
                </div>
            );
        }

        case "about": {
            const lead = profileText("bae-seonghyeon");
            const about = profileText("about");
            return (
                <div className={cn("pg")}>
                    <h2 className={cn("pg__title")}>{t("about", language)}</h2>
                    {lead && <p className={cn("about__lead")}>{L(lead)}</p>}
                    {about && <p className={cn("body")}>{L(about)}</p>}
                </div>
            );
        }

        case "experience": {
            const list = profileList("experience");
            return (
                <div className={cn("pg")}>
                    <h2 className={cn("pg__title")}>
                        {t("experience", language)}
                    </h2>
                    <div className={cn("rows")}>
                        {list?.listData.map((item, i) => (
                            <div className={cn("row")} key={i}>
                                {item.url ? (
                                    <a
                                        href={item.url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        {L({ ...item.title, common: undefined })}
                                    </a>
                                ) : (
                                    <span>
                                        {L({ ...item.title, common: undefined })}
                                    </span>
                                )}
                                <span className={cn("leader")} />
                                <span className={cn("row__meta")}>
                                    {item.title.common}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }

        case "skills": {
            const groups = ["Skills", "Additional Skills"]
                .map((k) => profileList(k))
                .filter(Boolean);
            return (
                <div className={cn("pg")}>
                    <h2 className={cn("pg__title")}>{t("skills", language)}</h2>
                    <dl className={cn("skills")}>
                        {groups.flatMap((g) =>
                            g!.listData.map((item, i) => (
                                <Fragment key={`${g!.title}-${i}`}>
                                    <dt>{L({ ...item.title, common: undefined })}</dt>
                                    <dd>{item.title.common}</dd>
                                </Fragment>
                            )),
                        )}
                    </dl>
                </div>
            );
        }

        case "workLeft": {
            const thumb = workThumb(page);
            return (
                <div className={cn("pg", "pg--workLeft")}>
                    <div className={cn("work__no", !thumb && "work__no--big")}>
                        {pad2(page.workNo)}
                    </div>
                    {thumb && isNear ? (
                        <figure className={cn("plate", "plate--main")}>
                            <img src={imageSrc(thumb)} alt={L(page.work!.title)} />
                        </figure>
                    ) : (
                        <div className={cn("work__date")}>
                            {page.work!.info.date}
                        </div>
                    )}
                </div>
            );
        }

        case "workRight": {
            const work = page.work!;
            const firstMedia = indexOf(`${page.workId}-v0`) > -1
                ? indexOf(`${page.workId}-v0`)
                : indexOf(`${page.workId}-i0`);
            return (
                <div className={cn("pg", "pg--workRight")}>
                    <div className={cn("eyebrow")}>
                        {work.info.date} · {work.info.category.join(", ")}
                    </div>
                    <h2 className={cn("work__title")}>{L(work.title)}</h2>
                    <div className={cn("work__desc")}>
                        {L(work.description)
                            .split("\n")
                            .filter(Boolean)
                            .map((line, i) => (
                                <p key={i}>{line}</p>
                            ))}
                    </div>
                    <div className={cn("work__meta")}>
                        <div>
                            <span className={cn("muted")}>
                                {t("role", language)}
                            </span>{" "}
                            {work.info.role
                                .map((r) => roleText(r, language))
                                .join(" · ")}
                            {work.info.team && (
                                <>
                                    {"  "}
                                    <span className={cn("muted")}>
                                        {t("team", language)}
                                    </span>{" "}
                                    {L(work.info.team)}
                                </>
                            )}
                        </div>
                        <div>
                            <span className={cn("muted")}>
                                {t("stack", language)}
                            </span>{" "}
                            {work.info.stack.join(" · ")}
                        </div>
                        {work.link && work.link.length > 0 && (
                            <div className={cn("work__links")}>
                                {work.link.map((link) => (
                                    <a
                                        key={link.url}
                                        href={link.url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        {link.name ? L(link.name) : link.type} ↗
                                    </a>
                                ))}
                            </div>
                        )}
                        {firstMedia > -1 && (
                            <button
                                type="button"
                                className={cn("link")}
                                onClick={() => onGo(firstMedia)}
                            >
                                {t("more", language)}
                            </button>
                        )}
                    </div>
                </div>
            );
        }

        case "image":
        case "video": {
            const caption = `${t(
                page.kind === "video" ? "video" : "figure",
                language,
            )} ${page.figNo}. ${L(page.work!.title)}`;
            return (
                <div className={cn("pg", "pg--plate")}>
                    <figure className={cn("plate", "plate--full")}>
                        {isNear &&
                            (page.kind === "video" ? (
                                <YoutubeVideo
                                    iframeClassName={cn("plate__video")}
                                    skeletonClassName={cn("plate__video")}
                                    link={page.media!.url}
                                />
                            ) : (
                                <img
                                    src={imageSrc(page.media!.url)}
                                    alt={caption}
                                    loading="lazy"
                                />
                            ))}
                    </figure>
                    <figcaption className={cn("plate__caption")}>
                        {caption}
                    </figcaption>
                </div>
            );
        }

        case "contact": {
            const list = profileList("contact");
            const colophon = profileText("description");
            return (
                <div className={cn("pg", "pg--contact")}>
                    <h2 className={cn("pg__title")}>{t("contact", language)}</h2>
                    <div className={cn("contact")}>
                        {list?.listData.map((item, i) => (
                            <a
                                key={i}
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                            >
                                {L(item.title)} →
                            </a>
                        ))}
                    </div>
                    {colophon && (
                        <p className={cn("colophon")}>{L(colophon)}</p>
                    )}
                </div>
            );
        }

        case "back":
            return (
                <div className={cn("pg", "pg--back")}>
                    <span>{t("end", language)}</span>
                </div>
            );

        default:
            return <div className={cn("pg")} />;
    }
};

export default BookPageContent;
