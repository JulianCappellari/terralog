"use client";
import { useEffect, type RefObject } from "react";
import { isStandaloneMode } from "@/lib/pwaMode";

// iOS can shrink and pan the visual viewport while leaving the layout viewport unchanged.
export function useMobileKeyboard(shellRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const shell = shellRef.current;
    if (!viewport || !shell) return;

    const touch = window.matchMedia("(pointer: coarse)");
    const standalone = isStandaloneMode();
    if (standalone) shell.dataset.standalone = "";
    const textField = "textarea, input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=button],[type=submit],[type=date],[type=time],[type=color]), [contenteditable=true]";
    let frame = 0;
    let fullHeight = standalone ? viewport.height : window.innerHeight;
    let layoutWidth = window.innerWidth;
    let lastField: Element | null = null;
    let lastHeight = 0;
    let lastWidth = 0;

    function clear() {
      lastField = null;
      shell!.removeAttribute("data-keyboard");
      shell!.style.removeProperty("--atlas-visible-height");
      shell!.style.removeProperty("--atlas-visible-top");
    }

    function sync() {
      if (document.visibilityState === "hidden" || viewport!.height <= 0) return;
      const field = document.activeElement;
      const editing = field instanceof HTMLElement && shell!.contains(field) && field.matches(textField);
      const zoomed = Math.abs(viewport!.scale - 1) > 0.02;
      const layoutChanged = layoutWidth !== window.innerWidth;
      if (!zoomed && (layoutChanged || (!editing && !shell!.dataset.keyboard))) {
        fullHeight = standalone && !(layoutChanged && editing) ? viewport!.height : window.innerHeight;
        layoutWidth = window.innerWidth;
      }
      const obscured = (standalone ? fullHeight : Math.max(window.innerHeight, fullHeight)) - viewport!.height;
      if (standalone && !zoomed && obscured < 100) {
        shell!.style.setProperty("--atlas-standalone-height", `${viewport!.height}px`);
      }
      if (!touch.matches || zoomed || obscured < 100 || !editing) {
        clear();
        return;
      }

      shell!.dataset.keyboard = field.closest(".atlas-map-search") ? "search" : "form";
      shell!.style.setProperty("--atlas-visible-height", `${viewport!.height}px`);
      shell!.style.setProperty("--atlas-visible-top", `${Math.max(0, viewport!.offsetTop)}px`);

      // Reposition a focused control when the keyboard changes size or the user changes
      // fields. Visual viewport panning alone must not undo a deliberate scroll.
      if (lastField === field && lastHeight === viewport!.height && lastWidth === layoutWidth) return;
      lastField = field;
      lastHeight = viewport!.height;
      lastWidth = layoutWidth;
      const scroller = field.closest<HTMLElement>('.atlas-panel [class*="overflow-y-auto"]');
      if (!scroller) return;
      const fieldRect = field.getBoundingClientRect();
      const scrollRect = scroller.getBoundingClientRect();
      const margin = 8;
      if (fieldRect.bottom > scrollRect.bottom - margin) scroller.scrollTop += fieldRect.bottom - scrollRect.bottom + margin;
      else if (fieldRect.top < scrollRect.top + margin) scroller.scrollTop += fieldRect.top - scrollRect.top - margin;
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    }

    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      delete shell.dataset.standalone;
      shell.style.removeProperty("--atlas-standalone-height");
      clear();
    };
  }, [shellRef]);
}
