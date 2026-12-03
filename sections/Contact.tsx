import React from 'react';
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react';
import { scrollToTarget } from '../lib/motion';

const EMAIL = 'vedanshagarwaldpr1234@gmail.com';

export default function Contact() {
  return <section id="contact" aria-labelledby="contact-title" className="section contact-section">
    <div className="section-inner">
      <div data-reveal className="contact-heading"><p className="section-heading-label"><span>09</span>Next, let’s make something</p><h2 id="contact-title">Have a good<br /><span>problem?</span><a href={`mailto:${EMAIL}`} aria-label="Email Vedansh"><ArrowUpRight aria-hidden="true" /></a></h2></div>
      <div className="contact-bottom"><p>Open to internships, full-time roles<br />and interesting collaborations.</p><a className="contact-email" href={`mailto:${EMAIL}`}><Mail size={18} aria-hidden="true" />{EMAIL}</a></div>
      <div className="contact-links"><a href="https://github.com/Morpheus-xz" target="_blank" rel="noopener noreferrer">GitHub<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a><a href="https://www.linkedin.com/in/vedanshagarwal9821" target="_blank" rel="noopener noreferrer">LinkedIn<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a><a href="/Vedansh_Agarwal_Resume.pdf" download>Resume<ArrowUpRight size={15} aria-hidden="true" /></a></div>
      <footer className="portfolio-footer"><span>© {new Date().getFullYear()} Vedansh Agarwal</span><span>Thoughtfully built. Always evolving.</span><button type="button" onClick={() => scrollToTarget(0)}>Back to top<ArrowUp size={14} aria-hidden="true" /></button></footer>
    </div>
  </section>;
}
