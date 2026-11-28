"use client";
import { useEffect } from "react";

/**
 * Activa las animaciones de la landing: aparece al hacer scroll y dibuja los trazos. Sin librerías.
 * El contenido solo se oculta cuando este script ya corre (clase `reveal-on`), así nunca queda invisible.
 */
export function Reveal() {
  useEffect(() => {
    const root = document.documentElement;
    const els = [...document.querySelectorAll<HTMLElement>("[data-reveal], [data-draw]")];
    const show = (el: Element) => el.classList.add("is-in");
    els.filter((el) => el.getBoundingClientRect().top < innerHeight).forEach(show);
    root.classList.add("reveal-on");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          show(e.target);
          io.unobserve(e.target);
        }
      }),
      { rootMargin: "0px 0px -10% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove("reveal-on");
    };
  }, []);
  return null;
}
