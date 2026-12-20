import { trackEvent } from '../utils/analytics';
import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import Navbar from '../Components/Navbar';
import Hero from '../Components/Hero';
import About from '../Components/About';
import Skills from '../Components/Skills';
import Projects from '../Components/Projects';
import ExperienceTimeline from '../Components/ExperienceTimeline';
import BlogSection from '../Components/BlogSection';
import ContactSection from '../Components/ContactSection';
import Footer from '../Components/Footer';

export default function Home({ profile, skills, projects, experiences, blogs, socials = [], branding = {} }) {
    const [lang, setLang] = useState('tr');

    const pageTitle = lang === 'tr'
        ? `${profile?.name || 'Mahmut Tüysüz'} | Kıdemli Yazılım Geliştirme & DevOps Uzmanı`
        : `${profile?.name || 'Mahmut Tüysüz'} | Senior Software & DevOps Specialist`;

    const metaDescription = lang === 'tr'
        ? (profile?.subtitle_tr || '10+ yıllık deneyimimle Kıdemli Yazılım Geliştirme & DevOps Uzmanı olarak ölçeklenebilir sistemler, modern web teknolojileri ve güçlü altyapılar geliştiriyorum.')
        : (profile?.subtitle_en || 'Building scalable architectures, modern web systems, and resilient cloud infrastructures with 10+ years of engineering experience.');

    return (
        <div className="min-h-screen flex flex-col bg-site-bg text-site-text font-sans antialiased">
            <Head>
                <title>{pageTitle}</title>
                <meta name="description" content={metaDescription} />
                <meta name="keywords" content="Mahmut Tüysüz, Kıdemli Yazılım Geliştirici, DevOps Uzmanı, Senior Software Engineer, Cloud Architect, Full Stack Developer, Laravel, PHP, React, Docker, Kubernetes, CI/CD" />
                <meta name="author" content={profile?.name || 'Mahmut Tüysüz'} />
                <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
                <meta name="googlebot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
                <meta name="bingbot" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
                <meta name="yandex" content="index, follow" />
                <link rel="canonical" href="/" />
                <link rel="alternate" href="/?lang=tr" hrefLang="tr" />
                <link rel="alternate" href="/?lang=en" hrefLang="en" />
                <link rel="alternate" href="/" hrefLang="x-default" />
                <meta property="og:type" content="website" />
                <meta property="og:site_name" content="Mahmut Tüysüz" />
                <meta property="og:title" content={pageTitle} />
                <meta property="og:description" content={metaDescription} />
                <meta property="og:url" content="/" />
                <meta property="og:locale" content={lang === 'tr' ? 'tr_TR' : 'en_US'} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content={pageTitle} />
                <meta name="twitter:description" content={metaDescription} />
                {branding?.banner_url && (
                    <>
                        <meta property="og:image" content={branding.banner_url} />
                        <meta name="twitter:image" content={branding.banner_url} />
                    </>
                )}
            </Head>

            {/* Navigation Bar */}
            <Navbar lang={lang} setLang={(next) => { if (next !== lang) { setLang(next); trackEvent('language_change', { language: next }); } }} />

            {/* Main Content Sections */}
            <main className="flex-1">
                {/* Hero Section */}
                <Hero profile={profile} lang={lang} socials={socials} branding={branding} />

                {/* About Me Section */}
                <About profile={profile} lang={lang} />

                {/* Tech Stack / Skills Section */}
                <Skills skills={skills} lang={lang} />

                {/* Projects Section */}
                <Projects projects={projects} lang={lang} />

                {/* Experience Timeline Section */}
                <ExperienceTimeline experiences={experiences} lang={lang} />

                {/* Blog & Articles Section */}
                <BlogSection blogs={blogs} lang={lang} />

                {/* Contact Section */}
                <ContactSection profile={profile} lang={lang} socials={socials} />
            </main>

            {/* Footer */}
            <Footer profile={profile} lang={lang} socials={socials} />
        </div>
    );
}
