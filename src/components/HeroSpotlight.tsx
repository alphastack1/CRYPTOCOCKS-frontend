"use client";

import { useRef, useEffect, useCallback } from "react";

/**
 * Interactive arena spotlight effect.
 * 3 colored light cones that follow the mouse / touch cursor.
 * Desktop: follows mouse within the hero section bounds.
 * Mobile: responds to touch + drag anywhere in the hero section.
 * No-interaction: lights slowly drift autonomously.
 * Adapts spread and radius to viewport aspect ratio so the effect
 * looks equally good on wide desktop and narrow mobile screens.
 */
export function HeroSpotlight() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });
  const lightsRef = useRef([
    { x: 0.3, y: 0.15, tx: 0.3, ty: 0.15, color: "rgba(255, 62, 62, 0.18)", radius: 360 },
    { x: 0.7, y: 0.1,  tx: 0.7, ty: 0.1,  color: "rgba(255, 204, 0, 0.14)", radius: 320 },
    { x: 0.5, y: 0.2,  tx: 0.5, ty: 0.2,  color: "rgba(0, 162, 255, 0.11)", radius: 300 },
  ]);
  const frameRef = useRef(0);
  const timeRef = useRef(0);

  const toNormalized = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) return { x, y };
    return null;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const mouse = mouseRef.current;
    const lights = lightsRef.current;
    const t = timeRef.current;
    timeRef.current += 0.005;

    // Aspect-aware layout:
    // On wide screens (landscape): spread lights horizontally
    // On narrow screens (portrait): spread lights diagonally / vertically
    const isNarrow = w < h; // portrait / mobile
    const aspect = w / h;   // < 1 = portrait, > 1 = landscape

    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];

      if (mouse.active) {
        // Spread lights around the cursor
        // On wide screens: mostly horizontal spread
        // On narrow screens: diagonal spread (more vertical, less horizontal)
        let offsetX: number;
        let offsetY: number;

        if (isNarrow) {
          // Portrait: spread diagonally so lights fan out visibly
          offsetX = (i - 1) * 0.08;
          offsetY = (i - 1) * 0.08;
        } else {
          // Landscape: horizontal spread (the look we love on desktop)
          offsetX = (i - 1) * 0.15;
          offsetY = -0.05;
        }

        light.tx = mouse.x + offsetX;
        light.ty = mouse.y + offsetY;
      } else {
        // Autonomous drift
        const phase = (i * Math.PI * 2) / 3;

        if (isNarrow) {
          // Portrait: wider orbit, spread across the taller viewport
          light.tx = 0.5 + Math.sin(t + phase) * 0.25;
          light.ty = 0.3 + Math.cos(t * 0.7 + phase) * 0.2;
        } else {
          // Landscape: the original drift pattern
          light.tx = 0.5 + Math.sin(t + phase) * 0.2;
          light.ty = 0.15 + Math.cos(t * 0.7 + phase) * 0.08;
        }
      }

      // Ease toward target
      light.x += (light.tx - light.x) * 0.04;
      light.y += (light.ty - light.y) * 0.04;

      // Draw spotlight
      const cx = light.x * w;
      const cy = light.y * h;

      // Scale radius relative to the smaller dimension so lights
      // don't overwhelm narrow screens or look tiny on wide ones.
      // Desktop 1400px wide: r = radius * 1.0 (baseline)
      // Mobile 390px wide:   r = radius * ~0.55 (scaled to min dimension)
      const refSize = isNarrow ? Math.min(w, h * aspect) : w;
      const r = light.radius * (refSize / 1400);

      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy + r * 0.6, r);
      grad.addColorStop(0, light.color);
      grad.addColorStop(0.4, light.color.replace(/[\d.]+\)$/, "0.06)"));
      grad.addColorStop(1, "transparent");

      ctx.beginPath();
      ctx.fillStyle = grad;
      ctx.ellipse(cx, cy + r * 0.3, r * 0.8, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    frameRef.current = requestAnimationFrame(draw);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };

    const onMouseMove = (e: MouseEvent) => {
      const pos = toNormalized(e.clientX, e.clientY);
      if (pos) {
        mouseRef.current = { ...pos, active: true };
      } else {
        mouseRef.current.active = false;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      const pos = toNormalized(touch.clientX, touch.clientY);
      if (pos) mouseRef.current = { ...pos, active: true };
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      const pos = toNormalized(touch.clientX, touch.clientY);
      if (pos) mouseRef.current = { ...pos, active: true };
    };

    const onTouchEnd = () => {
      mouseRef.current.active = false;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    frameRef.current = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      cancelAnimationFrame(frameRef.current);
    };
  }, [draw, toNormalized]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-[5]"
      aria-hidden
    />
  );
}
