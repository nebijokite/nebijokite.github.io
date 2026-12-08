import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import PasswordGate from "./PasswordGate";

/* ---------- цвета тегов ---------- */
const PALETTE = ["#8FA8FF", "#C3A2FF", "#FF9FCB", "#FFB57A", "#7FE3AE", "#6FD9EA", "#F3DB78"];

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Один и тот же тег всегда одного цвета, а внутри проекта цвета не повторяются
function colorize(tags = []) {
  const used = new Set();
  return tags.map((tag) => {
    let i = hash(tag) % PALETTE.length;
    while (used.has(i) && used.size < PALETTE.length) i = (i + 1) % PALETTE.length;
    used.add(i);
    return { tag, color: PALETTE[i] };
  });
}

/* ---------- разбор данных проекта ---------- */
const paragraphs = (text = "") => text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);

// Цели берём из блока «Задача»: абзацы, начинающиеся с «—»
function deriveGoals(project) {
  if (project.goals?.length) return project.goals;
  const secs = project.sections || [];
  const h = secs.findIndex((b) => b.type === "heading" && /задач|цел/i.test(b.text));
  if (h < 0) return [];
  const t = secs.slice(h + 1).find((b) => b.type === "text");
  if (!t) return [];
  return paragraphs(t.text)
    .filter((p) => p.startsWith("—"))
    .map((p) => {
      const body = p.replace(/^—\s*/, "");
      const dot = body.indexOf(". ");
      return dot > 0
        ? { title: body.slice(0, dot), text: body.slice(dot + 2) }
        : { title: body, text: "" };
    });
}

// Подробное описание: блоки группируются по заголовкам
function groupSections(sections = []) {
  const out = [];
  let cur = null;
  sections.forEach((b) => {
    if (b.type === "heading") {
      cur = { id: `pm-s${out.length}`, title: b.text, blocks: [] };
      out.push(cur);
    } else {
      if (!cur) { cur = { id: `pm-s${out.length}`, title: "", blocks: [] }; out.push(cur); }
      cur.blocks.push(b);
    }
  });
  return out;
}

/* ---------- блоки ---------- */
function Img({ src, alt }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <div className="pm__ph">Изображение</div>;
  return <img src={src} alt={alt || ""} loading="lazy" onError={() => setBad(true)} />;
}

function Text({ text }) {
  return paragraphs(text).map((p, i) => {
    if (p.startsWith("—")) {
      const body = p.replace(/^—\s*/, "");
      const dot = body.indexOf(". ");
      return (
        <p className="pm__p pm__p--point" key={i}>
          {dot > 0 ? <><strong>{body.slice(0, dot + 1)}</strong> {body.slice(dot + 2)}</> : body}
        </p>
      );
    }
    return <p className="pm__p" key={i}>{p}</p>;
  });
}

function Block({ block }) {
  switch (block.type) {
    case "text": return <Text text={block.text} />;
    case "list": return <ul className="pm__ul">{block.items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
    case "image":
      return (
        <figure className="pm__fig">
          <Img src={block.src} alt={block.alt} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case "images":
      return (
        <div className="pm__gallery">
          {block.items.map((it, i) => (
            <figure className="pm__fig" key={i}>
              <Img src={it.src} alt={it.alt} />
              {it.caption && <figcaption>{it.caption}</figcaption>}
            </figure>
          ))}
        </div>
      );
    default: return null;
  }
}

/* ---------- доступ к закрытым проектам ---------- */
const storage = {
  get: (k) => { try { return sessionStorage.getItem(k) === "1"; } catch { return false; } },
  set: (k) => { try { sessionStorage.setItem(k, "1"); } catch { /* приватный режим */ } },
};

/* ---------- модалка ---------- */
export default function ProjectModal({ project, onClose }) {
  const sheet = useRef(null);
  const scroller = useRef(null);
  const closeBtn = useRef(null);
  const [unlockedNow, setUnlockedNow] = useState(() => new Set());

  const unlocked = !project || !project.protected || unlockedNow.has(project.id) || storage.get(`unlocked:${project.id}`);

  const tags = useMemo(() => colorize(project?.tags), [project]);
  const goals = useMemo(() => (project ? deriveGoals(project) : []), [project]);
  const sections = useMemo(() => groupSections(project?.sections), [project]);

  useEffect(() => {
    if (!project) return;
    const prev = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.({ preventScroll: true });
    };
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const onKey = (e) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !sheet.current) return;
      const els = sheet.current.querySelectorAll('button:not([disabled]), a[href], input, [tabindex]:not([tabindex="-1"])');
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, project]);

  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [project, unlocked]);

  const unlock = () => {
    storage.set(`unlocked:${project.id}`);
    setUnlockedNow((s) => new Set(s).add(project.id));
  };

  const jump = (id) => sheet.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const facts = project
    ? [
        ["Роль", project.role],
        ["Обязанности", project.responsibilities],
        ["Платформа", project.platforms || project.type],
        ["Год", project.year],
      ].filter(([, v]) => v)
    : [];

  return createPortal(
    <AnimatePresence>
      {project && (
        <motion.div
          key="overlay"
          className="pm"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <motion.div
            ref={sheet}
            className="pm__window"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pm-title"
            initial={{ y: 36, opacity: 0, scale: 0.985 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <button ref={closeBtn} type="button" className="pm__close" onClick={onClose} aria-label="Закрыть проект">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            <div className="pm__scroll" ref={scroller}>
              <div className="pm__content">
                {/* 1. Шапка */}
                <header className="pm__head">
                  <p className="pm__eyebrow">{[project.category, project.type].filter(Boolean).join(" · ")}</p>
                  <h2 id="pm-title" className="pm__title">{project.title}</h2>

                  {(tags.length > 0 || project.status) && (
                    <div className="pm__tags">
                      {tags.map(({ tag, color }) => (
                        <span key={tag} className="pm__tag" style={{ "--tag": color }}>{tag}</span>
                      ))}
                      {project.status && (
                        <span className={`pm__status pm__status--${project.statusType}`}>
                          <i />{project.status}
                        </span>
                      )}
                    </div>
                  )}
                </header>

                {unlocked ? (
                  <>
                    {/* 2. Обложка */}
                    <div className="pm__cover">
                      <Img src={project.image} alt={project.title} />
                    </div>

                    {/* 3. Главное: о проекте и факты */}
                    <div className="pm__overview">
                      <p className="pm__lead">{project.about || project.description}</p>

                      {facts.length > 0 && (
                        <dl className="pm__facts">
                          {facts.map(([k, v]) => (
                            <div key={k}>
                              <dt>{k}</dt>
                              <dd>{v}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>

                    {/* 4. Задачи и цели */}
                    {goals.length > 0 && (
                      <div className="pm__goals">
                        <h3 className="pm__label">Задачи</h3>
                        <ol>
                          {goals.map((g, i) => (
                            <li key={i} style={{ "--tag": PALETTE[(i * 2 + 1) % PALETTE.length] }}>
                              <span className="pm__goal-n">{String(i + 1).padStart(2, "0")}</span>
                              <strong>{g.title}</strong>
                              {g.text && <p>{g.text}</p>}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* 5. Подробно */}
                    {sections.length > 0 && (
                      <div className="pm__details">
                        {sections.filter((s) => s.title).length > 1 && (
                          <nav className="pm__toc" aria-label="Содержание проекта">
                            {sections.map((s, i) => s.title && (
                              <button key={s.id} type="button" onClick={() => jump(s.id)}>
                                <span>{String(i + 1).padStart(2, "0")}</span>{s.title}
                              </button>
                            ))}
                          </nav>
                        )}

                        {sections.map((s, i) => (
                          <section className="pm__sec" id={s.id} key={s.id}>
                            {s.title && (
                              <h3 className="pm__h">
                                <span>{String(i + 1).padStart(2, "0")}</span>
                                {s.title}
                              </h3>
                            )}
                            <div className="pm__sec-body">
                              {s.blocks.map((b, j) => <Block key={j} block={b} />)}
                            </div>
                          </section>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <PasswordGate project={project} onUnlock={unlock} />
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
