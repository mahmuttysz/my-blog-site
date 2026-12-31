import { trackEvent } from '../utils/analytics';
import React from 'react';
import { router } from '@inertiajs/react';
import Navbar from '../Components/Navbar';
import Hero from '../Components/Hero';
import About from '../Components/About';
import Skills from '../Components/Skills';
import Projects from '../Components/Projects';
import ExperienceTimeline from '../Components/ExperienceTimeline';
import BlogSection from '../Components/BlogSection';
import ContactSection from '../Components/ContactSection';
import Footer from '../Components/Footer';

export default function Home({ profile, skills, projects, experiences, blogs, socials = [], branding = {}, heroImage = {}, initialLang = 'tr' }) {
    const lang = initialLang;

    const setLang = (next) => {
        if (next === lang) return;
        trackEvent('language_change', { language: next });
        router.get('/', next === 'en' ? { lang: 'en' } : {}, {
            preserveScroll: true,
            preserveState: true,
            only: ['initialLang', 'head'],
            showProgress: false,
        });
    };

    return (
        <div className="min-h-screen flex flex-col bg-site-bg text-site-text font-sans antialiased">
            {/* Navigation Bar */}
            <Navbar lang={lang} setLang={setLang} />

            {/* Main Content Sections */}
            <main className="flex-1">
                {/* Hero Section */}
                <Hero profile={profile} lang={lang} socials={socials} branding={branding} heroImage={heroImage} />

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
