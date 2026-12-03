import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, BadgeCheck, Expand, X } from 'lucide-react';
import SectionHeader from '../components/ui/SectionHeader';
import DriftWall from '../components/DriftWall';
import './Credentials.css';

// Certificate images live in public/certifications/ — one slot per credential, 720×510 WebP (≈1.41:1, the
// tile ratio). The Data Engineer slot holds a themed placeholder until the real certificate is added.
const certifications = [
  {
    title: 'AWS Certified Data Engineer – Associate',
    issuer: 'Amazon Web Services',
    date: '',
    image: '/certifications/aws-data-engineer.webp',
    credentialUrl: 'https://www.credly.com/badges/59444275-1a59-458f-b846-419ceadb36d2/public_url',
    verificationUrl: 'https://cp.certmetrics.com/amazon/en/public/verify/credential/ecd02bebdd8543819a4a631c450213ef',
  },
  {
    title: 'AWS Certified Cloud Practitioner',
    issuer: 'Amazon Web Services',
    date: 'Dec 2025 - Dec 2028',
    image: '/certifications/aws-cloud-practitioner.webp',
    credentialUrl: 'https://www.credly.com/badges/1323b061-3722-457a-890f-6fb707f76190/public_url',
    verificationUrl: 'https://cp.certmetrics.com/amazon/en/public/verify/credential/fbddb43c7d79400ca3212778c9b0f951',
  },
  {
    title: 'Deep Learning: Beginner to Advanced',
    issuer: 'Codebasics',
    date: 'Feb 2026',
    image: '/certifications/dl-codebasics.webp',
    credentialUrl: '',
    verificationUrl: 'https://codebasics.io/certificate/CB-85-540098',
  },
  {
    title: 'Intermediate Machine Learning',
    issuer: 'Kaggle',
    date: 'Jan 2026',
    image: '/certifications/kaggle-ml.webp',
    credentialUrl: '',
    verificationUrl: 'https://www.kaggle.com/learn/certification/vedanshagarwal2007/intermediate-machine-learning',
  },
  {
    title: 'Master Machine Learning for Data Science',
    issuer: 'Codebasics',
    date: 'Jan 2026',
    image: '/certifications/ml-codebasics.webp',
    credentialUrl: '',
    verificationUrl: 'https://codebasics.io/certificate/CB-69-540098',
  },
  {
    title: 'Python: Beginner to Advanced For Data Professionals',
    issuer: 'Codebasics',
    date: 'Jan 2025',
    image: '/certifications/python-codebasics.webp',
    credentialUrl: '',
    verificationUrl: 'https://codebasics.io/certificate/CB-48-540098',
  },
];

const wallItems = certifications.map(({ image, title, issuer }) => ({ image, title, caption: issuer }));
type Certificate = (typeof certifications)[number];

function CertificateViewer({ cert, onClose }: { cert: Certificate; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const lenis = (window as any).lenis;
    const previousOverflow = document.documentElement.style.overflow;
    const focused = document.activeElement as HTMLElement | null;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    dialog?.showModal();
    return () => {
      dialog?.close();
      document.documentElement.style.overflow = previousOverflow;
      lenis?.start();
      focused?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="credential-viewer"
      aria-labelledby="credential-viewer-title"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.target === e.currentTarget && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) onClose();
      }}
    >
      <div className="credential-viewer__heading">
        <div><p>{cert.issuer}</p><h3 id="credential-viewer-title">{cert.title}</h3></div>
        <button type="button" onClick={onClose} aria-label="Close certificate" autoFocus><X size={22} /></button>
      </div>
      <div className="credential-viewer__image" data-lenis-prevent>
        <img src={cert.image} alt={cert.title} width={720} height={510} />
      </div>
      <div className="credential-viewer__footer">
        <span>{cert.date || 'Cloud & data engineering'}</span>
        {cert.verificationUrl && <a href={cert.verificationUrl} target="_blank" rel="noopener noreferrer"><ShieldCheck size={16} />Verify credential<span className="sr-only"> (opens in a new tab)</span></a>}
      </div>
    </dialog>, document.body,
  );
}

type WallLayout = { columns: number; tileWidth: number; tileHeight: number; tilt: number; parallax: number };

function useWallLayout(): WallLayout {
  const read = (): WallLayout => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (window.matchMedia('(min-width: 1024px)').matches) return { columns: 5, tileWidth: 240, tileHeight: 170, tilt: 14, parallax: fine ? 0.4 : 0 };
    if (window.matchMedia('(min-width: 640px)').matches) return { columns: 3, tileWidth: 220, tileHeight: 156, tilt: 11, parallax: fine ? 0.3 : 0 };
    return { columns: 2, tileWidth: 170, tileHeight: 120, tilt: 8, parallax: 0 };
  };
  const [layout, setLayout] = useState<WallLayout>(read);
  useEffect(() => {
    const queries = ['(min-width: 1024px)', '(min-width: 640px)', '(hover: hover) and (pointer: fine)'].map(q => window.matchMedia(q));
    const onChange = () => setLayout(read());
    queries.forEach(q => q.addEventListener('change', onChange));
    return () => queries.forEach(q => q.removeEventListener('change', onChange));
  }, []);
  return layout;
}

const Certifications: React.FC = () => {
  const layout = useWallLayout();
  const [selected, setSelected] = useState<number | null>(null);
  const closeViewer = useCallback(() => setSelected(null), []);
  return (
    <section id="certifications" aria-labelledby="certifications-title" className="section credentials-section">
      <div className="section-inner">
        <SectionHeader
          id="certifications-title" index="08" eyebrow="Certifications" title="Verified" accent="Credentials"
          description="Certifications and credentials earned through continuous learning and technical development."
        />

        <div data-reveal="fade" className="certificate-wall-stage relative left-1/2 h-[540px] w-screen -translate-x-1/2 md:h-[620px]">
          <DriftWall
            items={wallItems}
            columns={layout.columns}
            tileWidth={layout.tileWidth}
            tileHeight={layout.tileHeight}
            gap={16}
            radius={8}
            tilt={layout.tilt}
            turn={-12}
            perspective={1200}
            depth={120}
            speed={26}
            variance={0.4}
            parallax={layout.parallax}
            lift={48}
            fade={0.7}
            dim={0.6}
            grayscale
            overlayColor="var(--color-ink)"
            pauseOnHover
            label="Certificate wall. Tap or focus a certificate to bring it forward."
          />
        </div>

        <div className="credential-collection-heading"><h3>The collection</h3><span>{certifications.length} credentials</span></div>
        <ul className="credential-collection" aria-label="All certifications">
          {certifications.map((cert, index) => (
            <li key={cert.title} data-reveal>
              <article className="credential-card">
                <button type="button" className="credential-card__preview" onClick={() => setSelected(index)} aria-label={`View ${cert.title} certificate`}>
                  <img src={cert.image} alt={`${cert.title} certificate preview`} loading="lazy" decoding="async" width={720} height={510} />
                  <span className="credential-card__expand"><Expand size={15} />View certificate</span>
                </button>
                <div className="credential-card__body">
                  <div className="credential-card__issuer"><span className="credential-card__monogram" aria-hidden="true">{cert.issuer === 'Amazon Web Services' ? 'aws' : cert.issuer === 'Kaggle' ? 'k' : 'cb'}</span><span>{cert.issuer}</span></div>
                  <h3>{cert.title}</h3>
                  <p className="credential-card__date">{cert.date || 'Cloud & data engineering'}</p>
                  <div className="credential-card__footer">
                    <button type="button" onClick={() => setSelected(index)}>View certificate<Expand size={14} /><span className="sr-only">: {cert.title}</span></button>
                    <div>
                      {cert.verificationUrl && <a href={cert.verificationUrl} target="_blank" rel="noopener noreferrer"><ShieldCheck size={15} />Verify<span className="sr-only"> {cert.title} (opens in a new tab)</span></a>}
                      {cert.credentialUrl && <a href={cert.credentialUrl} target="_blank" rel="noopener noreferrer"><BadgeCheck size={15} />Badge<span className="sr-only"> for {cert.title} (opens in a new tab)</span></a>}
                    </div>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
      {selected !== null && <CertificateViewer cert={certifications[selected]} onClose={closeViewer} />}
    </section>
  );
};

export default Certifications;
