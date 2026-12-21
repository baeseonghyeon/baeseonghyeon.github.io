import cb from "classnames/bind";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ProfileDTO } from "interface/dto/profile";
import { Language } from "interface/enums";
import { getLocalizedText } from "libs/languageHelper";
import { BookPage, PlateItem, workCover, youtubeId, youtubePoster } from "./buildPages";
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

// imgur 원본(수 MB PNG) 대신 긴 변 1024px JPEG 를 받는다(h = huge thumbnail)
const imageSrc = (url: string) => {
    const m = url.match(/^https?:\/\/(?:www\.)?imgur\.com\/(?:gallery\/|a\/)?([a-zA-Z0-9]+)$/);
    return m ? `https://i.imgur.com/${m[1]}h.jpg` : url;
};

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * 글이 쪽 안에 다 들어가도록 글자 크기를 조금씩 줄인다(언어마다 글 길이가 달라서).
 * 담는 상자는 높이가 정해져 있어야 하고, 안쪽 글 크기는 em 으로 잡는다.
 */
const useFitText = (base: number, min: number, active: boolean, deps: unknown[]) => {
    const ref = useRef<HTMLDivElement>(null);
    useIsoLayoutEffect(() => {
        const el = ref.current;
        if (!el || !active) return; // 화면 근처 쪽만 맞춘다
        const fit = () => {
            let size = base;
            el.style.fontSize = `${size}px`;
            while (el.scrollHeight > el.clientHeight + 1 && size > min) {
                size -= 0.5;
                el.style.fontSize = `${size}px`;
            }
        };
        fit();
        document.fonts?.ready.then(fit);
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return ref;
};

// 영상 도판: 표지 그림을 먼저 보이고, 누르면 그 자리에서 재생
const VideoPlate = ({ url, title, isNear, language }: { url: string; title: string; isNear: boolean; language: Language }) => {
    const [playing, setPlaying] = useState(false);
    useEffect(() => {
        if (!isNear) setPlaying(false);
    }, [isNear]);
    const id = youtubeId(url);
    const poster = youtubePoster(url);
    if (!id || !isNear) return <div className={cn("plate__frame", "plate__frame--video")} />;
    return (
        <div className={cn("plate__frame", "plate__frame--video")}>
            {playing ? (
                <iframe
                    src={`https://www.youtube.com/embed/${id}?autoplay=1&rel=0`}
                    title={title}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                />
            ) : (
                <button type="button" className={cn("plate__play")} onClick={() => setPlaying(true)} aria-label={t("play", language)}>
                    {poster && <img src={poster} alt="" loading="lazy" decoding="async" />}
                    <span className={cn("plate__playIcon")} />
                </button>
            )}
        </div>
    );
};

const BookPageContent = (props: Props) => {
    const { page, pages, profile, language, isNear, onGo } = props;
    const L = (c: Parameters<typeof getLocalizedText>[0]) =>
        getLocalizedText(c, language);
    const indexOf = (key: string) => pages.findIndex((p) => p.key === key);
    const profileText = (key: string) =>
        profile?.text.find((x) => x.common === key);
    const profileList = (key: string) =>
        profile?.list.find((x) => x.title.toLowerCase() === key.toLowerCase());

    // 쪽마다 길이가 바뀌는 글 상자 (작업 설명·표지 소개)
    const fitRef = useFitText(page.kind === "cover" ? 14 : 15, 11.5, isNear, [page.key, language, profile, isNear]);

    switch (page.kind) {
        case "cover": {
            const lead = profileText("bae-seonghyeon");
            return (
                <div className={cn("pg", "pg--cover")}>
                    <div className={cn("cover__rule")} aria-hidden />
                    <img
                        className={cn("cover__portrait")}
                        src="/img/book/portrait.webp"
                        alt={t("name", language)}
                    />
                    <h1 className={cn("cover__name")}>{t("name", language)}</h1>
                    <div className={cn("cover__sub")}>{t("nameSub", language)}</div>
                    <div className={cn("cover__orn")} aria-hidden />
                    <div className={cn("cover__lead")} ref={fitRef}>
                        {lead ? <p>{L(lead)}</p> : null}
                    </div>
                    <div className={cn("cover__years")}>2018 — 2026</div>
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

        // 작업물 왼쪽 = 번호·제목·설명(글)
        case "workLeft": {
            const work = page.work!;
            const [lead, ...rest] = L(work.description)
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean);
            return (
                <div className={cn("pg", "pg--workText")}>
                    <div className={cn("work__head")}>
                        <span className={cn("work__no")}>{pad2(page.workNo)}</span>
                        <div className={cn("work__kicker")}>
                            <span>{work.info.date}</span>
                            <span>{work.info.category.join(" · ")}</span>
                        </div>
                    </div>
                    <h2 className={cn("work__title")}>{L(work.title)}</h2>
                    <div className={cn("work__body")} ref={fitRef}>
                        {lead && <p className={cn("work__lead")}>{lead}</p>}
                        {rest.map((line, i) => (
                            <p key={i}>{line}</p>
                        ))}
                    </div>
                </div>
            );
        }

        // 작업물 오른쪽 = 대표 도판·사실(역할·팀·기술·링크)
        case "workRight": {
            const work = page.work!;
            const cover = workCover(work);
            const firstPlates = indexOf(`${page.workId}-m0`);
            return (
                <div className={cn("pg", "pg--workSide")}>
                    {cover && (
                        <figure className={cn("plate", "plate--main")}>
                            {firstPlates > -1 ? (
                                <button type="button" className={cn("plate__frame", "plate__frame--main")} onClick={() => onGo(firstPlates)}>
                                    {isNear && <img src={imageSrc(cover.src)} alt={L(work.title)} decoding="async" />}
                                    {cover.video && <span className={cn("plate__playIcon")} />}
                                </button>
                            ) : (
                                <div className={cn("plate__frame", "plate__frame--main")}>
                                    {isNear && <img src={imageSrc(cover.src)} alt={L(work.title)} decoding="async" />}
                                </div>
                            )}
                        </figure>
                    )}
                    <dl className={cn("facts")}>
                        <dt>{t("role", language)}</dt>
                        <dd>{work.info.role.map((r) => roleText(r, language)).join(" · ")}</dd>
                        {work.info.team && (
                            <>
                                <dt>{t("team", language)}</dt>
                                <dd>{L(work.info.team)}</dd>
                            </>
                        )}
                        <dt>{t("stack", language)}</dt>
                        <dd>{work.info.stack.join(" · ")}</dd>
                        {work.link && work.link.length > 0 && (
                            <>
                                <dt>{t("links", language)}</dt>
                                <dd className={cn("facts__links")}>
                                    {work.link.map((link) => (
                                        <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
                                            {link.name ? L(link.name) : link.type} ↗
                                        </a>
                                    ))}
                                </dd>
                            </>
                        )}
                    </dl>
                    {firstPlates > -1 && (
                        <button type="button" className={cn("link")} onClick={() => onGo(firstPlates)}>
                            {t("more", language)}
                        </button>
                    )}
                </div>
            );
        }

        case "plates": {
            const title = L(page.work!.title);
            const label = (p: PlateItem) =>
                `${t(p.type === "video" ? "video" : "figure", language)} ${p.figNo}`;
            return (
                <div className={cn("pg", "pg--plates")}>
                    <div className={cn("plates", `plates--${page.layout}`)}>
                        {page.plates!.map((p) => (
                            <figure key={p.figNo} className={cn("plate", "plate--item")}>
                                {p.type === "video" ? (
                                    <VideoPlate url={p.media.url} title={`${label(p)}. ${title}`} isNear={isNear} language={language} />
                                ) : (
                                    <div className={cn("plate__frame")}>
                                        {isNear && <img src={imageSrc(p.media.url)} alt={`${label(p)}. ${title}`} loading="lazy" />}
                                    </div>
                                )}
                                <figcaption className={cn("plate__caption")}>{label(p)}</figcaption>
                            </figure>
                        ))}
                    </div>
                    <div className={cn("plates__running")}>
                        {pad2(page.workNo)} · {title}
                    </div>
                </div>
            );
        }

        case "contact": {
            const list = profileList("contact");
            const colophon = profileText("description");
            const mail = list?.listData.find((x) => x.url?.startsWith("mailto:"))?.url;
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
                    {mail && (
                        <div className={cn("contact__coffee")}>
                            <div className={cn("contact__coffeeTitle")}>{t("coffeeTitle", language)}</div>
                            <p>{t("coffeeBody", language)}</p>
                            <a href={`${mail}?subject=${encodeURIComponent(t("coffeeSubject", language))}`}>{t("coffeeCta", language)}</a>
                        </div>
                    )}
                    {colophon && (
                        <p className={cn("colophon")}>{L(colophon)}</p>
                    )}
                </div>
            );
        }

        case "back":
            return (
                <div className={cn("pg", "pg--back")}>
                    {/* 끝 페이지 삽화 — 아직 쓸 잉크가 남은 잉크병 */}
                    {isNear && <img className={cn("back__art")} src="/img/book/ink.webp" alt="" decoding="async" />}
                    <p className={cn("back__line")}>{t("nextChapter", language)}</p>
                    <span className={cn("back__end")}>{t("end", language)}</span>
                </div>
            );

        default:
            return <div className={cn("pg")} />;
    }
};

export default BookPageContent;
