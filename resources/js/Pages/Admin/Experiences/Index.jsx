import React, { useState } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import DatePicker from '../../../Components/DatePicker';
import {
    Plus,
    Edit2,
    Trash2,
    X,
    Save,
    Building2,
    Calendar,
    RotateCcw,
    AlertTriangle,
    CheckCircle2
} from 'lucide-react';

export default function ExperiencesIndex({ experiences, status = 'active', activeCount = 0, trashedCount = 0 }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [modalOpen, setModalOpen] = useState(false);
    const [editingExp, setEditingExp] = useState(null);

    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet, Sil',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    const { data, setData, post, put, processing, reset } = useForm({
        company: '',
        role_tr: '',
        role_en: '',
        start_date: new Date().toISOString().split('T')[0],
        end_date: '',
        is_current: true,
        description_tr: '',
        description_en: '',
        technologies: '',
    });

    const openCreateModal = () => {
        setEditingExp(null);
        reset();
        setData({
            company: '',
            role_tr: '',
            role_en: '',
            start_date: new Date().toISOString().split('T')[0],
            end_date: '',
            is_current: true,
            description_tr: '',
            description_en: '',
            technologies: '',
        });
        setModalOpen(true);
    };

    const openEditModal = (exp) => {
        setEditingExp(exp);
        const startDateStr = exp.start_date ? exp.start_date.split('T')[0] : '';
        const endDateStr = exp.end_date ? exp.end_date.split('T')[0] : '';
        const isCurrentJob = !exp.end_date;

        setData({
            company: exp.company,
            role_tr: exp.role_tr,
            role_en: exp.role_en,
            start_date: startDateStr,
            end_date: endDateStr,
            is_current: isCurrentJob,
            description_tr: exp.description_tr,
            description_en: exp.description_en,
            technologies: Array.isArray(exp.technologies) ? exp.technologies.join(', ') : '',
        });
        setModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const payload = {
            company: data.company,
            role_tr: data.role_tr,
            role_en: data.role_en,
            start_date: data.start_date,
            end_date: data.is_current ? null : (data.end_date || null),
            description_tr: data.description_tr,
            description_en: data.description_en,
            technologies: data.technologies ? data.technologies.split(',').map((t) => t.trim()).filter(Boolean) : [],
        };

        if (editingExp) {
            router.put(`/${adminPrefix}/experiences/${editingExp.id}`, payload, {
                onSuccess: () => setModalOpen(false),
            });
        } else {
            router.post(`/${adminPrefix}/experiences`, payload, {
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = (id, company) => {
        setConfirmState({
            isOpen: true,
            title: 'Deneyimi Çöp Kutusuna Taşı',
            message: `"${company}" deneyimini çöp kutusuna taşımak istediğinize emin misiniz? (Daha sonra geri yüklenebilir)`,
            confirmText: 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/experiences/${id}`, {
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleRestore = (id, company) => {
        setConfirmState({
            isOpen: true,
            title: 'Deneyimi Geri Yükle',
            message: `"${company}" deneyimini yayına geri yüklemek istiyor musunuz?`,
            confirmText: 'Geri Yükle',
            type: 'info',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.post(`/${adminPrefix}/experiences/${id}/restore`, {}, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const handleForceDelete = (id, company) => {
        setConfirmState({
            isOpen: true,
            title: 'Kalıcı Olarak Sil',
            message: `"${company}" deneyimini kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`,
            confirmText: 'Kalıcı Olarak Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/experiences/${id}/force`, {
                    preserveScroll: true,
                    onSuccess: () => setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false })),
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    const isTrashedView = status === 'trashed';

    return (
        <AdminLayout title="Deneyim Yönetimi">
            <Head title="Deneyimler | Yönetim Paneli" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <p className="text-sm font-sans text-slate-300">
                        Kariyer geçmişiniz, çalıştığınız şirketler ve üstlendiğiniz roller.
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                        Tarih bazlı akıllı sıralama: Halen devam edilen pozisyonlar otomatik olarak en üstte, geçmiş işler ise son ayrılma tarihine göre yukarıdan aşağıya sıralanır.
                    </p>
                </div>
                {!isTrashedView && (
                    <button
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm font-sans hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15 self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Yeni Deneyim Ekle</span>
                    </button>
                )}
            </div>

            {/* Status Tabs: Active vs Trashed */}
            <div className="flex flex-wrap items-center gap-2 border-b border-site-border pb-3">
                <button
                    onClick={() => router.get(`/${adminPrefix}/experiences`, { status: 'active' }, { preserveState: true })}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all flex items-center gap-2 ${
                        !isTrashedView
                            ? 'bg-site-accent text-slate-950 font-bold'
                            : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                    }`}
                >
                    <span>Aktif Deneyimler</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] ${!isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                        {activeCount}
                    </span>
                </button>
                <button
                    onClick={() => router.get(`/${adminPrefix}/experiences`, { status: 'trashed' }, { preserveState: true })}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold font-sans transition-all flex items-center gap-2 ${
                        isTrashedView
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-site-card border border-site-border text-slate-300 hover:text-white'
                    }`}
                >
                    <span>Çöp Kutusu (Silinenler)</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] ${isTrashedView ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}>
                        {trashedCount}
                    </span>
                </button>
            </div>

            {isTrashedView && (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                        <span className="font-semibold text-amber-300">Çöp Kutusundaki Deneyimler:</span> Bu kayıtlar yayından kaldırılmıştır. İstediğiniz zaman geri yükleyebilir veya kalıcı olarak silebilirsiniz.
                    </div>
                </div>
            )}

            {/* List */}
            <div className="space-y-4">
                {experiences.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm border border-site-border rounded-2xl bg-site-card">
                        {isTrashedView ? 'Çöp kutusunda silinmiş deneyim bulunmuyor.' : 'Henüz deneyim kaydı eklenmemiş.'}
                    </div>
                ) : (
                    experiences.map((exp) => (
                        <div
                            key={exp.id}
                            className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-start justify-between gap-4 ${
                                !exp.end_date
                                    ? 'bg-site-card border-site-accent/40 shadow-lg shadow-site-accent/5'
                                    : 'border-site-border bg-site-card hover:border-slate-700'
                            }`}
                        >
                            <div className="space-y-2 max-w-3xl">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-base font-bold text-white font-sans">
                                        {exp.role_tr}
                                    </h3>
                                    <span className="text-slate-500">•</span>
                                    <span className="text-sm font-semibold text-site-accent font-sans">
                                        {exp.company}
                                    </span>
                                    {!exp.end_date && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                            <span>Devam Ediyor</span>
                                        </span>
                                    )}
                                </div>

                                <div className="inline-flex items-center gap-1.5 text-xs text-slate-300 font-sans">
                                    <Calendar className="w-3.5 h-3.5 text-site-accent" />
                                    <span>{exp.period_tr}</span>
                                </div>

                                <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line font-sans">
                                    {exp.description_tr}
                                </p>

                                {exp.technologies && exp.technologies.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-2">
                                        {exp.technologies.map((t, idx) => (
                                            <span key={idx} className="px-2.5 py-0.5 rounded-md bg-slate-900 text-slate-300 border border-site-border text-xs font-sans font-medium">
                                                {t}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end md:self-start">
                                {isTrashedView ? (
                                    <>
                                        <button
                                            onClick={() => handleRestore(exp.id, exp.company)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 transition-colors text-xs font-semibold"
                                            title="Geri Yükle"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Geri Yükle</span>
                                        </button>
                                        <button
                                            onClick={() => handleForceDelete(exp.id, exp.company)}
                                            className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-colors"
                                            title="Kalıcı Olarak Sil"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            onClick={() => openEditModal(exp)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-slate-400 hover:text-site-accent transition-colors"
                                            title="Düzenle"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(exp.id, exp.company)}
                                            className="p-2 rounded-lg bg-slate-900 border border-site-border text-rose-400 hover:bg-rose-500/10 transition-colors"
                                            title="Çöp Kutusuna Taşı"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
                    <div className="bg-site-card border border-site-border w-full max-w-2xl rounded-2xl shadow-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
                        <div className="flex items-center justify-between pb-4 mb-4 border-b border-site-border">
                            <h3 className="font-sans font-bold text-white text-lg">
                                {editingExp ? 'Deneyimi Düzenle' : 'Yeni Deneyim Ekle'}
                            </h3>
                            <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4 font-sans text-sm">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Şirket / Kurum Adı *</label>
                                <input
                                    type="text"
                                    required
                                    value={data.company}
                                    onChange={(e) => setData('company', e.target.value)}
                                    placeholder="Örn: Adorel Lojistik Yazılım Bilişim A.Ş."
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Rol / Unvan (TR) *</label>
                                    <input
                                        type="text"
                                        required
                                        value={data.role_tr}
                                        onChange={(e) => setData('role_tr', e.target.value)}
                                        placeholder="Kıdemli Yazılım Geliştirme Uzmanı"
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-300 mb-1.5">Rol / Unvan (EN) *</label>
                                    <input
                                        type="text"
                                        required
                                        value={data.role_en}
                                        onChange={(e) => setData('role_en', e.target.value)}
                                        placeholder="Senior Software Developer"
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                    />
                                </div>
                            </div>

                            {/* Date Selection Area with DatePicker & Ongoing Toggle */}
                            <div className="p-4 rounded-xl border border-site-border bg-slate-900/60 space-y-3">
                                <span className="block text-xs font-semibold text-white tracking-wider">
                                    Çalışma Süresi &amp; Tarih Seçimi
                                </span>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                                            İşe Başlama Tarihi *
                                        </label>
                                        <DatePicker
                                            value={data.start_date}
                                            onChange={(dateStr) => setData('start_date', dateStr)}
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center justify-between">
                                            <span>İşten Ayrılma Tarihi</span>
                                            {data.is_current && (
                                                <span className="text-[10px] text-emerald-400 font-semibold">Devam Ediyor</span>
                                            )}
                                        </label>
                                        <DatePicker
                                            value={data.end_date}
                                            onChange={(dateStr) => setData('end_date', dateStr)}
                                            disabled={data.is_current}
                                            placeholder={data.is_current ? 'Halen Devam Ediyor' : 'Bitiş Tarihi Seçin'}
                                        />
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-slate-800">
                                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={data.is_current}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                setData((prev) => ({
                                                    ...prev,
                                                    is_current: checked,
                                                    end_date: checked ? '' : prev.end_date,
                                                }));
                                            }}
                                            className="w-4 h-4 rounded text-site-accent bg-site-bg border-site-border focus:ring-site-accent cursor-pointer"
                                        />
                                        <span className="text-xs font-medium text-slate-200">
                                            Halen bu kurumda çalışıyorum (Devam Ediyor — Bitiş Tarihi Yok)
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Açıklama &amp; Sorumluluklar (TR) *</label>
                                <textarea
                                    required
                                    rows={4}
                                    value={data.description_tr}
                                    onChange={(e) => setData('description_tr', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Açıklama &amp; Sorumluluklar (EN) *</label>
                                <textarea
                                    required
                                    rows={4}
                                    value={data.description_en}
                                    onChange={(e) => setData('description_en', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1.5">Teknoloji Yığını (Virgülle ayırın)</label>
                                <input
                                    type="text"
                                    placeholder="PHP, Laravel, React, TypeScript, Docker, Redis"
                                    value={data.technologies}
                                    onChange={(e) => setData('technologies', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-site-border">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors text-sm"
                                >
                                    <Save className="w-4 h-4" />
                                    <span>{editingExp ? 'Güncelle' : 'Kaydet'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            <ConfirmModal
                isOpen={confirmState.isOpen}
                onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
                onConfirm={confirmState.onConfirm}
                title={confirmState.title}
                message={confirmState.message}
                confirmText={confirmState.confirmText}
                type={confirmState.type}
                loading={confirmState.loading}
            />
        </AdminLayout>
    );
}
