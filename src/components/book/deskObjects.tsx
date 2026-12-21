import cb from "classnames/bind";
import { useEffect, useRef } from "react";
import { Language } from "interface/enums";
import EngravedIcon, { iconKindOf } from "./engravedIcon";
import { t } from "./bookText";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

// 책상 위 물건마다 하는 일: 커피 = 커피챗, 쪽지 = 연락처, 만년필 = 쓴 글(블로그), 안경 = 크게 보기
export type DeskCard = "coffee" | "note" | "pen" | "glasses";

interface Contact {
    label: string;
    url: string;
}

interface DeskObjectsProps {
    language: Language;
    isMobile: boolean;
    tight: boolean; // 책상이 좁아 쪽지를 내려 둘 때
    hidden: boolean; // 크게 보기·모바일 자리 없음
    reading: boolean;
    onToggleReading: () => void;
    card: DeskCard | null;
    setCard: (c: DeskCard | null) => void;
    mail?: string;
    blog?: string;
    contacts: Contact[];
}

const CLOSE_DELAY = 180; // 물건에서 카드로 마우스를 옮기는 동안 닫히지 않게

/*
 * 물건의 뜻은 카드 한 장으로 말한다.
 * - PC: 물건에 올리면 바로 카드가 뜨고, 누르면 그 물건이 하는 일(블로그 열기·크게 보기)을 한다.
 * - 모바일: 누르면 카드가 뜨고, 카드 안 단추로 일을 한다.
 * 쪽지는 PC 에선 연락처가 이미 적혀 있어 카드가 없고, 모바일에선 카드에 연락처를 보여 준다.
 */
const DeskObjects = (props: DeskObjectsProps) => {
    const { language, isMobile, tight, hidden, reading, onToggleReading, card, setCard, mail, blog, contacts } =
        props;
    const L = (k: Parameters<typeof t>[0]) => t(k, language);
    const cardRef = useRef<HTMLDivElement>(null);
    const objsRef = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<number>();

    const keepOpen = () => window.clearTimeout(closeTimer.current);
    const closeSoon = () => {
        keepOpen();
        closeTimer.current = window.setTimeout(() => setCard(null), CLOSE_DELAY);
    };
    useEffect(() => () => window.clearTimeout(closeTimer.current), []);

    // 모바일: 카드·물건 밖을 누르면 닫는다
    useEffect(() => {
        if (!card || !isMobile) return;
        const onDown = (e: PointerEvent) => {
            if (objsRef.current?.contains(e.target as Node)) return;
            setCard(null);
        };
        document.addEventListener("pointerdown", onDown);
        return () => document.removeEventListener("pointerdown", onDown);
    }, [card, isMobile, setCard]);

    // PC 는 올리면·키보드로 고르면 뜨고, 모바일은 누르면 뜬다(다시 누르면 닫힘)
    const trigger = (kind: DeskCard) =>
        isMobile
            ? {
                  onClick: (e: React.MouseEvent) => {
                      e.preventDefault();
                      setCard(card === kind ? null : kind);
                  },
              }
            : {
                  onMouseEnter: () => {
                      keepOpen();
                      setCard(kind);
                  },
                  onMouseLeave: closeSoon,
                  onFocus: () => {
                      keepOpen();
                      setCard(kind);
                  },
                  onBlur: (e: React.FocusEvent) => {
                      if (!cardRef.current?.contains(e.relatedTarget as Node)) closeSoon();
                  },
              };

    const contactList = (
        <div className={cn("note")}>
            {contacts.map((c) => {
                const kind = iconKindOf(c.label, c.url);
                return (
                    <a key={c.url} href={c.url} target="_blank" rel="noreferrer">
                        {kind && <EngravedIcon kind={kind} size={20} />}
                        <span>{c.label}</span>
                    </a>
                );
            })}
        </div>
    );

    const cards: Record<DeskCard, { kicker: string; title: string; body: React.ReactNode; cta?: React.ReactNode }> = {
        coffee: {
            kicker: L("coffee"),
            title: L("coffeeTitle"),
            body: L("coffeeBody"),
            cta: mail && (
                <a className={cn("chat__cta")} href={`${mail}?subject=${encodeURIComponent(L("coffeeSubject"))}`}>
                    <EngravedIcon kind="mail" size={18} />
                    <span>{L("coffeeCta")}</span>
                </a>
            ),
        },
        pen: {
            kicker: L("pen"),
            title: L("penTitle"),
            body: L("penBody"),
            cta: blog && (
                <a className={cn("chat__cta")} href={blog} target="_blank" rel="noreferrer">
                    <EngravedIcon kind="velog" size={18} />
                    <span>{L("penCta")}</span>
                </a>
            ),
        },
        glasses: {
            kicker: L("glasses"),
            title: L("glassesTitle"),
            body: L(isMobile ? "glassesBodyMobile" : "glassesBody"),
            cta: (
                <button
                    type="button"
                    className={cn("chat__cta")}
                    onClick={() => {
                        setCard(null);
                        onToggleReading();
                    }}
                >
                    <span>{L(reading ? "glassesOff" : "glassesCta")}</span>
                </button>
            ),
        },
        note: {
            kicker: L("noteLabel"),
            title: L("noteTitle"),
            body: contactList,
        },
    };

    // 마지막으로 연 카드 내용은 닫히는 동안에도 남겨 둔다(사라지는 모습까지 그리기 위해)
    const shown = useRef<DeskCard>("coffee");
    if (card) shown.current = card;
    const c = cards[shown.current];

    return (
        <div
            ref={objsRef}
            className={cn(
                "objs",
                tight && "objs--tight",
                hidden && "objs--reading",
                isMobile && "objs--mobile",
            )}
        >
            {/* 커피 = 커피챗 */}
            <button
                type="button"
                className={cn("obj", "obj--mug", card === "coffee" && "is-open")}
                aria-label={L("coffee")}
                aria-expanded={card === "coffee"}
                aria-controls="desk-card"
                {...trigger("coffee")}
            >
                <img src="/img/book/mug.webp" alt="" />
            </button>

            {/* 쪽지 = 연락처 */}
            {isMobile ? (
                <button
                    type="button"
                    className={cn("obj", "obj--note", card === "note" && "is-open")}
                    aria-label={L("noteLabel")}
                    aria-expanded={card === "note"}
                    aria-controls="desk-card"
                    {...trigger("note")}
                >
                    <img src="/img/book/note.webp" alt="" />
                </button>
            ) : (
                <div className={cn("obj", "obj--note")} aria-label={L("noteLabel")}>
                    <img src="/img/book/note.webp" alt="" />
                    {contactList}
                </div>
            )}

            {/* 만년필 = 쓴 글(블로그) — PC 는 누르면 블로그로 */}
            {blog && (
                <a
                    className={cn("obj", "obj--pen", card === "pen" && "is-open")}
                    href={blog}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={L("pen")}
                    aria-controls="desk-card"
                    {...trigger("pen")}
                >
                    <img src="/img/book/pen.webp" alt="" />
                </a>
            )}

            {/* 안경 = 크게 보기 — PC 는 누르면 켜고 끈다 */}
            <button
                type="button"
                className={cn("obj", "obj--glasses", card === "glasses" && "is-open")}
                aria-label={L("glasses")}
                aria-pressed={reading}
                aria-controls="desk-card"
                {...trigger("glasses")}
                {...(isMobile
                    ? {}
                    : {
                          onClick: () => {
                              setCard(null);
                              onToggleReading();
                          },
                      })}
            >
                <img src="/img/book/glasses.webp" alt="" />
            </button>

            {/* 카드는 늘 그려 두고 열고 닫을 때 모두 움직인다(닫힌 동안은 보이지도, 눌리지도 않는다) */}
            <div
                id="desk-card"
                ref={cardRef}
                className={cn("chat", `chat--${shown.current}`, card && "chat--open")}
                role="dialog"
                aria-label={c.title}
                aria-hidden={!card}
                onMouseEnter={isMobile ? undefined : keepOpen}
                onMouseLeave={isMobile ? undefined : closeSoon}
            >
                <div className={cn("chat__kicker")}>{c.kicker}</div>
                <div className={cn("chat__title")}>{c.title}</div>
                <div className={cn("chat__body")}>{c.body}</div>
                {c.cta}
                {isMobile && (
                    <button
                        type="button"
                        className={cn("chat__close")}
                        onClick={() => setCard(null)}
                        aria-label={L("close")}
                    >
                        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                            <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
};

export default DeskObjects;
