import React, { useEffect, useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ImageInput from '../../../Components/ImageInput';
import { Save, User, Mail, Globe, Briefcase, Shield } from 'lucide-react';

const fieldClass = 'w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none';

const tabs = [
    { id: 'profile', label: 'Profil', icon: User },
    { id: 'contact', label: 'İletişim', icon: Mail },
    { id: 'stats', label: 'İstatistik', icon: Briefcase },
    { id: 'privacy', label: 'Gizlilik', icon: Shield },
    { id: 'branding', label: 'Görünüm', icon: Globe },
];

function FieldError({ message }) {
    if (!message) {
        return null;
    }

    return <p className="mt-1 text-xs text-rose-300">{message}</p>;
}

function SaveButton({ processing, label }) {
    return (
        <div className="flex justify-end">
            <button
                type="submit"
                disabled={processing}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15 text-sm disabled:opacity-60"
            >
                <Save className="w-4 h-4" />
                <span>{processing ? 'Kaydediliyor...' : label}</span>
            </button>
        </div>
    );
}

export default function SettingsIndex({ profile, branding, privacyContent = {}, activeTab = 'profile' }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [tab, setTab] = useState(activeTab);

    useEffect(() => {
        setTab(activeTab);
    }, [activeTab]);

    const profileForm = useForm({
        section: 'profile',
        profile: {
            name: profile?.name || 'Mahmut Tüysüz',
            title_tr: profile?.title_tr || '',
            title_en: profile?.title_en || '',
            subtitle_tr: profile?.subtitle_tr || '',
            subtitle_en: profile?.subtitle_en || '',
            about_tr: profile?.about_tr || '',
            about_en: profile?.about_en || '',
            location: profile?.location || '',
        },
    });

    const contactForm = useForm({
        section: 'contact',
        profile: {
            email: profile?.email || '',
        },
    });

    const statsForm = useForm({
        section: 'stats',
        profile: {
            experience_years: profile?.experience_years || '10+',
            completed_projects: profile?.completed_projects || '40+',
            tech_stack_count: profile?.tech_stack_count || '25+',
        },
    });

    const privacyForm = useForm({
        section: 'privacy',
        privacy_content: {
            tr: privacyContent?.tr || '',
            en: privacyContent?.en || '',
            active: privacyContent?.active !== false,
        },
    });

    const brandingForm = useForm({
        section: 'branding',
        branding: {
            favicon_url: branding?.favicon_url || '',
            banner_url: branding?.banner_url || '',
            site_title: branding?.site_title || 'Mahmut Tüysüz',
            tagline: branding?.tagline || 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
        },
        favicon_file: null,
        banner_file: null,
    });

    const submitSection = (form, section) => (event) => {
        event.preventDefault();
        form.post(`/${adminPrefix}/settings?tab=${section}`, {
            preserveScroll: true,
            forceFormData: section === 'branding',
        });
    };

    const setProfile = (field, value) => {
        profileForm.setData('profile', { ...profileForm.data.profile, [field]: value });
    };

    const setStats = (field, value) => {
        statsForm.setData('profile', { ...statsForm.data.profile, [field]: value });
    };

    const setBranding = (field, value) => {
        brandingForm.setData('branding', { ...brandingForm.data.branding, [field]: value });
    };

    return (
        <AdminLayout title="Site & Profil Ayarları">
            <Head title="Site Ayarları | Yönetim Paneli" />

            <div className="space-y-4 font-sans text-sm">
                <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-site-border bg-site-bg/60 p-1">
                    {tabs.map((item) => {
                        const Icon = item.icon;
                        const selected = tab === item.id;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setTab(item.id)}
                                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold ${selected ? 'bg-site-card text-white' : 'text-slate-400 hover:text-white'}`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </div>

                {tab === 'profile' && (
                    <form onSubmit={submitSection(profileForm, 'profile')} className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <h2 className="text-base font-bold text-white pb-3 border-b border-site-border">Temel Profil Bilgileri</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Görünecek İsim *</label>
                                <input type="text" required value={profileForm.data.profile.name} onChange={(e) => setProfile('name', e.target.value)} className={fieldClass} />
                                <FieldError message={profileForm.errors['profile.name']} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Konum / Şehir</label>
                                <input type="text" value={profileForm.data.profile.location} onChange={(e) => setProfile('location', e.target.value)} className={fieldClass} />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Unvan (TR) *</label>
                                <input type="text" required value={profileForm.data.profile.title_tr} onChange={(e) => setProfile('title_tr', e.target.value)} className={fieldClass} />
                                <FieldError message={profileForm.errors['profile.title_tr']} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Unvan (EN) *</label>
                                <input type="text" required value={profileForm.data.profile.title_en} onChange={(e) => setProfile('title_en', e.target.value)} className={fieldClass} />
                                <FieldError message={profileForm.errors['profile.title_en']} />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Hero Alt Başlık / Spot (TR) *</label>
                                <textarea required rows={2} value={profileForm.data.profile.subtitle_tr} onChange={(e) => setProfile('subtitle_tr', e.target.value)} className={fieldClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Hero Alt Başlık / Spot (EN) *</label>
                                <textarea required rows={2} value={profileForm.data.profile.subtitle_en} onChange={(e) => setProfile('subtitle_en', e.target.value)} className={fieldClass} />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Hakkımda Biyografi (TR) *</label>
                                <textarea required rows={6} value={profileForm.data.profile.about_tr} onChange={(e) => setProfile('about_tr', e.target.value)} className={fieldClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Hakkımda Biyografi (EN) *</label>
                                <textarea required rows={6} value={profileForm.data.profile.about_en} onChange={(e) => setProfile('about_en', e.target.value)} className={fieldClass} />
                            </div>
                        </div>
                        <SaveButton processing={profileForm.processing} label="Profili Kaydet" />
                    </form>
                )}

                {tab === 'contact' && (
                    <form onSubmit={submitSection(contactForm, 'contact')} className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-site-border flex-wrap gap-2">
                            <h2 className="text-base font-bold text-white">İletişim Bilgileri</h2>
                            <a href={`/${adminPrefix}/socials`} className="inline-flex items-center gap-1.5 text-xs text-site-accent hover:underline font-mono">
                                <Globe className="w-3.5 h-3.5" />
                                <span>Sosyal Ağlar Sayfasına Git &rarr;</span>
                            </a>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">E-posta Adresi *</label>
                            <input type="email" required value={contactForm.data.profile.email} onChange={(e) => contactForm.setData('profile', { email: e.target.value })} className={fieldClass} />
                            <FieldError message={contactForm.errors['profile.email']} />
                            <p className="text-xs text-slate-400 mt-2">
                                Sosyal medya hesaplarını sol menüdeki <strong>Sosyal Ağlar</strong> sayfasından yönetebilirsin.
                            </p>
                        </div>
                        <SaveButton processing={contactForm.processing} label="İletişimi Kaydet" />
                    </form>
                )}

                {tab === 'stats' && (
                    <form onSubmit={submitSection(statsForm, 'stats')} className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <h2 className="text-base font-bold text-white pb-3 border-b border-site-border">İstatistik Rozetleri</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Yıllık Deneyim</label>
                                <input type="text" placeholder="10+" value={statsForm.data.profile.experience_years} onChange={(e) => setStats('experience_years', e.target.value)} className={`${fieldClass} font-mono`} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Tamamlanan Projeler</label>
                                <input type="text" placeholder="40+" value={statsForm.data.profile.completed_projects} onChange={(e) => setStats('completed_projects', e.target.value)} className={`${fieldClass} font-mono`} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Teknoloji &amp; Araç Sayısı</label>
                                <input type="text" placeholder="25+" value={statsForm.data.profile.tech_stack_count} onChange={(e) => setStats('tech_stack_count', e.target.value)} className={`${fieldClass} font-mono`} />
                            </div>
                        </div>
                        <SaveButton processing={statsForm.processing} label="İstatistikleri Kaydet" />
                    </form>
                )}

                {tab === 'privacy' && (
                    <form onSubmit={submitSection(privacyForm, 'privacy')} className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <div className="flex items-center justify-between gap-4 pb-3 border-b border-site-border">
                            <h2 className="text-base font-bold text-white">Gizlilik Metni</h2>
                            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-200">
                                <span>{privacyForm.data.privacy_content.active ? 'Sitede görünür' : 'Gizli'}</span>
                                <span className="relative inline-flex h-5 w-9 shrink-0">
                                    <input
                                        type="checkbox"
                                        role="switch"
                                        checked={privacyForm.data.privacy_content.active}
                                        onChange={(e) => privacyForm.setData('privacy_content', { ...privacyForm.data.privacy_content, active: e.target.checked })}
                                        className="peer sr-only"
                                    />
                                    <span className="absolute inset-0 rounded-full bg-slate-700 transition peer-checked:bg-site-accent" />
                                    <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
                                </span>
                            </label>
                        </div>
                        <p className="text-xs text-slate-400">
                            Kapalıyken /gizlilik ve /privacy açılmaz, sitedeki bağlantı da kalkar. Boş satır paragraf ayırır. Satır <span className="font-mono"># </span> ile başlarsa başlık olur.
                        </p>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Gizlilik Metni (TR)</label>
                                <textarea rows={16} value={privacyForm.data.privacy_content.tr} onChange={(e) => privacyForm.setData('privacy_content', { ...privacyForm.data.privacy_content, tr: e.target.value })} className={fieldClass} />
                                <FieldError message={privacyForm.errors['privacy_content.tr']} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Privacy Notice (EN)</label>
                                <textarea rows={16} value={privacyForm.data.privacy_content.en} onChange={(e) => privacyForm.setData('privacy_content', { ...privacyForm.data.privacy_content, en: e.target.value })} className={fieldClass} />
                                <FieldError message={privacyForm.errors['privacy_content.en']} />
                            </div>
                        </div>
                        <SaveButton processing={privacyForm.processing} label="Gizlilik Metnini Kaydet" />
                    </form>
                )}

                {tab === 'branding' && (
                    <form onSubmit={submitSection(brandingForm, 'branding')} className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <h2 className="text-base font-bold text-white pb-3 border-b border-site-border">Site Görünümü</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Site Başlığı</label>
                                <input type="text" value={brandingForm.data.branding.site_title} onChange={(e) => setBranding('site_title', e.target.value)} className={fieldClass} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Slogan / Alt Başlık</label>
                                <input type="text" value={brandingForm.data.branding.tagline} onChange={(e) => setBranding('tagline', e.target.value)} className={fieldClass} />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                            <ImageInput
                                label="Site Favicon / Tarayıcı İkonu"
                                urlValue={brandingForm.data.branding.favicon_url}
                                fileValue={brandingForm.data.favicon_file}
                                onUrlChange={(url) => setBranding('favicon_url', url)}
                                onFileChange={(file) => brandingForm.setData('favicon_file', file)}
                                accept=".ico,.png,.svg,.jpg,.webp"
                                helperText="Tarayıcı sekmesinde, yer imlerinde ve kısayollarda görünen ikon. (Maks. 2 MB). Boş bırakılırsa varsayılan ikon kullanılır."
                            />
                            <ImageInput
                                label="Site Banner / Paylaşım Görseli"
                                urlValue={brandingForm.data.branding.banner_url}
                                fileValue={brandingForm.data.banner_file}
                                onUrlChange={(url) => setBranding('banner_url', url)}
                                onFileChange={(file) => brandingForm.setData('banner_file', file)}
                                accept="image/*"
                                helperText="Sosyal medya paylaşımlarında ve arama önizlemelerinde görünen kapak görseli."
                            />
                        </div>
                        <SaveButton processing={brandingForm.processing} label="Görünümü Kaydet" />
                    </form>
                )}
            </div>
        </AdminLayout>
    );
}
