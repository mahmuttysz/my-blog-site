import React from 'react';
import { Mail, ArrowDown, ExternalLink } from 'lucide-react';
import { GithubIcon, LinkedinIcon, WhatsappIcon } from './Icons';
import SocialIcon from './SocialIcon';

export default function Hero({ profile, lang, socials = [], branding = {}, heroImage = {} }) {
    const isTr = lang === 'tr';
    const hasBanner = Boolean(branding?.banner_url);

    return (
        <section id="hero" className="relative py-28 md:py-40 overflow-hidden flex items-center justify-center min-h-[580px] lg:min-h-[640px] isolate">
            {/* Full-bleed Background Banner Image covering the entire hero area */}
            {hasBanner ? (
                <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
                    <img
                        src={heroImage.src || branding.banner_url}
                        srcSet={heroImage.srcSet || undefined}
                        sizes={heroImage.srcSet ? '100vw' : undefined}
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                        alt={branding.site_title || profile?.name || 'Hero Banner'}
                        className="w-full h-full object-cover object-center"
                    />
                    {/* Balanced overlay: keeps photo details bright & visible while guaranteeing text readability */}
                    <div className="hero-banner-scrim absolute inset-0 bg-slate-950/30" />
                    <div className="hero-banner-gradient absolute inset-0 bg-gradient-to-b from-slate-950/60 via-transparent to-site-bg" />
                </div>
            ) : (
                <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
                    <div className="absolute inset-0 tech-grid-pattern" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 radial-glow pointer-events-none" />
                </div>
            )}

            <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center relative z-10 w-full">
                {/* Status Badge */}
                <div className="hero-status inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-emerald-500/40 bg-emerald-950/80 text-emerald-300 text-xs font-mono font-medium mb-8 backdrop-blur-md shadow-lg shadow-emerald-500/10">
                    <span className="hero-status-dot w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{isTr ? 'Yeni projelere & iş birliklerine açık' : 'Available for new projects & roles'}</span>
                </div>

                {/* Name */}
                <h1 className={`hero-text text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight mb-4 drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] ${hasBanner ? 'text-white' : 'text-site-text'}`}>
                    {profile.name || 'Mahmut Tüysüz'}
                </h1>

                {/* Role */}
                <div className="hero-text hero-role text-lg sm:text-xl md:text-2xl font-semibold tracking-wider text-site-accent mb-6 font-mono drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
                    {isTr ? (profile.title_tr || '').toLocaleUpperCase('tr-TR') : (profile.title_en || '').toUpperCase()}
                </div>

                {/* Subtitle / Pitch */}
                <p className={`hero-text max-w-2xl mx-auto text-base sm:text-lg leading-relaxed mb-8 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] ${hasBanner ? 'text-slate-100 font-medium' : 'text-site-muted'}`}>
                    {isTr ? profile.subtitle_tr : profile.subtitle_en}
                </p>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-4 mb-10">
                    <a
                        href="#projects"
                        className="hero-primary-cta inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm hover:bg-site-accent-hover hover:shadow-lg hover:shadow-site-accent/20 transition-all duration-200"
                    >
                        <span>{isTr ? 'Projeleri İncele' : 'View Projects'}</span>
                        <ArrowDown className="w-4 h-4" />
                    </a>
                    <a
                        href="#contact"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-site-border bg-site-card/90 text-site-text font-semibold text-sm hover:border-site-accent hover:text-site-accent backdrop-blur-md transition-all duration-200"
                    >
                        <span>{isTr ? 'İletişime Geç' : 'Contact Me'}</span>
                    </a>
                </div>

                {/* Social Icons */}
                <div className="flex items-center justify-center gap-4 flex-wrap">
                    {socials && socials.length > 0 ? (
                        socials.map((social) => (
                            <a
                                key={social.id}
                                href={social.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={social.name}
                                title={social.name}
                                className="p-2.5 rounded-lg border border-site-border bg-site-card/90 text-site-muted hover:text-site-accent hover:border-site-accent/50 backdrop-blur-md transition-all hover:scale-105 inline-flex items-center justify-center"
                            >
                                <SocialIcon
                                    name={social.name}
                                    iconType={social.icon_type}
                                    iconValue={social.icon_value}
                                    className="w-5 h-5"
                                />
                            </a>
                        ))
                    ) : (
                        <>
                            {profile.github && (
                                <a
                                    href={profile.github}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="GitHub"
                                    className="p-2.5 rounded-lg border border-site-border bg-site-card/90 text-site-muted hover:text-site-accent hover:border-site-accent/50 backdrop-blur-md transition-all hover:scale-105"
                                >
                                    <GithubIcon className="w-5 h-5" />
                                </a>
                            )}
                            {profile.linkedin && (
                                <a
                                    href={profile.linkedin}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="LinkedIn"
                                    className="p-2.5 rounded-lg border border-site-border bg-site-card/90 text-site-muted hover:text-site-accent hover:border-site-accent/50 backdrop-blur-md transition-all hover:scale-105"
                                >
                                    <LinkedinIcon className="w-5 h-5" />
                                </a>
                            )}
                            {profile.whatsapp && (
                                <a
                                    href={profile.whatsapp}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="WhatsApp"
                                    className="p-2.5 rounded-lg border border-site-border bg-site-card/90 text-site-muted hover:text-site-accent hover:border-site-accent/50 backdrop-blur-md transition-all hover:scale-105"
                                >
                                    <WhatsappIcon className="w-5 h-5" />
                                </a>
                            )}
                        </>
                    )}
                    {profile.email && (
                        <a
                            href={`mailto:${profile.email}`}
                            aria-label="Email"
                            title={profile.email}
                            className="p-2.5 rounded-lg border border-site-border bg-site-card/90 text-site-muted hover:text-site-accent hover:border-site-accent/50 backdrop-blur-md transition-all hover:scale-105 inline-flex items-center justify-center"
                        >
                            <Mail className="w-5 h-5" />
                        </a>
                    )}
                </div>
            </div>
        </section>
    );
}
