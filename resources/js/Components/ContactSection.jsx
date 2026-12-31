import { trackEvent } from '../utils/analytics';
import React, { useState, useEffect } from 'react';
import { usePage } from '@inertiajs/react';
import { Send, CheckCircle2, Mail, Loader2, ShieldAlert } from 'lucide-react';
import { GithubIcon, LinkedinIcon, WhatsappIcon } from './Icons';
import SocialIcon from './SocialIcon';
import TurnstileWidget from './TurnstileWidget';

export default function ContactSection({ profile, lang, socials = [] }) {
    const { hpTimestamp = '' } = usePage().props;
    const isTr = lang === 'tr';
    const [statusMsg, setStatusMsg] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState({});
    const [data, setDataState] = useState({
        name: '',
        email: '',
        subject: '',
        message: '',
        lang: lang || 'tr',
        _hp_field: '',
        _hp_timestamp: hpTimestamp,
        turnstile_token: '',
    });

    const setData = (key, value) => {
        setDataState((prev) => ({ ...prev, [key]: value }));
    };

    useEffect(() => {
        setDataState((prev) => ({ ...prev, lang: lang || 'tr' }));
    }, [lang]);

    useEffect(() => {
        if (hpTimestamp) {
            setDataState((prev) => ({ ...prev, _hp_timestamp: hpTimestamp }));
        }
    }, [hpTimestamp]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (processing) return;

        setProcessing(true);
        setErrors({});
        setStatusMsg(null);

        try {
            await window.axios.post('/api/contact', data);
            trackEvent('generate_lead', { language: lang });
            setDataState({
                name: '',
                email: '',
                subject: '',
                message: '',
                lang: lang || 'tr',
                _hp_field: '',
                _hp_timestamp: hpTimestamp,
                turnstile_token: '',
            });
            setStatusMsg(
                isTr
                    ? 'Mesajınız başarıyla iletildi! En kısa sürede geri dönüş yapacağım.'
                    : 'Your message has been sent successfully! I will get back to you shortly.'
            );
        } catch (err) {
            const status = err.response?.status;
            if (status === 422 && err.response?.data?.errors) {
                const normalized = {};
                Object.entries(err.response.data.errors).forEach(([key, value]) => {
                    normalized[key] = Array.isArray(value) ? value[0] : String(value);
                });
                setErrors(normalized);
            } else if (status === 429) {
                setErrors({
                    bot: isTr
                        ? 'Çok sık mesaj gönderdiniz. Lütfen bir dakika bekleyip tekrar deneyin.'
                        : 'Too many submissions. Please wait a minute and try again.',
                });
            } else {
                setErrors({
                    bot: err.response?.data?.message || (
                        isTr
                            ? 'Mesaj gönderilirken bir hata oluştu. Lütfen tekrar deneyin.'
                            : 'An error occurred while sending your message. Please try again.'
                    ),
                });
            }
        } finally {
            setProcessing(false);
        }
    };

    return (
        <section id="contact" className="py-12 border-t border-site-border/60">
            <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-8 pb-3 border-b border-site-border flex items-center gap-2 text-site-text font-mono code-prefix">
                    {isTr ? 'İletişim' : 'Contact'}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-10">
                    {/* Left Column: Direct Info */}
                    <div className="md:col-span-2 space-y-6">
                        <div>
                            <h3 className="text-lg font-bold text-site-text mb-2 font-mono">
                                {isTr ? 'Bir proje mi planlıyorsunuz?' : 'Planning a new project?'}
                            </h3>
                            <p className="text-site-muted text-sm leading-relaxed">
                                {isTr
                                    ? 'Yazılım mimarisi, kurumsal projeler, mikroservisler veya DevOps süreçleri hakkında görüşmek için formu doldurabilir veya doğrudan bağlantı kurabilirsiniz.'
                                    : 'Feel free to reach out via the form or through social channels to discuss software architectures, enterprise platforms, microservices, or DevOps solutions.'}
                            </p>
                        </div>

                        <div className="space-y-3">
                            {profile.email && (
                                <a
                                    href={`mailto:${profile.email}`}
                                    className="flex items-center gap-3 p-3 rounded-lg border border-site-border bg-site-card hover:border-site-accent/50 text-site-muted hover:text-site-accent transition-all"
                                >
                                    <div className="p-2 rounded bg-site-accent/10 text-site-accent">
                                        <Mail className="w-4 h-4" />
                                    </div>
                                    <div className="text-xs font-mono break-all">{profile.email}</div>
                                </a>
                            )}
                            {/* Dynamic Social Media Links or Fallback */}
                            {socials && socials.length > 0 ? (
                                socials.map((social) => (
                                    <a
                                        key={social.id}
                                        href={social.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-3 p-3 rounded-lg border border-site-border bg-site-card hover:border-site-accent/50 text-site-muted hover:text-site-accent transition-all"
                                    >
                                        <div className="p-2 rounded bg-site-accent/10 text-site-accent shrink-0">
                                            <SocialIcon
                                                name={social.name}
                                                iconType={social.icon_type}
                                                iconValue={social.icon_value}
                                                className="w-4 h-4"
                                            />
                                        </div>
                                        <div className="text-xs font-mono truncate">{social.name}</div>
                                    </a>
                                ))
                            ) : (
                                <>
                                    {profile.whatsapp && (
                                        <a
                                            href={profile.whatsapp}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-3 p-3 rounded-lg border border-site-border bg-site-card hover:border-site-accent/50 text-site-muted hover:text-site-accent transition-all"
                                        >
                                            <div className="p-2 rounded bg-site-accent/10 text-site-accent">
                                                <WhatsappIcon className="w-4 h-4" />
                                            </div>
                                            <div className="text-xs font-mono">WhatsApp Mesaj</div>
                                        </a>
                                    )}
                                    {profile.linkedin && (
                                        <a
                                            href={profile.linkedin}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-3 p-3 rounded-lg border border-site-border bg-site-card hover:border-site-accent/50 text-site-muted hover:text-site-accent transition-all"
                                        >
                                            <div className="p-2 rounded bg-site-accent/10 text-site-accent">
                                                <LinkedinIcon className="w-4 h-4" />
                                            </div>
                                            <div className="text-xs font-mono">LinkedIn Profil</div>
                                        </a>
                                    )}
                                    {profile.github && (
                                        <a
                                            href={profile.github}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-3 p-3 rounded-lg border border-site-border bg-site-card hover:border-site-accent/50 text-site-muted hover:text-site-accent transition-all"
                                        >
                                            <div className="p-2 rounded bg-site-accent/10 text-site-accent">
                                                <GithubIcon className="w-4 h-4" />
                                            </div>
                                            <div className="text-xs font-mono">GitHub Profil</div>
                                        </a>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Contact Form */}
                    <div className="md:col-span-3">
                        <form
                            onSubmit={handleSubmit}
                            className="p-6 rounded-xl border border-site-border bg-site-card space-y-4"
                        >
                            {/* Success Notification */}
                            {statusMsg && (
                                <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-start gap-3">
                                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                                    <span>{statusMsg}</span>
                                </div>
                            )}

                            {/* Name */}
                            <div>
                                <label className="block text-xs font-mono text-site-muted mb-1.5">
                                    {isTr ? 'Adınız Soyadınız' : 'Your Name'} *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder={isTr ? 'Örn. Mahmut Tüysüz' : 'e.g. John Doe'}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent focus:ring-1 focus:ring-site-accent transition-all"
                                />
                                {errors.name && (
                                    <p className="text-xs text-rose-400 mt-1">{errors.name}</p>
                                )}
                            </div>

                            {/* Email */}
                            <div>
                                <label className="block text-xs font-mono text-site-muted mb-1.5">
                                    {isTr ? 'E-posta Adresiniz' : 'Email Address'} *
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="mail@domain.com"
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent focus:ring-1 focus:ring-site-accent transition-all"
                                />
                                {errors.email && (
                                    <p className="text-xs text-rose-400 mt-1">{errors.email}</p>
                                )}
                            </div>

                            {/* Subject */}
                            <div>
                                <label className="block text-xs font-mono text-site-muted mb-1.5">
                                    {isTr ? 'Konu' : 'Subject'} *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.subject}
                                    onChange={(e) => setData('subject', e.target.value)}
                                    placeholder={isTr ? 'Proje teklifi, danışmanlık, vb.' : 'Project inquiry, consulting, etc.'}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent focus:ring-1 focus:ring-site-accent transition-all"
                                />
                                {errors.subject && (
                                    <p className="text-xs text-rose-400 mt-1">{errors.subject}</p>
                                )}
                            </div>

                            {/* Message */}
                            <div>
                                <label className="block text-xs font-mono text-site-muted mb-1.5">
                                    {isTr ? 'Mesajınız' : 'Your Message'} *
                                </label>
                                <textarea
                                    required
                                    rows={4}
                                    value={data.message}
                                    onChange={(e) => setData('message', e.target.value)}
                                    placeholder={isTr ? 'Mesajınızı buraya yazabilirsiniz...' : 'Write your message here...'}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent focus:ring-1 focus:ring-site-accent transition-all resize-y"
                                />
                                {errors.message && (
                                    <p className="text-xs text-rose-400 mt-1">{errors.message}</p>
                                )}
                            </div>

                            {/* Hidden Bot Honeypot */}
                            <div className="opacity-0 pointer-events-none absolute -left-[9999px]" aria-hidden="true">
                                <input
                                    type="text"
                                    name="_hp_field"
                                    tabIndex="-1"
                                    autoComplete="off"
                                    value={data._hp_field}
                                    onChange={(e) => setData('_hp_field', e.target.value)}
                                />
                            </div>

                            {/* Turnstile / Bot Verification Widget */}
                            <TurnstileWidget
                                deferUntilVisible
                                onVerify={(token) => setData('turnstile_token', token)}
                            />

                            {errors.bot && (
                                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-center gap-2">
                                    <ShieldAlert className="w-4 h-4 shrink-0" />
                                    <span>{errors.bot}</span>
                                </div>
                            )}

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm hover:bg-site-accent-hover transition-all duration-200 disabled:opacity-50"
                            >
                                {processing ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>{isTr ? 'Gönderiliyor...' : 'Sending...'}</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4" />
                                        <span>{isTr ? 'Mesajı Gönder' : 'Send Message'}</span>
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </section>
    );
}
