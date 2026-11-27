import React from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ImageInput from '../../../Components/ImageInput';
import { Save, User, Mail, Globe, MapPin, Briefcase } from 'lucide-react';

export default function SettingsIndex({ profile, skills, branding }) {
    const { adminPrefix = 'admin' } = usePage().props;

    const { data, setData, post, processing, errors } = useForm({
        profile: {
            name: profile?.name || 'Mahmut Tüysüz',
            title_tr: profile?.title_tr || '',
            title_en: profile?.title_en || '',
            subtitle_tr: profile?.subtitle_tr || '',
            subtitle_en: profile?.subtitle_en || '',
            about_tr: profile?.about_tr || '',
            about_en: profile?.about_en || '',
            email: profile?.email || '',
            location: profile?.location || '',
            experience_years: profile?.experience_years || '10+',
            completed_projects: profile?.completed_projects || '40+',
            tech_stack_count: profile?.tech_stack_count || '25+',
        },
        skills: skills || [],
        branding: {
            favicon_url: branding?.favicon_url || '',
            banner_url: branding?.banner_url || '',
            site_title: branding?.site_title || 'Mahmut Tüysüz',
            tagline: branding?.tagline || 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
        },
        favicon_file: null,
        banner_file: null,
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post(`/${adminPrefix}/settings`, {
            forceFormData: true,
        });
    };

    const handleProfileChange = (field, value) => {
        setData('profile', {
            ...data.profile,
            [field]: value,
        });
    };

    const handleBrandingChange = (field, value) => {
        setData('branding', {
            ...data.branding,
            [field]: value,
        });
    };

    return (
        <AdminLayout title="Site & Profil Ayarları">
            <Head title="Site Ayarları | Yönetim Paneli" />

            <form onSubmit={handleSubmit} className="space-y-6 font-sans text-sm">
                {/* General Profile Card */}
                <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                    <h2 className="text-base font-bold text-white pb-3 border-b border-site-border flex items-center gap-2">
                        <User className="w-4 h-4 text-site-accent" />
                        <span>Temel Profil Bilgileri</span>
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Görünecek İsim *</label>
                            <input
                                type="text"
                                required
                                value={data.profile.name}
                                onChange={(e) => handleProfileChange('name', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Konum / Şehir</label>
                            <input
                                type="text"
                                value={data.profile.location}
                                onChange={(e) => handleProfileChange('location', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Unvan (TR) *</label>
                            <input
                                type="text"
                                required
                                value={data.profile.title_tr}
                                onChange={(e) => handleProfileChange('title_tr', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Unvan (EN) *</label>
                            <input
                                type="text"
                                required
                                value={data.profile.title_en}
                                onChange={(e) => handleProfileChange('title_en', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Hero Alt Başlık / Spot (TR) *</label>
                            <textarea
                                required
                                rows={2}
                                value={data.profile.subtitle_tr}
                                onChange={(e) => handleProfileChange('subtitle_tr', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Hero Alt Başlık / Spot (EN) *</label>
                            <textarea
                                required
                                rows={2}
                                value={data.profile.subtitle_en}
                                onChange={(e) => handleProfileChange('subtitle_en', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Hakkımda Biyografi (TR) *</label>
                            <textarea
                                required
                                rows={5}
                                value={data.profile.about_tr}
                                onChange={(e) => handleProfileChange('about_tr', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Hakkımda Biyografi (EN) *</label>
                            <textarea
                                required
                                rows={5}
                                value={data.profile.about_en}
                                onChange={(e) => handleProfileChange('about_en', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Contact Information */}
                <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-site-border flex-wrap gap-2">
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                            <Mail className="w-4 h-4 text-site-accent" />
                            <span>İletişim Bilgileri</span>
                        </h2>
                        <a
                            href={`/${adminPrefix}/socials`}
                            className="inline-flex items-center gap-1.5 text-xs text-site-accent hover:underline font-mono"
                        >
                            <Globe className="w-3.5 h-3.5" />
                            <span>Sosyal Ağlar Sayfasına Git &rarr;</span>
                        </a>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1.5">E-posta Adresi *</label>
                        <input
                            type="email"
                            required
                            value={data.profile.email}
                            onChange={(e) => handleProfileChange('email', e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                        />
                        <p className="text-xs text-slate-400 mt-2">
                            Sosyal medya hesaplarınızı (GitHub, LinkedIn, WhatsApp vb.) sol menüdeki <strong>Sosyal Ağlar</strong> sayfasından ikonları, bağlantıları ve sürükle-bırak sıralamalarıyla yönetebilirsiniz.
                        </p>
                    </div>
                </div>

                {/* Experience Statistics */}
                <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                    <h2 className="text-base font-bold text-white pb-3 border-b border-site-border flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-site-accent" />
                        <span>İstatistik Rozetleri</span>
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Yıllık Deneyim</label>
                            <input
                                type="text"
                                placeholder="10+"
                                value={data.profile.experience_years}
                                onChange={(e) => handleProfileChange('experience_years', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Tamamlanan Projeler</label>
                            <input
                                type="text"
                                placeholder="40+"
                                value={data.profile.completed_projects}
                                onChange={(e) => handleProfileChange('completed_projects', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Teknoloji &amp; Araç Sayısı</label>
                            <input
                                type="text"
                                placeholder="25+"
                                value={data.profile.tech_stack_count}
                                onChange={(e) => handleProfileChange('tech_stack_count', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none font-mono"
                            />
                        </div>
                    </div>
                </div>

                {/* Site Branding & Favicon Card */}
                <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                    <h2 className="text-base font-bold text-white pb-3 border-b border-site-border flex items-center gap-2">
                        <Globe className="w-4 h-4 text-site-accent" />
                        <span>Site Görünümü &amp; Favicon (Branding)</span>
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Site Başlığı</label>
                            <input
                                type="text"
                                value={data.branding.site_title}
                                onChange={(e) => handleBrandingChange('site_title', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5">Slogan / Alt Başlık</label>
                            <input
                                type="text"
                                value={data.branding.tagline}
                                onChange={(e) => handleBrandingChange('tagline', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                        <ImageInput
                            label="Site Favicon / Tarayıcı İkonu"
                            urlValue={data.branding.favicon_url}
                            fileValue={data.favicon_file}
                            onUrlChange={(url) => handleBrandingChange('favicon_url', url)}
                            onFileChange={(file) => setData('favicon_file', file)}
                            accept=".ico,.png,.svg,.jpg,.webp"
                            helperText="Tarayıcı sekmesinde, yer imlerinde ve kısayollarda görünen ikon. (Maks. 2 MB). Boş bırakılırsa varsayılan /favicon.ico kullanılır."
                        />

                        <ImageInput
                            label="Site Banner / Paylaşım Görseli (OG & Twitter Image)"
                            urlValue={data.branding.banner_url}
                            fileValue={data.banner_file}
                            onUrlChange={(url) => handleBrandingChange('banner_url', url)}
                            onFileChange={(file) => setData('banner_file', file)}
                            accept="image/*"
                            helperText="Sosyal medya paylaşımlarında (LinkedIn, Twitter, WhatsApp) ve arama motoru önizlemelerinde sitenin kapak/banner görseli."
                        />
                    </div>
                </div>

                {/* Submit Action */}
                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15 text-sm"
                    >
                        <Save className="w-4 h-4" />
                        <span>Değişiklikleri Kaydet</span>
                    </button>
                </div>
            </form>
        </AdminLayout>
    );
}
