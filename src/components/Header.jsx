import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

export default function Header() {
  const [theme, setTheme] = useState("light");
  const { pathname } = useLocation();
  const bar = useRef(null);

  // Тема меню = тема секции, которая сейчас находится под ним
  useEffect(() => {
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = bar.current?.getBoundingClientRect();
        const y = r ? r.top + r.height / 2 : 40;
        const hit = [...document.querySelectorAll("[data-theme]")].find((el) => {
          const b = el.getBoundingClientRect();
          return b.top <= y && b.bottom > y;
        });
        if (hit) setTheme(hit.dataset.theme);
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  return (
    <header className={`header header--${theme}`}>
      <div className="header__bar" ref={bar}>
        <nav className="header__nav" aria-label="Основная навигация">
          <Link to="/#works">Работы</Link>
          <Link to="/#about">Обо мне</Link>
          <Link to="/#contacts">Контакты</Link>
        </nav>
        <Link to="/projects" className="header__all">Все работы</Link>
      </div>
    </header>
  );
}
