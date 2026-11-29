import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, FileText, Mail, ShieldCheck } from 'lucide-react';
import '../../styles/legal.css';

interface LegalLayoutProps {
  kind: 'privacy' | 'terms';
  title: string;
  effective: string;
  onNavigate: (page: string) => void;
  children: React.ReactNode;
}

/* Shared frame for the Privacy Policy and Terms of Service: a purple header,
   an "On this page" list built from the section headings (beside the text on
   larger screens, a fold-out on phones) and a link to the other document. */
export const LegalLayout: React.FC<LegalLayoutProps> = ({ kind, title, effective, onNavigate, children }) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [toc, setToc] = useState<{ id: string; text: string }[]>([]);
  const [active, setActive] = useState('');
  const [tocOpen, setTocOpen] = useState(false);

  // Give every section heading an id and list them
  useEffect(() => {
    const heads = Array.from(bodyRef.current?.querySelectorAll<HTMLHeadingElement>('section > h2') || []);
    const list = heads.map((h, i) => {
      const id = h.id || `${kind}-${i + 1}`;
      h.id = id;
      return { id, text: (h.textContent || '').trim() };
    });
    setToc(list);

    // Highlight the section being read
    const io = new IntersectionObserver(
      entries => {
        const seen = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen[0]) setActive(seen[0].target.id);
      },
      { rootMargin: '-90px 0px -65% 0px' }
    );
    heads.forEach(h => io.observe(h));
    return () => io.disconnect();
  }, [kind]);

  const jump = (id: string) => {
    setTocOpen(false);
    setActive(id);
    // Measure after the phone list has folded away, and leave room for the sticky bar
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (!el) return;
        const toc = document.querySelector('.lg-toc') as HTMLElement | null;
        const stuck = toc && getComputedStyle(toc).position === 'sticky' && window.innerWidth <= 960;
        const offset = stuck ? toc!.getBoundingClientRect().height + 84 : 90;
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
      })
    );
  };

  const other = kind === 'privacy' ? { page: 'Terms of Service', label: 'Terms of service', note: 'The rules for using ECLAT CONNECT' } : { page: 'Privacy Policy', label: 'Privacy policy', note: 'How we collect and protect your data' };

  const tocList = (
    <ol className="lg-toc-list">
      {toc.map(t => (
        <li key={t.id}>
          <button type="button" className={active === t.id ? 'is-on' : ''} aria-current={active === t.id ? 'true' : undefined} onClick={() => jump(t.id)}>
            {t.text.replace(/^\d+\.\s*/, '')}
          </button>
        </li>
      ))}
    </ol>
  );

  return (
    <article className="lg" aria-labelledby="lg-title">
      <header className="lg-head">
        <button type="button" className="lg-back" onClick={() => onNavigate('Home')}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to home
        </button>
        <div className="lg-head-row">
          <span className="lg-head-icon" aria-hidden="true">
            {kind === 'privacy' ? <ShieldCheck size={28} /> : <FileText size={28} />}
          </span>
          <div>
            <p className="lg-kicker">Legal</p>
            <h1 id="lg-title">{title}</h1>
            <p className="lg-meta">
              <CalendarDays size={15} aria-hidden="true" /> Effective {effective} · ECLAT CONNECT
            </p>
          </div>
        </div>
      </header>

      <div className="lg-wrap">
        <aside className="lg-toc" aria-label="On this page">
          <button type="button" className="lg-toc-toggle" aria-expanded={tocOpen} onClick={() => setTocOpen(o => !o)}>
            On this page <ChevronDown size={18} aria-hidden="true" />
          </button>
          <p className="lg-toc-title">On this page</p>
          <div className={`lg-toc-body${tocOpen ? ' is-open' : ''}`}>{tocList}</div>
        </aside>

        <div className="lg-body" ref={bodyRef}>
          {children}

          <div className="lg-foot">
            <button type="button" className="lg-other" onClick={() => onNavigate(other.page)}>
              <span>
                <small>Also read</small>
                <strong>{other.label}</strong>
                <span>{other.note}</span>
              </span>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
            <a className="lg-other" href="mailto:support@eclatconnect.com">
              <span>
                <small>Questions?</small>
                <strong>Email support</strong>
                <span>support@eclatconnect.com</span>
              </span>
              <Mail size={20} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};
