import React, { useState } from 'react';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import {
    Server,
    Mail,
    Send,
    Save,
    Eye,
    EyeOff,
    CheckCircle2,
    AlertCircle,
    Zap,
    Shield,
    LoaderCircle,
    HelpCircle,
    Plus,
    Trash2,
    Edit3,
    User,
    Inbox,
    KeyRound,
    X,
} from 'lucide-react';

export default function MailIndex({ settings, accounts = [] }) {
    const { adminPrefix = 'admin' } = usePage().props;
    const [showPassword, setShowPassword] = useState(false);
    const [testEmail, setTestEmail] = useState(settings?.notify_email || 'info@mahmuttuysuz.net');
    const [testing, setTesting] = useState(false);
    const [testResult, setTestResult] = useState(null);

    // Account modal state
    const [accountModalOpen, setAccountModalOpen] = useState(false);
    const [editingAccount, setEditingAccount] = useState(null);
    const [accountForm, setAccountForm] = useState({
        email: '',
        name: '',
        password: '',
        is_default_sender: false,
        is_default_notify: false,
        is_active: true,
    });
    const [accountProcessing, setAccountProcessing] = useState(false);
    const [accountError, setAccountError] = useState(null);

    const { data, setData, post, processing, errors } = useForm({
        mailer: settings?.mailer || 'smtp',
        host: settings?.host || 'smtp.gmail.com',
        port: settings?.port || 587,
        username: settings?.username || '',
        password: settings?.password || '',
        encryption: settings?.encryption || 'tls',
        verify_peer: settings?.verify_peer ?? false,
        from_address: settings?.from_address || (accounts[0]?.email || 'info@mahmuttuysuz.net'),
        from_name: settings?.from_name || (accounts[0]?.name || 'Mahmut Tüysüz'),
        notify_email: settings?.notify_email || (accounts[0]?.email || 'info@mahmuttuysuz.net'),
        is_active: settings?.is_active ?? true,
    });

    const selectedSenderAccount = accounts.find((a) => a.email === data.from_address);

    const handleSubmit = (e) => {
        e.preventDefault();
        post(`/${adminPrefix}/mail-settings`);
    };

    const handleFromAddressChange = (email) => {
        const acc = accounts.find((a) => a.email === email);
        setData((prev) => ({
            ...prev,
            from_address: email,
            from_name: acc?.name || prev.from_name,
            username: email,
            password: acc?.password || prev.password,
        }));
    };

    const openCreateAccountModal = () => {
        setEditingAccount(null);
        setAccountForm({
            email: '',
            name: '',
            password: '',
            is_default_sender: accounts.length === 0,
            is_default_notify: accounts.length === 0,
            is_active: true,
        });
        setAccountError(null);
        setAccountModalOpen(true);
    };

    const openEditAccountModal = (acc) => {
        setEditingAccount(acc);
        setAccountForm({
            email: acc.email,
            name: acc.name,
            password: '',
            is_default_sender: Boolean(acc.is_default_sender),
            is_default_notify: Boolean(acc.is_default_notify),
            is_active: Boolean(acc.is_active),
        });
        setAccountError(null);
        setAccountModalOpen(true);
    };

    const handleSaveAccount = (e) => {
        e.preventDefault();
        setAccountProcessing(true);
        setAccountError(null);

        if (editingAccount) {
            router.put(`/${adminPrefix}/mail-accounts/${editingAccount.id}`, accountForm, {
                onSuccess: () => {
                    setAccountModalOpen(false);
                },
                onError: (errs) => {
                    setAccountError(Object.values(errs)[0] || 'Hesap güncellenemedi.');
                },
                onFinish: () => setAccountProcessing(false),
            });
        } else {
            router.post(`/${adminPrefix}/mail-accounts`, accountForm, {
                onSuccess: () => {
                    setAccountModalOpen(false);
                },
                onError: (errs) => {
                    setAccountError(Object.values(errs)[0] || 'Hesap eklenemedi.');
                },
                onFinish: () => setAccountProcessing(false),
            });
        }
    };

    const handleDeleteAccount = (acc) => {
        if (!confirm(`'${acc.email}' hesabını silmek istediğinize emin misiniz?`)) return;

        router.delete(`/${adminPrefix}/mail-accounts/${acc.id}`);
    };

    const applyPreset = (preset) => {
        if (preset === 'gmail') {
            setData((prev) => ({
                ...prev,
                mailer: 'smtp',
                host: 'smtp.gmail.com',
                port: 587,
                encryption: 'tls',
                verify_peer: false,
            }));
        } else if (preset === 'yandex') {
            setData((prev) => ({
                ...prev,
                mailer: 'smtp',
                host: 'smtp.yandex.com',
                port: 465,
                encryption: 'ssl',
                verify_peer: false,
            }));
        } else if (preset === 'outlook') {
            setData((prev) => ({
                ...prev,
                mailer: 'smtp',
                host: 'smtp.office365.com',
                port: 587,
                encryption: 'tls',
                verify_peer: false,
            }));
        } else if (preset === 'log') {
            setData((prev) => ({
                ...prev,
                mailer: 'log',
            }));
        }
    };

    const handleSendTestMail = async (e) => {
        e.preventDefault();
        if (!testEmail) return;

        setTesting(true);
        setTestResult(null);

        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const res = await fetch(`/${adminPrefix}/mail-settings/test`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                },
                body: JSON.stringify({ test_email: testEmail }),
            });

            const json = await res.json();
            if (res.ok && json.success) {
                setTestResult({
                    type: 'success',
                    message: json.message || 'Test e-postası başarıyla gönderildi!',
                });
            } else {
                setTestResult({
                    type: 'error',
                    message: json.message || 'E-posta gönderilemedi. Lütfen sunucu ve kimlik bilgilerini kontrol edin.',
                });
            }
        } catch (err) {
            setTestResult({
                type: 'error',
                message: 'Bağlantı hatası: ' + err.message,
            });
        } finally {
            setTesting(false);
        }
    };

    return (
        <AdminLayout title="E-posta Sunucusu & Hesap Yönetimi">
            <Head title="E-posta Sunucu & Hesap Ayarları | Yönetim Paneli" />

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-site-text flex items-center gap-2.5">
                        <Server className="w-5 h-5 sm:w-6 sm:h-6 text-site-accent shrink-0" />
                        <span>E-posta Sunucusu & Hesap Yönetimi</span>
                    </h1>
                    <p className="text-sm text-site-muted mt-1">
                        Sistem e-posta hesapları, şifreleri, SMTP sunucusu ve bildirim yapılandırması
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <a
                        href={`/${adminPrefix}/mailbox`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-site-border bg-site-card text-xs font-semibold text-site-accent hover:border-site-accent transition-colors"
                    >
                        <Inbox className="w-4 h-4" />
                        <span>Gelen Kutusuna Git</span>
                    </a>

                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-medium border ${
                        data.is_active
                            ? 'border-emerald-500/30 bg-emerald-950/60 text-emerald-400'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}>
                        <span className={`w-2 h-2 rounded-full ${data.is_active ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                        <span>{data.is_active ? 'Servis Aktif' : 'Servis Pasif'}</span>
                    </span>
                </div>
            </div>

            {/* 1. SECTION: Managed Mail Accounts (Artırılabilir E-posta Hesapları) */}
            <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4 mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-site-border">
                    <div className="flex items-center gap-2">
                        <KeyRound className="w-5 h-5 text-site-accent" />
                        <div>
                            <h2 className="text-base font-bold text-site-text">Kayıtlı E-posta Hesapları & Şifreleri</h2>
                            <p className="text-xs text-site-muted">
                                Gelen kutusu ve giden e-postalar için tanımlanmış kurumsal e-posta adresleri
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateAccountModal}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-site-accent text-slate-950 font-semibold text-xs hover:bg-site-accent-hover transition-colors shadow-sm"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Yeni E-posta Hesabı Ekle</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                    {accounts.map((acc) => (
                        <div
                            key={acc.id}
                            className={`p-4 rounded-xl border transition-all ${
                                acc.email === data.from_address
                                    ? 'border-site-accent/60 bg-site-accent/5'
                                    : 'border-site-border bg-site-bg/60'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="min-w-0">
                                    <div className="text-sm font-bold text-site-text truncate">{acc.name}</div>
                                    <div className="text-xs font-mono text-site-accent truncate">{acc.email}</div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => openEditAccountModal(acc)}
                                        title="Düzenle"
                                        className="p-1 rounded text-site-muted hover:text-site-accent hover:bg-site-card transition-colors"
                                    >
                                        <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    {accounts.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteAccount(acc)}
                                            title="Sil"
                                            className="p-1 rounded text-site-muted hover:text-rose-400 hover:bg-site-card transition-colors"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-2 border-t border-site-border/60 text-[11px]">
                                {acc.is_default_sender && (
                                    <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/30 font-medium">
                                        Varsayılan Gönderen
                                    </span>
                                )}
                                {acc.is_default_notify && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-medium">
                                        İletişim Bildirimi
                                    </span>
                                )}
                                <span className="text-site-muted font-mono ml-auto">
                                    {acc.password ? '••••••••' : 'Şifre Yok'}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Quick Presets Bar */}
            <div className="p-4 rounded-xl border border-site-border bg-site-card mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-site-text">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <span>Hızlı Sunucu Şablonları:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => applyPreset('gmail')}
                        className="px-3 py-1.5 rounded-lg border border-site-border bg-site-bg text-site-text text-xs hover:border-site-accent hover:text-site-accent transition-colors"
                    >
                        Gmail (smtp.gmail.com / 587)
                    </button>
                    <button
                        type="button"
                        onClick={() => applyPreset('yandex')}
                        className="px-3 py-1.5 rounded-lg border border-site-border bg-site-bg text-site-text text-xs hover:border-site-accent hover:text-site-accent transition-colors"
                    >
                        Yandex (smtp.yandex.com / 465)
                    </button>
                    <button
                        type="button"
                        onClick={() => applyPreset('outlook')}
                        className="px-3 py-1.5 rounded-lg border border-site-border bg-site-bg text-site-text text-xs hover:border-site-accent hover:text-site-accent transition-colors"
                    >
                        Outlook (smtp.office365.com / 587)
                    </button>
                    <button
                        type="button"
                        onClick={() => applyPreset('log')}
                        className="px-3 py-1.5 rounded-lg border border-site-border bg-site-bg text-site-text text-xs hover:border-site-accent hover:text-site-accent transition-colors"
                    >
                        Log Modu (Test)
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Settings Form (2 Cols) */}
                <div className="lg:col-span-2">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {Object.keys(errors).length > 0 && (
                            <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs space-y-1">
                                <div className="font-bold flex items-center gap-2 text-rose-200">
                                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                                    <span>Ayarlar kaydedilemedi, lütfen aşağıdaki hataları kontrol edin:</span>
                                </div>
                                <ul className="list-disc list-inside space-y-0.5 pl-6">
                                    {Object.values(errors).map((err, idx) => (
                                        <li key={idx}>{err}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {/* 2. SECTION: SENDER & NOTIFICATION (Seçimli ve Görünen Ad Otomatik) */}
                        <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                            <h2 className="text-base font-bold text-site-text pb-3 border-b border-site-border flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-site-accent" />
                                    <span>Gönderen & Bildirim Adresleri</span>
                                </div>
                                <span className="text-xs text-site-muted font-normal">
                                    Eklenen hesaplardan seçilir
                                </span>
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-site-text mb-1.5">
                                        Gönderen E-posta Adresi (From Address) *
                                    </label>
                                    <select
                                        value={data.from_address}
                                        onChange={(e) => handleFromAddressChange(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono"
                                    >
                                        {accounts.map((acc) => (
                                            <option key={acc.id} value={acc.email}>
                                                {acc.email} ({acc.name})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-site-text mb-1.5">
                                        Gönderen Görünen Adı (Otomatik)
                                    </label>
                                    <div className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-card text-site-text text-sm flex items-center justify-between">
                                        <span className="font-semibold">{selectedSenderAccount?.name || data.from_name || 'Mahmut Tüysüz'}</span>
                                        <span className="text-[11px] text-site-muted font-mono">Hesaptan Alındı</span>
                                    </div>
                                    <span className="text-[11px] text-site-muted mt-1 block">
                                        Ad bilgisi seçili hesabın kayıtlı adından dinamik olarak kullanılır.
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-site-text mb-1.5">
                                    İletişim Mesajı Bildirim E-postası (Admin) *
                                </label>
                                <select
                                    value={data.notify_email}
                                    onChange={(e) => setData('notify_email', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono"
                                >
                                    {accounts.map((acc) => (
                                        <option key={acc.id} value={acc.email}>
                                            {acc.email} ({acc.name})
                                        </option>
                                    ))}
                                </select>
                                <span className="text-[11px] text-site-muted mt-1 block">
                                    Ziyaretçiler web sitenizdeki iletişim formunu doldurduğunda bildirim bu hesaba düşer ve Mailbox gelen kutusunda görünür.
                                </span>
                            </div>
                        </div>

                        {/* 3. SECTION: SERVER & CONNECTION */}
                        <div className="p-4 sm:p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                            <h2 className="text-base font-bold text-site-text pb-3 border-b border-site-border flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Server className="w-4 h-4 text-site-accent" />
                                    <span>Sunucu & Bağlantı Parametreleri</span>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-normal">
                                    <input
                                        type="checkbox"
                                        checked={data.is_active}
                                        onChange={(e) => setData('is_active', e.target.checked)}
                                        className="rounded border-site-border text-site-accent focus:ring-site-accent w-4 h-4 cursor-pointer"
                                    />
                                    <span className="text-site-text">Sistem E-postalarını Etkinleştir</span>
                                </label>
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-site-text mb-1.5">Sürücü (Mailer)</label>
                                    <select
                                        value={data.mailer}
                                        onChange={(e) => setData('mailer', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none"
                                    >
                                        <option value="smtp">SMTP (Tavsiye Edilen)</option>
                                        <option value="sendmail">Sendmail</option>
                                        <option value="log">Log (Geliştirme / Test)</option>
                                    </select>
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-sm font-medium text-site-text mb-1.5">
                                        SMTP Sunucu Adresi (Host) *
                                    </label>
                                    <input
                                        type="text"
                                        required={data.mailer === 'smtp'}
                                        placeholder="Örn: smtp.gmail.com veya mail.siteniz.com"
                                        value={data.host}
                                        onChange={(e) => setData('host', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-site-text mb-1.5">Port Numarası *</label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        max="65535"
                                        value={data.port}
                                        onChange={(e) => setData('port', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono"
                                    />
                                    <span className="text-[11px] text-site-muted mt-1 block">
                                        Genellikle TLS için 587, SSL için 465, yerel için 25
                                    </span>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-site-text mb-1.5">Şifreleme (Encryption)</label>
                                    <select
                                        value={data.encryption}
                                        onChange={(e) => setData('encryption', e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none"
                                    >
                                        <option value="tls">TLS (Önerilen - Port 587)</option>
                                        <option value="ssl">SSL (Port 465)</option>
                                        <option value="none">Şifrelemesiz (None / Port 25)</option>
                                    </select>
                                </div>
                            </div>

                            {/* SSL Verify Peer Toggle */}
                            <div className="pt-3 border-t border-site-border">
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={data.verify_peer}
                                        onChange={(e) => setData('verify_peer', e.target.checked)}
                                        className="mt-0.5 rounded border-site-border text-site-accent focus:ring-site-accent w-4 h-4 cursor-pointer"
                                    />
                                    <div>
                                        <span className="text-sm font-medium text-site-text block">
                                            SSL / TLS Sertifika Doğrulaması (Verify Peer)
                                        </span>
                                        <span className="text-xs text-site-muted block mt-0.5 leading-relaxed">
                                            Windows / XAMPP yerel ortamında veya cPanel paylaşımlı SSL sunucularında <em>"certificate verify failed"</em> hatasını önlemek için bu seçeneği <strong>kapalı (önerilen)</strong> tutunuz.
                                        </span>
                                    </div>
                                </label>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-site-accent text-slate-950 font-semibold text-sm hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/20 disabled:opacity-50"
                            >
                                <Save className="w-4 h-4" />
                                <span>{processing ? 'Kaydediliyor...' : 'Sunucu Ayarlarını Kaydet'}</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Sidebar: Live Test & Information (1 Col) */}
                <div className="space-y-6">
                    {/* Live SMTP Connection Tester Card */}
                    <div className="p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <h2 className="text-base font-bold text-site-text pb-3 border-b border-site-border flex items-center gap-2">
                            <Send className="w-4 h-4 text-emerald-400" />
                            <span>Canlı SMTP Testi</span>
                        </h2>

                        <p className="text-xs text-site-muted leading-relaxed">
                            Mevcut kaydedilmiş sunucu ayarlarıyla belirttiğiniz bir adrese deneme e-postası göndererek bağlantıyı sınayın:
                        </p>

                        <form onSubmit={handleSendTestMail} className="space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-site-text mb-1">
                                    Alıcı Test E-postası
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={testEmail}
                                    onChange={(e) => setTestEmail(e.target.value)}
                                    placeholder="test@example.com"
                                    className="w-full px-3 py-2 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono text-xs"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={testing || !testEmail}
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/60 text-emerald-300 font-semibold text-xs hover:bg-emerald-900/60 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                                {testing ? (
                                    <>
                                        <LoaderCircle className="w-4 h-4 animate-spin text-emerald-400" />
                                        <span>Test E-postası Gönderiliyor...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-3.5 h-3.5" />
                                        <span>Bağlantıyı Sına & Test Maili Gönder</span>
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Test Status Alert */}
                        {testResult && (
                            <div className={`p-3.5 rounded-lg text-xs border ${
                                testResult.type === 'success'
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            }`}>
                                <div className="flex items-start gap-2.5">
                                    {testResult.type === 'success' ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                    ) : (
                                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                                    )}
                                    <div className="leading-relaxed break-words">{testResult.message}</div>
                                </div>
                                {testResult.type === 'error' && (testResult.message.includes('certificate verify') || testResult.message.includes('STARTTLS')) && (
                                    <div className="mt-2.5 pt-2 border-t border-rose-500/20 text-[11px] text-amber-300 leading-relaxed">
                                        💡 <strong>Hızlı Çözüm:</strong> Sol taraftaki <em>"SSL / TLS Sertifika Doğrulaması (Verify Peer)"</em> kutusunun işaretini kaldırıp (kapalı bırakıp) <strong>"Sunucu Ayarlarını Kaydet"</strong> butonuna basınız. Ardından testi tekrar çalıştırınız.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Help & Guide Card */}
                    <div className="p-6 rounded-2xl border border-site-border bg-site-card space-y-3">
                        <h3 className="text-sm font-bold text-site-text flex items-center gap-2">
                            <HelpCircle className="w-4 h-4 text-site-accent" />
                            <span>Kurulum İpuçları</span>
                        </h3>

                        <div className="space-y-3 text-xs text-site-muted leading-relaxed">
                            <div>
                                <strong className="text-site-text block mb-0.5">Çoklu Hesap Desteği:</strong>
                                İster `info@`, ister `admin@` veya `destek@` gibi istediğiniz kadar e-posta adresi ekleyip şifrelerini tanımlayabilirsiniz.
                            </div>

                            <div>
                                <strong className="text-site-text block mb-0.5">Özel Hosting / cPanel:</strong>
                                `mail.mahmuttuysuz.net` gibi sunucu adresinizi, port `587` veya `465` seçerek ve ilgili hesabın şifresini girerek kullanabilirsiniz.
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Account Modal (Create & Edit) */}
            {accountModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md bg-site-card border border-site-border rounded-2xl shadow-2xl p-4 sm:p-6 relative max-h-[90vh] overflow-y-auto">
                        <button
                            type="button"
                            onClick={() => setAccountModalOpen(false)}
                            className="absolute right-4 top-4 text-site-muted hover:text-site-text p-1"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-site-border">
                            <div className="p-2 rounded-lg bg-site-accent/10 text-site-accent">
                                <KeyRound className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-site-text">
                                    {editingAccount ? 'E-posta Hesabını Düzenle' : 'Yeni E-posta Hesabı Ekle'}
                                </h3>
                                <p className="text-xs text-site-muted">Gelen kutusu ve SMTP için hesap bilgileri</p>
                            </div>
                        </div>

                        {accountError && (
                            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                                {accountError}
                            </div>
                        )}

                        <form onSubmit={handleSaveAccount} className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-site-text mb-1">
                                    E-posta Adresi *
                                </label>
                                <input
                                    type="email"
                                    required
                                    placeholder="Örn: info@mahmuttuysuz.net"
                                    value={accountForm.email}
                                    onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                                    className="w-full px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-site-text mb-1">
                                    Görünen Ad (Gönderen İsmi) *
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Örn: Mahmut Tüysüz veya Sistem Yöneticisi"
                                    value={accountForm.name}
                                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                                    className="w-full px-3.5 py-2 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-site-text mb-1">
                                    E-posta Şifresi {editingAccount && <span className="text-site-muted font-normal">(Değiştirmek istemiyorsanız boş bırakın)</span>}
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder={editingAccount ? '••••••••' : 'Hesap şifresi'}
                                        value={accountForm.password}
                                        onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
                                        className="w-full pl-3.5 pr-10 py-2 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:border-site-accent outline-none font-mono"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-site-muted hover:text-site-text p-1"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div className="pt-2 space-y-2 border-t border-site-border text-xs">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={accountForm.is_default_sender}
                                        onChange={(e) => setAccountForm({ ...accountForm, is_default_sender: e.target.checked })}
                                        className="rounded border-site-border text-site-accent focus:ring-site-accent w-4 h-4 cursor-pointer"
                                    />
                                    <span className="text-site-text">Sistem genelinde varsayılan gönderen yap</span>
                                </label>

                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={accountForm.is_default_notify}
                                        onChange={(e) => setAccountForm({ ...accountForm, is_default_notify: e.target.checked })}
                                        className="rounded border-site-border text-site-accent focus:ring-site-accent w-4 h-4 cursor-pointer"
                                    />
                                    <span className="text-site-text">İletişim formu mesajları için varsayılan bildirim adresi yap</span>
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-site-border">
                                <button
                                    type="button"
                                    onClick={() => setAccountModalOpen(false)}
                                    className="px-4 py-2 rounded-lg border border-site-border text-site-muted text-xs hover:text-site-text transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={accountProcessing}
                                    className="px-4 py-2 rounded-lg bg-site-accent text-slate-950 font-semibold text-xs hover:bg-site-accent-hover transition-colors disabled:opacity-50"
                                >
                                    {accountProcessing ? 'Kaydediliyor...' : (editingAccount ? 'Güncelle' : 'Hesabı Ekle')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
