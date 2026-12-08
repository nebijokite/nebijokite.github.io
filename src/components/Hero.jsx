import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Link } from "react-router-dom";
import HeroPlayground from "./HeroPlayground";

const ease = [0.22, 1, 0.36, 1];

function Line({ children, delay = 0, className }) {
  return (
    <span className="hero__mask">
      <motion.span
        className={className}
        initial={{ y: "105%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.9, ease, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export default function Hero() {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 70, damping: 18 });
  const sy = useSpring(my, { stiffness: 70, damping: 18 });
  const x = useTransform(sx, [-1, 1], [-18, 18]);
  const y = useTransform(sy, [-1, 1], [-12, 12]);
  const rotate = useTransform(sx, [-1, 1], [-1.6, 1.6]);

  const onMove = (e) => {
    if (reduce || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onLeave = () => { mx.set(0); my.set(0); };

  return (
    <section className="hero" id="hero" data-theme="light" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="hero__glow" aria-hidden="true" />
      <HeroPlayground />

      <div className="section-container hero__inner">
        <div className="hero__main">
          <h1 className="hero__name">
            <Line className="hero__hello">Hello</Line>
            <Line className="hero__name-line" delay={0.12}>я Женя</Line>
          </h1>

          <motion.div
            className="hero__card-wrap"
            initial={{ opacity: 0, y: 40, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.1, ease, delay: 0.25 }}
          >
            <motion.div style={reduce ? undefined : { x, y, rotate }}>
              <motion.img
                className="hero__card"
                src="/images/metalcard.png"
                alt="Product Designer"
                draggable={false}
                animate={reduce ? undefined : { y: [0, -12, 0] }}
                transition={{ duration: 7, ease: "easeInOut", repeat: Infinity }}
              />
            </motion.div>
          </motion.div>

          <motion.div
            className="hero__about"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease, delay: 0.45 }}
          >
            <p className="hero__description">
              Продуктовый и графический дизайнер с 4+ годами опыта. Влюблен в хорошие продукты и дизайн, дружу с метриками.
            </p>
          </motion.div>
        </div>

        <div className="hero__bottom">
          <span>Россия</span>
          <Link to="/#works" className="hero__scroll" aria-label="К работам">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
          </Link>
          <span>2026</span>
        </div>
      </div>
    </section>
  );
}
