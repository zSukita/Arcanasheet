import { useState, useEffect, type RefObject } from 'react';
import { cn } from '@/utils/cn';

interface SheetSection {
  id: string;
  label: string;
  element: HTMLElement;
}

interface SheetSectionNavProps {
  containerRef: RefObject<HTMLDivElement | null>;
  refreshKey: string;
}

function slugify(text: string, index: number): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `sheet-section-${base || index}`;
}

export default function SheetSectionNav({ containerRef, refreshKey }: SheetSectionNavProps) {
  const [sections, setSections] = useState<SheetSection[]>([]);
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let timer: number | undefined;

    const collectSections = () => {
      const headings = Array.from(
        container.querySelectorAll<HTMLElement>('h2, h3')
      );
      const seen = new Set<string>();
      const found: SheetSection[] = [];

      headings.forEach((el, idx) => {
        // Skip hidden or modal headings and tiny labels.
        if (el.offsetParent === null) return;
        const text = (el.textContent ?? '').trim();
        if (!text || text.length < 2 || text.length > 42) return;
        if (el.closest('[role="dialog"]')) return;
        const norm = text.toLowerCase();
        if (seen.has(norm)) return;
        seen.add(norm);

        if (!el.id) {
          el.id = slugify(text, idx);
        }
        el.style.scrollMarginTop = '5.5rem';
        found.push({ id: el.id, label: text, element: el });
      });

      setSections(found);
      setActiveId((prev) => (found.some((s) => s.id === prev) ? prev : found[0]?.id ?? ''));
    };

    const scheduleCollect = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(collectSections, 120);
    };

    collectSections();

    const observer = new MutationObserver(scheduleCollect);
    observer.observe(container, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [containerRef, refreshKey]);

  useEffect(() => {
    if (sections.length < 2 || typeof IntersectionObserver === 'undefined') return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 }
    );

    sections.forEach((s) => io.observe(s.element));
    return () => io.disconnect();
  }, [sections]);

  if (sections.length < 2) {
    return null;
  }

  const handleJump = (section: SheetSection) => {
    setActiveId(section.id);
    section.element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav
      aria-label="Seções da ficha"
      className="sticky top-0 md:top-12 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 py-2 mb-4 bg-parchment/95 backdrop-blur-md border-b border-brand/15"
    >
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {sections.map((section) => {
          const active = section.id === activeId;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => handleJump(section)}
              className={cn(
                'min-h-[40px] px-3.5 rounded-full text-[13px] whitespace-nowrap shrink-0 border transition-colors tap-feedback',
                active
                  ? 'bg-brand text-brand-text border-brand font-semibold'
                  : 'bg-surface/80 text-ink-secondary border-brand/20 hover:text-ink hover:border-brand/40 font-medium'
              )}
            >
              {section.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
