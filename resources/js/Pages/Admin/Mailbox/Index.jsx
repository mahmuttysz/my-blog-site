import React, { useState, useEffect, useRef } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import RichTextEditor from '../../../Components/RichTextEditor';
import { formatTurkishDateTime } from '../../../utils/date';
import {
    Inbox,
    Send,
    Star,
    Trash2,
    RotateCcw,
    Mail,
    Plus,
    Search,
    RefreshCw,
    Reply,
    ReplyAll,
    Check,
    AlertCircle,
    Settings,
    User,
    Clock,
    X,
    CheckCircle2,
    ArrowLeft,
    ExternalLink,
    Shield,
    SlidersHorizontal,
    MailOpen,
    Eye,
    FileText,
    AlertOctagon,
    Folder,
    FolderPlus,
    FolderInput,
    GripVertical,
    Pencil,
    Paperclip,
    Download,
    Image as ImageIcon,
    Sun,
    Moon,
} from 'lucide-react';

export default function MailboxIndex({
    accounts = [],
    currentAccount = null,
    folders = [],
    folder = 'inbox',
    search = '',
    counts = {},
    messages = [],
    selectedMessage: initialSelectedMessage = null,
}) {
    const { adminPrefix = 'admin', flash } = usePage().props;

    const [selectedMsg, setSelectedMsg] = useState(initialSelectedMessage);
    const [searchQuery, setSearchQuery] = useState(search || '');
    const [mobileView, setMobileView] = useState('list'); // 'list' | 'detail'
    const [mobileFoldersOpen, setMobileFoldersOpen] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncingAll, setSyncingAll] = useState(false);
    const [syncAlert, setSyncAlert] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);

    // Folder Management Modal State
    const [folderModal, setFolderModal] = useState({
        isOpen: false,
        mode: 'create', // 'create' | 'rename'
        folderId: '',
        name: '',
        loading: false,
        error: null,
    });

    // Drag and Drop State
    const [draggedMessage, setDraggedMessage] = useState(null);
    const [dragOverFolder, setDragOverFolder] = useState(null);

    // Context Menu State
    const [contextMenu, setContextMenu] = useState({
        isOpen: false,
        x: 0,
        y: 0,
        type: null, // 'message' | 'folder' | 'sidebar'
        message: null,
        folder: null,
    });

    // Multi-select State
    const [selectedIds, setSelectedIds] = useState([]);
    const [bulkMoveOpen, setBulkMoveOpen] = useState(false);

    // Close preview, context menu or bulk dropdown on Escape key / Outside click
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setPreviewImage(null);
                setContextMenu((prev) => ({ ...prev, isOpen: false }));
                setBulkMoveOpen(false);
            }
        };
        const handleGlobalClick = () => {
            setContextMenu((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));
            setBulkMoveOpen(false);
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('click', handleGlobalClick);
        window.addEventListener('contextmenu', handleGlobalClick);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('click', handleGlobalClick);
            window.removeEventListener('contextmenu', handleGlobalClick);
        };
    }, []);

    // Compose Modal State
    const [composeOpen, setComposeOpen] = useState(false);
    const [showCcBcc, setShowCcBcc] = useState(false);
    const [emailThemeMode, setEmailThemeMode] = useState('dark'); // 'dark' | 'light'
    const [composeForm, setComposeForm] = useState({
        mail_account_id: currentAccount?.id || (accounts[0]?.id || ''),
        to: '',
        cc: '',
        bcc: '',
        subject: '',
        body: '',
    });
    const [composeAttachments, setComposeAttachments] = useState([]);
    const [composeSending, setComposeSending] = useState(false);
    const [composeError, setComposeError] = useState(null);
    const [composeSuccess, setComposeSuccess] = useState(null);
    const fileInputRef = useRef(null);

    // Confirm Modal State
    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Evet',
        type: 'danger',
        loading: false,
        onConfirm: null,
    });

    // Sync selected message when props change
    useEffect(() => {
        setSelectedMsg(initialSelectedMessage);
    }, [initialSelectedMessage]);

    // Handle account change
    const handleAccountChange = (accountId) => {
        setMobileFoldersOpen(false);
        setSelectedIds([]);
        setBulkMoveOpen(false);
        router.get(
            `/${adminPrefix}/mailbox`,
            { account_id: accountId, folder: 'inbox' },
            { preserveState: false, preserveScroll: true }
        );
    };

    // Handle folder change
    const handleFolderChange = (targetFolder) => {
        setMobileFoldersOpen(false);
        setSelectedIds([]);
        setBulkMoveOpen(false);
        router.get(
            `/${adminPrefix}/mailbox`,
            {
                account_id: currentAccount?.id,
                folder: targetFolder,
                search: searchQuery || undefined,
            },
            { preserveState: false, preserveScroll: true }
        );
    };

    // Handle search submit
    const handleSearchSubmit = (e) => {
        e.preventDefault();
        router.get(
            `/${adminPrefix}/mailbox`,
            {
                account_id: currentAccount?.id,
                folder,
                search: searchQuery.trim() || undefined,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    // Handle message select
    const handleSelectMessage = (msg) => {
        setSelectedMsg(msg);
        setMobileView('detail');

        // If unread, mark it as read on the backend
        if (!msg.is_read && msg.folder === 'inbox') {
            router.patch(
                `/${adminPrefix}/mailbox/${msg.id}/read`,
                {},
                {
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        setSelectedMsg((prev) => (prev && prev.id === msg.id ? { ...prev, is_read: true } : prev));
                    },
                }
            );
        }
    };

    // Toggle single item selection
    const handleToggleSelectOne = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    // Toggle select all messages visible in list
    const handleToggleSelectAll = () => {
        if (selectedIds.length === messages.length && messages.length > 0) {
            setSelectedIds([]);
        } else {
            setSelectedIds(messages.map((m) => m.id));
        }
    };

    // Execute bulk request helper
    const executeBulkRequest = (action, targetFolder) => {
        router.post(
            `/${adminPrefix}/mailbox/bulk`,
            {
                ids: selectedIds,
                action,
                folder: targetFolder,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    setBulkMoveOpen(false);
                    setConfirmState({
                        isOpen: false,
                        title: '',
                        message: '',
                        confirmText: 'Evet',
                        type: 'danger',
                        loading: false,
                        onConfirm: null,
                    });
                },
                onError: (errs) => {
                    setConfirmState((prev) => ({ ...prev, loading: false }));
                    const msg = errs.message || (Object.values(errs)[0]) || 'Toplu işlem gerçekleştirilemedi.';
                    setSyncAlert({ type: 'error', message: msg });
                },
                onFinish: () => setConfirmState((prev) => ({ ...prev, loading: false })),
            }
        );
    };

    // Perform bulk action
    const handleBulkAction = (action, targetFolder = null) => {
        if (selectedIds.length === 0) return;

        const count = selectedIds.length;

        if (action === 'delete') {
            setConfirmState({
                isOpen: true,
                title: folder === 'trash' ? 'Seçilenleri Kalıcı Olarak Sil' : 'Seçilenleri Çöp Kutusuna Taşı',
                message: folder === 'trash'
                    ? `Seçtiğiniz ${count} adet e-posta ve varsa tüm dosya ekleri sunucudan ve veritabanından kalıcı olarak silinecektir.\n\nBu işlem geri alınamaz!`
                    : `Seçtiğiniz ${count} adet e-posta sunucuda çöp kutusuna taşınacaktır. İstediğiniz zaman çöp kutusundan geri yükleyebilirsiniz.`,
                confirmText: folder === 'trash' ? 'Kalıcı Olarak Sil' : 'Çöp Kutusuna Taşı',
                type: 'danger',
                loading: false,
                onConfirm: () => {
                    setConfirmState((prev) => ({ ...prev, loading: true }));
                    executeBulkRequest(action, null);
                },
            });
            return;
        }

        if (action === 'permanent_delete') {
            setConfirmState({
                isOpen: true,
                title: 'Seçilenleri Kalıcı Olarak Sil',
                message: `Seçtiğiniz ${count} adet e-posta ve varsa tüm dosya ekleri sunucudan ve veritabanından doğrudan ve kalıcı olarak silinecektir.\n\nBu işlem geri alınamaz!`,
                confirmText: 'Kalıcı Olarak Sil',
                type: 'danger',
                loading: false,
                onConfirm: () => {
                    setConfirmState((prev) => ({ ...prev, loading: true }));
                    executeBulkRequest('permanent_delete', null);
                },
            });
            return;
        }

        // For other actions (read, unread, star, unstar, move, restore), execute directly
        executeBulkRequest(action, targetFolder);
    };

    // Toggle star
    const handleToggleStar = (e, msg) => {
        e.stopPropagation();
        router.patch(
            `/${adminPrefix}/mailbox/${msg.id}/star`,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    if (selectedMsg && selectedMsg.id === msg.id) {
                        setSelectedMsg((prev) => ({ ...prev, is_starred: !prev.is_starred }));
                    }
                },
            }
        );
    };

    // Toggle read/unread
    const handleToggleRead = (e, msg) => {
        e.stopPropagation();
        router.patch(
            `/${adminPrefix}/mailbox/${msg.id}/read`,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    if (selectedMsg && selectedMsg.id === msg.id) {
                        setSelectedMsg((prev) => ({ ...prev, is_read: !prev.is_read }));
                    }
                },
            }
        );
    };

    // Delete message (trash or force permanent delete)
    const handleDeleteMessage = (msg, forcePermanent = false) => {
        const isTrash = msg.folder === 'trash' || forcePermanent;
        const attachmentCount = msg.attachments?.length || 0;
        const attachmentNotice = attachmentCount > 0
            ? `\n\nBu e-postaya ait ${attachmentCount} adet ek dosya da sunucudan ve diskten kalıcı olarak silinecektir.`
            : '';

        setConfirmState({
            isOpen: true,
            title: isTrash ? 'E-postayı Kalıcı Olarak Sil' : 'Çöp Kutusuna Taşı',
            message: isTrash
                ? `"${msg.subject || '(Konu Yok)'}" konulu e-posta sunucudan ve veritabanından kalıcı olarak silinecektir.${attachmentNotice}\n\nBu işlem geri alınamaz!`
                : `"${msg.subject || '(Konu Yok)'}" konulu e-posta sunucuda çöp kutusuna taşınacak. İstediğiniz zaman çöp kutusundan geri yükleyebilirsiniz.`,
            confirmText: isTrash ? 'Kalıcı Olarak Sil' : 'Çöp Kutusuna Taşı',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/mailbox/${msg.id}${isTrash ? '?permanent=1' : ''}`, {
                    preserveScroll: true,
                    onSuccess: () => {
                        setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
                        if (selectedMsg?.id === msg.id) {
                            setSelectedMsg(null);
                            setMobileView('list');
                        }
                    },
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    // Empty Trash handler (purging all deleted messages & files)
    const handleEmptyTrash = () => {
        const trashFolder = folders.find((f) => f.id === 'trash');
        const trashCount = trashFolder?.total || counts.trash_total || 0;

        setConfirmState({
            isOpen: true,
            title: 'Çöp Kutusunu Boşalt',
            message: `Çöp kutusundaki ${trashCount} adet e-posta ve varsa tüm dosya ekleri sunucudan ve veritabanından kalıcı olarak silinecektir.\n\nBu işlem geri alınamaz ve sunucuda boşa yer kaplayan tüm ek dosyalar kalıcı olarak temizlenecektir. Devam etmek istiyor musunuz?`,
            confirmText: 'Çöp Kutusunu Boşalt',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/mailbox/trash/empty`, {
                    data: {
                        account_id: currentAccount?.id,
                    },
                    preserveScroll: true,
                    onSuccess: () => {
                        setConfirmState({
                            isOpen: false,
                            title: '',
                            message: '',
                            confirmText: 'Evet',
                            type: 'danger',
                            loading: false,
                            onConfirm: null,
                        });
                        setSyncAlert({ type: 'success', message: 'Çöp kutusu tamamen boşaltıldı ve tüm ek dosyaları temizlendi.' });
                        if (folder === 'trash') {
                            setSelectedMsg(null);
                        }
                    },
                    onError: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    // Restore message from trash
    const handleRestoreMessage = (msg) => {
        router.post(
            `/${adminPrefix}/mailbox/${msg.id}/restore`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (selectedMsg?.id === msg.id) {
                        setSelectedMsg(null);
                        setMobileView('list');
                    }
                },
            }
        );
    };

    // Move message to another folder
    const handleMoveMessage = (messageId, destinationFolderId) => {
        router.patch(
            `/${adminPrefix}/mailbox/${messageId}/move`,
            { folder: destinationFolderId },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const flash = page.props?.flash;
                    const msg = flash?.success || 'E-posta başarıyla taşındı.';
                    setSyncAlert({ type: 'success', message: msg });
                    if (selectedMsg?.id === messageId) {
                        setSelectedMsg(null);
                        setMobileView('list');
                    }
                },
                onError: (errs) => {
                    const msg = errs.message || (Object.values(errs)[0]) || 'Taşıma işlemi gerçekleştirilemedi.';
                    setSyncAlert({ type: 'error', message: msg });
                },
            }
        );
    };

    // Drag and Drop handlers
    const handleDragStart = (e, msg) => {
        setDraggedMessage(msg);
        e.dataTransfer.setData('text/plain', String(msg.id));
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragEnd = () => {
        setDraggedMessage(null);
        setDragOverFolder(null);
    };

    const handleDropOnFolder = (e, targetFolderId) => {
        e.preventDefault();
        e.stopPropagation();
        const msgId = e.dataTransfer.getData('text/plain') || draggedMessage?.id;
        const sourceFolder = draggedMessage?.folder || folder;
        setDraggedMessage(null);
        setDragOverFolder(null);

        if (!msgId || targetFolderId === sourceFolder || targetFolderId === 'starred') {
            return;
        }

        handleMoveMessage(msgId, targetFolderId);
    };

    // Right-Click Context Menu handler for messages
    const handleContextMenu = (e, msg) => {
        e.preventDefault();
        e.stopPropagation();
        setSelectedMsg(msg);

        const menuWidth = 240;
        const menuHeight = 390;
        const x = Math.max(12, Math.min(e.clientX, window.innerWidth - menuWidth - 16));
        const y = Math.max(12, Math.min(e.clientY, window.innerHeight - menuHeight - 16));

        setContextMenu({
            isOpen: true,
            x,
            y,
            type: 'message',
            message: msg,
            folder: null,
        });
    };

    // Right-Click Context Menu for Folders
    const handleFolderContextMenu = (e, targetFolder) => {
        e.preventDefault();
        e.stopPropagation();

        const menuWidth = 230;
        const menuHeight = 260;
        const x = Math.max(12, Math.min(e.clientX, window.innerWidth - menuWidth - 16));
        const y = Math.max(12, Math.min(e.clientY, window.innerHeight - menuHeight - 16));

        setContextMenu({
            isOpen: true,
            x,
            y,
            type: 'folder',
            message: null,
            folder: targetFolder,
        });
    };

    // Right-Click Context Menu for Folder Sidebar
    const handleSidebarContextMenu = (e) => {
        e.preventDefault();
        e.stopPropagation();

        const menuWidth = 220;
        const menuHeight = 180;
        const x = Math.max(12, Math.min(e.clientX, window.innerWidth - menuWidth - 16));
        const y = Math.max(12, Math.min(e.clientY, window.innerHeight - menuHeight - 16));

        setContextMenu({
            isOpen: true,
            x,
            y,
            type: 'sidebar',
            message: null,
            folder: null,
        });
    };

    // Format file size
    const formatFileSize = (bytes) => {
        if (!bytes) return '0 B';
        if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
        if (bytes >= 1024) return (bytes / 1024).toFixed(0) + ' KB';
        return bytes + ' B';
    };

    // Handle file selection in compose
    const handleFileChange = (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
            setComposeAttachments((prev) => [...prev, ...files]);
        }
        if (e.target) {
            e.target.value = '';
        }
    };

    // Remove file attachment in compose
    const handleRemoveAttachment = (indexToRemove) => {
        setComposeAttachments((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    };

    // Helper to sanitize quoted content when replying (strip body/html wrapper, scripts, styles)
    const cleanQuotedHtml = (rawHtml) => {
        if (!rawHtml) return '';
        // If placeholder for binary/attachment, don't quote placeholder
        if (rawHtml.includes('İleti ek veya ikili veri') || rawHtml.includes('ekli dosyalar ek bölümünde')) {
            return '';
        }
        let cleaned = rawHtml.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
        const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bodyMatch && bodyMatch[1]) {
            cleaned = bodyMatch[1];
        }
        cleaned = cleaned.replace(/<\/?(html|head|meta|link|body)[^>]*>/gi, '');
        return cleaned.trim();
    };

    // Helper to extract clean email addresses from a string
    const extractEmailList = (str) => {
        if (!str) return [];
        return (str.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [])
            .map((email) => email.toLowerCase().trim());
    };

    // Open compose modal (fresh or reply or reply all)
    const openCompose = (replyTo = null, isReplyAll = false) => {
        setComposeError(null);
        setComposeSuccess(null);
        setComposeAttachments([]);
        if (replyTo) {
            const myEmail = (currentAccount?.email || '').toLowerCase().trim();
            const replySubject = replyTo.subject?.startsWith('Re:') ? replyTo.subject : `Re: ${replyTo.subject || ''}`;
            const quotedDate = replyTo.received_at ? formatTurkishDateTime(replyTo.received_at) : '';
            const cleanedContent = cleanQuotedHtml(replyTo.body_html) || `<p>${(replyTo.body_text || '').replace(/\n/g, '<br>')}</p>`;
            const quotedBody = `<p><br></p><p><br></p><blockquote><p><strong>--- ${quotedDate} tarihinde ${replyTo.sender_name || replyTo.sender_email} yazdı ---</strong></p>${cleanedContent}</blockquote>`;

            let toField = '';
            let ccField = '';

            if (replyTo.folder === 'sent') {
                toField = replyTo.recipient_email || '';
                ccField = isReplyAll ? (replyTo.cc || '') : '';
            } else {
                toField = replyTo.sender_email || '';

                if (isReplyAll) {
                    const senderClean = (replyTo.sender_email || '').toLowerCase().trim();
                    const toRecipients = extractEmailList(replyTo.recipient_email);
                    const ccRecipients = extractEmailList(replyTo.cc);

                    // Collect all other participants from To and CC (excluding current user and sender)
                    const otherParticipants = [...toRecipients, ...ccRecipients].filter(
                        (addr) => addr && addr !== myEmail && addr !== senderClean
                    );

                    const uniqueOthers = Array.from(new Set(otherParticipants));
                    ccField = uniqueOthers.join('; ');
                }
            }

            setComposeForm({
                mail_account_id: currentAccount?.id || (accounts[0]?.id || ''),
                to: toField,
                cc: ccField,
                bcc: '',
                subject: replySubject,
                body: quotedBody,
            });
            setShowCcBcc(Boolean(ccField));
        } else {
            setComposeForm({
                mail_account_id: currentAccount?.id || (accounts[0]?.id || ''),
                to: '',
                cc: '',
                bcc: '',
                subject: '',
                body: '',
            });
            setShowCcBcc(false);
        }
        setComposeOpen(true);
    };

    // Submit send email
    const handleSendMail = (e) => {
        e.preventDefault();
        setComposeSending(true);
        setComposeError(null);

        const formData = new FormData();
        formData.append('mail_account_id', composeForm.mail_account_id);
        formData.append('to', composeForm.to);
        if (composeForm.cc) {
            formData.append('cc', composeForm.cc);
        }
        if (composeForm.bcc) {
            formData.append('bcc', composeForm.bcc);
        }
        formData.append('subject', composeForm.subject);
        formData.append('body', composeForm.body || '');

        composeAttachments.forEach((file) => {
            formData.append('attachments[]', file);
        });

        router.post(`/${adminPrefix}/mailbox/send`, formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setComposeSending(false);
                setComposeSuccess('E-posta başarıyla gönderildi ve Gönderilenler klasörüne eklendi.');
                setTimeout(() => {
                    setComposeOpen(false);
                    setComposeSuccess(null);
                    setComposeAttachments([]);
                }, 1200);
            },
            onError: (errs) => {
                setComposeSending(false);
                setComposeError(errs.to || errs.cc || errs.bcc || errs.body || errs.subject || (Object.values(errs)[0]) || 'E-posta gönderimi başarısız oldu. SMTP ayarlarını kontrol ediniz.');
            },
        });
    };

    // Helper to pick the best icon for dynamic folder types
    const getFolderIcon = (type) => {
        switch (type) {
            case 'inbox':
                return Inbox;
            case 'sent':
                return Send;
            case 'starred':
                return Star;
            case 'trash':
                return Trash2;
            case 'drafts':
                return FileText;
            case 'spam':
                return AlertOctagon;
            default:
                return Folder;
        }
    };

    // Synchronize mailbox with server (current or specific folder)
    const handleSync = (targetFolderId = null) => {
        if (syncing || syncingAll || !currentAccount) return;
        const target = (typeof targetFolderId === 'string' && targetFolderId.trim())
            ? targetFolderId.trim()
            : (typeof folder === 'string' && folder.trim() ? folder.trim() : 'inbox');
        setSyncing(true);
        setSyncAlert(null);

        router.post(
            `/${adminPrefix}/mailbox/sync`,
            { account_id: currentAccount.id, folder: target },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    setSyncing(false);
                    const flash = page.props?.flash;
                    if (flash?.success) {
                        setSyncAlert({ type: 'success', message: flash.success });
                    } else if (flash?.error) {
                        setSyncAlert({ type: 'error', message: flash.error });
                    } else if (flash?.warning) {
                        setSyncAlert({ type: 'error', message: flash.warning });
                    }
                },
                onError: (errs) => {
                    setSyncing(false);
                    const msg = errs.sync || errs.message || (Object.values(errs)[0]) || 'Senkronizasyon sırasında hata oluştu.';
                    setSyncAlert({ type: 'error', message: msg });
                },
                onFinish: () => setSyncing(false),
            }
        );
    };

    // Synchronize ALL folders (standard & custom) from IMAP
    const handleSyncAll = () => {
        if (syncingAll || syncing || !currentAccount) return;
        setSyncingAll(true);
        setSyncAlert(null);

        router.post(
            `/${adminPrefix}/mailbox/sync`,
            { account_id: currentAccount.id, all: true },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    setSyncingAll(false);
                    const flash = page.props?.flash;
                    if (flash?.success) {
                        setSyncAlert({ type: 'success', message: flash.success });
                    } else if (flash?.error) {
                        setSyncAlert({ type: 'error', message: flash.error });
                    } else if (flash?.warning) {
                        setSyncAlert({ type: 'error', message: flash.warning });
                    }
                },
                onError: (errs) => {
                    setSyncingAll(false);
                    const msg = errs.sync || errs.message || (Object.values(errs)[0]) || 'Tüm klasörler eşitlenirken hata oluştu.';
                    setSyncAlert({ type: 'error', message: msg });
                },
                onFinish: () => setSyncingAll(false),
            }
        );
    };

    // Open Create Folder Modal
    const handleOpenCreateFolder = () => {
        setFolderModal({
            isOpen: true,
            mode: 'create',
            folderId: '',
            name: '',
            loading: false,
            error: null,
        });
    };

    // Open Rename Folder Modal
    const handleOpenRenameFolder = (e, targetFolder) => {
        e.stopPropagation();
        setFolderModal({
            isOpen: true,
            mode: 'rename',
            folderId: targetFolder.id,
            name: targetFolder.label || targetFolder.name || '',
            loading: false,
            error: null,
        });
    };

    // Submit Create / Rename Folder
    const handleFolderModalSubmit = (e) => {
        e.preventDefault();
        const trimmed = folderModal.name.trim();
        if (!trimmed || !currentAccount) return;

        setFolderModal((prev) => ({ ...prev, loading: true, error: null }));

        if (folderModal.mode === 'create') {
            router.post(
                `/${adminPrefix}/mailbox/folders`,
                {
                    account_id: currentAccount.id,
                    name: trimmed,
                },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setFolderModal({
                            isOpen: false,
                            mode: 'create',
                            folderId: '',
                            name: '',
                            loading: false,
                            error: null,
                        });
                        setSyncAlert({ type: 'success', message: `'${trimmed}' klasörü başarıyla oluşturuldu.` });
                    },
                    onError: (errs) => {
                        setFolderModal((prev) => ({
                            ...prev,
                            loading: false,
                            error: errs.name || errs.message || (Object.values(errs)[0]) || 'Klasör oluşturulamadı.',
                        }));
                    },
                    onFinish: () => setFolderModal((prev) => ({ ...prev, loading: false })),
                }
            );
        } else {
            router.put(
                `/${adminPrefix}/mailbox/folders`,
                {
                    account_id: currentAccount.id,
                    folder_id: folderModal.folderId,
                    new_name: trimmed,
                },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setFolderModal({
                            isOpen: false,
                            mode: 'create',
                            folderId: '',
                            name: '',
                            loading: false,
                            error: null,
                        });
                        setSyncAlert({ type: 'success', message: `Klasör adı '${trimmed}' olarak güncellendi.` });
                    },
                    onError: (errs) => {
                        setFolderModal((prev) => ({
                            ...prev,
                            loading: false,
                            error: errs.new_name || errs.message || (Object.values(errs)[0]) || 'Klasör adı güncellenemedi.',
                        }));
                    },
                    onFinish: () => setFolderModal((prev) => ({ ...prev, loading: false })),
                }
            );
        }
    };

    // Delete Folder Confirmation
    const handleDeleteFolder = (e, targetFolder) => {
        if (e && e.stopPropagation) {
            e.stopPropagation();
        }
        const totalItems = targetFolder.total || 0;
        const countNotice = totalItems > 0
            ? `\n\nBu klasör içerisinde bulunan ${totalItems} adet e-posta ve varsa tüm dosya ekleri sunucudan (IMAP) ve veritabanından kalıcı olarak silinecektir.`
            : '';

        setConfirmState({
            isOpen: true,
            title: totalItems > 0 ? `Klasör ve İçeriğini Sil (${totalItems} E-posta)` : 'Klasörü Sil',
            message: `"${targetFolder.label || targetFolder.name}" klasörünü sunucudan ve veritabanından kalıcı olarak silmek istediğinize emin misiniz?${countNotice}\n\nBu işlem geri alınamaz!`,
            confirmText: totalItems > 0 ? `${totalItems} E-posta ile Birlikte Sil` : 'Klasörü Sil',
            type: 'danger',
            loading: false,
            onConfirm: () => {
                setConfirmState((prev) => ({ ...prev, loading: true }));
                router.delete(`/${adminPrefix}/mailbox/folders`, {
                    data: {
                        account_id: currentAccount.id,
                        folder_id: targetFolder.id,
                    },
                    preserveScroll: true,
                    onSuccess: () => {
                        setConfirmState({
                            isOpen: false,
                            title: '',
                            message: '',
                            confirmText: 'Evet',
                            type: 'danger',
                            loading: false,
                            onConfirm: null,
                        });
                        setSyncAlert({ type: 'success', message: `'${targetFolder.label || targetFolder.name}' klasörü başarıyla silindi.` });
                        if (folder === targetFolder.id) {
                            handleFolderChange('inbox');
                        }
                    },
                    onError: (errs) => {
                        setConfirmState((prev) => ({ ...prev, loading: false }));
                        const msg = errs.message || (Object.values(errs)[0]) || 'Klasör silinemedi.';
                        setSyncAlert({ type: 'error', message: msg });
                    },
                    onFinish: () => setConfirmState((prev) => ({ ...prev, loading: false })),
                });
            },
        });
    };

    // Dynamic folder tabs from props or fallback to standard folders
    const folderTabs = folders.length > 0 ? folders.map((f) => ({
        id: f.id,
        label: f.name,
        name: f.name,
        type: f.type,
        can_manage: Boolean(f.can_manage),
        icon: getFolderIcon(f.type),
        badge: f.unread > 0 ? f.unread : null,
        badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
        total: f.total || 0,
    })) : [
        {
            id: 'inbox',
            label: 'Gelen Kutusu',
            icon: Inbox,
            badge: counts.inbox_unread > 0 ? counts.inbox_unread : null,
            badgeColor: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
            total: counts.inbox_total || 0,
        },
        {
            id: 'sent',
            label: 'Gönderilenler',
            icon: Send,
            badge: null,
            total: counts.sent_total || 0,
        },
        {
            id: 'starred',
            label: 'Yıldızlılar',
            icon: Star,
            badge: null,
            total: counts.starred_total || 0,
        },
        {
            id: 'trash',
            label: 'Çöp Kutusu',
            icon: Trash2,
            badge: null,
            total: counts.trash_total || 0,
        },
    ];

    return (
        <AdminLayout title="Webmail & Gelen Kutusu" fullWidth={true} noScroll={true}>
            <div className="flex-1 flex flex-col min-h-0 space-y-3 pb-8 md:pb-0">
                {/* Top Action Bar */}
                <div className="bg-site-card border border-site-border rounded-xl p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-site-accent/20 to-blue-500/20 border border-site-accent/40 flex items-center justify-center text-site-accent">
                            <Mail className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-lg font-bold text-site-text">Webmail & E-posta Kutusu</h1>
                                {currentAccount && (
                                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-site-accent/10 text-site-accent border border-site-accent/30 font-semibold">
                                        {currentAccount.email}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-site-muted">
                                E-posta hesaplarınızın gelen ve giden mesajlarını yönetin, yanıtlayın veya yeni e-posta gönderin.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {/* Account Switcher */}
                        {accounts.length > 0 && (
                            <div className="relative">
                                <select
                                    value={currentAccount?.id || ''}
                                    onChange={(e) => handleAccountChange(e.target.value)}
                                    aria-label="Aktif E-posta Hesabı"
                                    className="px-3 py-2 pr-8 text-xs font-medium rounded-lg bg-site-bg border border-site-border text-site-text hover:border-site-accent/50 focus:outline-none focus:border-site-accent transition-colors appearance-none cursor-pointer"
                                >
                                    {accounts.map((acc) => (
                                        <option key={acc.id} value={acc.id}>
                                            {acc.name ? `${acc.name} (${acc.email})` : acc.email}
                                            {acc.unread_count > 0 ? ` [${acc.unread_count} yeni]` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Refresh / Sync Button (Current Folder) */}
                        <button
                            type="button"
                            onClick={() => handleSync()}
                            disabled={syncing || syncingAll}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-site-bg border border-site-border text-site-text hover:border-site-accent/60 hover:text-site-accent text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                            title="Aktif klasördeki e-postaları sunucudan yenile"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-site-accent' : ''}`} />
                            <span>{syncing ? 'Yenileniyor...' : 'Yenile'}</span>
                        </button>

                        {/* Sync All Folders Button */}
                        <button
                            type="button"
                            onClick={() => handleSyncAll()}
                            disabled={syncing || syncingAll}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-site-bg border border-site-border text-site-muted hover:text-site-accent hover:border-site-accent/60 text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                            title="Tüm klasörleri ve alt klasörleri IMAP sunucusundan eşitle"
                        >
                            <RotateCcw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin text-site-accent' : ''}`} />
                            <span>{syncingAll ? 'Eşitleniyor...' : 'Tümünü Eşitle'}</span>
                        </button>

                        {/* Mail Settings Link */}
                        <Link
                            href={`/${adminPrefix}/mail-settings`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-site-bg border border-site-border text-site-muted hover:text-site-text hover:border-site-accent/50 text-xs font-medium transition-colors"
                            title="Hesap ve Sunucu Ayarları"
                        >
                            <Settings className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Hesap Ayarları</span>
                        </Link>
                    </div>
                </div>

                {/* Sync Notification / Error Alert */}
                {syncAlert && !flash?.error && !flash?.success && (
                    <div
                        className={`p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 shadow-sm transition-all shrink-0 ${
                            syncAlert.type === 'success'
                                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                                : 'bg-rose-500/15 border border-rose-500/40 text-rose-300'
                        }`}
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            {syncAlert.type === 'success' ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                            ) : (
                                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                            )}
                            <span className="font-medium break-words">{syncAlert.message}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSyncAlert(null)}
                            className="p-1 rounded hover:bg-black/20 text-current transition-colors shrink-0"
                            title="Kapat"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}

                {/* Main Mailbox Panel (3-column layout) */}
                <div className="bg-site-card border border-site-border rounded-xl shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 flex-1 min-h-[500px] md:min-h-0">
                    {/* Left Sidebar: Accounts & Folders (col 12 -> col 3 on md) */}
                    <div
                        onContextMenu={handleSidebarContextMenu}
                        className={`md:col-span-3 border-b md:border-b-0 md:border-r border-site-border bg-site-bg/40 p-3 sm:p-4 flex flex-col justify-between overflow-y-auto h-full ${
                            mobileView === 'detail' ? 'hidden md:flex' : 'flex'
                        }`}
                    >
                        <div className="space-y-3">
                            {/* Mobile Toggle Bar for Folders */}
                            <div className="md:hidden flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => setMobileFoldersOpen(!mobileFoldersOpen)}
                                    className="flex-1 inline-flex items-center justify-between px-3 py-2 rounded-lg bg-site-bg border border-site-border text-site-text text-xs font-semibold"
                                >
                                    <div className="flex items-center gap-2">
                                        <Folder className="w-3.5 h-3.5 text-site-accent" />
                                        <span>Klasör & Hesap</span>
                                    </div>
                                    <span className="text-[10px] text-site-accent bg-site-accent/15 px-2 py-0.5 rounded font-mono capitalize">
                                        {folderTabs.find((f) => f.id === folder)?.label || folder}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => openCompose()}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-site-accent text-slate-950 font-bold text-xs shrink-0"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Yaz</span>
                                </button>
                            </div>

                            {/* Compose Quick Action (Desktop) */}
                            <button
                                type="button"
                                onClick={() => openCompose()}
                                className="hidden md:flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-site-accent to-emerald-400 text-slate-950 font-bold text-sm shadow-md shadow-site-accent/20 hover:opacity-95 transition-all"
                            >
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                                <span>E-posta Yaz</span>
                            </button>

                            {/* Folders & Accounts Container (Always visible on desktop, toggleable on mobile) */}
                            <div className={`space-y-4 ${mobileFoldersOpen ? 'block' : 'hidden md:block'}`}>
                                {/* Folders List */}
                                <div>
                                    <div className="flex items-center justify-between px-3 mb-2">
                                        <span className="text-[11px] font-semibold text-site-muted tracking-wider">
                                            Klasörler
                                        </span>
                                        <button
                                            type="button"
                                            onClick={handleOpenCreateFolder}
                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold text-site-accent bg-site-accent/10 border border-site-accent/25 hover:bg-site-accent/20 transition-colors cursor-pointer"
                                            title="Yeni Özel Klasör Oluştur"
                                        >
                                            <Plus className="w-3 h-3 stroke-[2.5]" />
                                            <span>Yeni</span>
                                        </button>
                                    </div>
                                    <div className="space-y-1">
                                        {folderTabs.map((f) => {
                                            const Icon = f.icon;
                                            const isActive = folder === f.id;
                                            const isDropTarget = dragOverFolder === f.id && draggedMessage?.folder !== f.id && f.id !== 'starred';

                                            return (
                                                <div
                                                    key={f.id}
                                                    onClick={() => handleFolderChange(f.id)}
                                                    onContextMenu={(e) => handleFolderContextMenu(e, f)}
                                                    onDragOver={(e) => {
                                                        if (draggedMessage && draggedMessage.folder !== f.id && f.id !== 'starred') {
                                                            e.preventDefault();
                                                            e.dataTransfer.dropEffect = 'move';
                                                            if (dragOverFolder !== f.id) {
                                                                setDragOverFolder(f.id);
                                                            }
                                                        }
                                                    }}
                                                    onDragLeave={() => {
                                                        if (dragOverFolder === f.id) {
                                                            setDragOverFolder(null);
                                                        }
                                                    }}
                                                    onDrop={(e) => handleDropOnFolder(e, f.id)}
                                                    className={`group w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                                                        isDropTarget
                                                            ? 'bg-site-accent/25 text-site-accent border-2 border-dashed border-site-accent scale-[1.02] shadow-lg shadow-site-accent/20 font-bold'
                                                            : isActive
                                                            ? 'bg-site-accent/15 text-site-accent border border-site-accent/30 font-semibold'
                                                            : 'text-site-muted hover:text-site-text hover:bg-site-bg/80'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <Icon className={`w-4 h-4 shrink-0 ${isDropTarget || isActive ? 'text-site-accent' : 'text-site-muted'}`} />
                                                        <span className="truncate">{f.label}</span>
                                                        {isDropTarget && (
                                                            <span className="text-[10px] bg-site-accent text-slate-950 font-bold px-1.5 py-0.2 rounded animate-pulse">
                                                                Taşı
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        {/* Custom Folder Actions (Rename & Delete) */}
                                                        {f.can_manage && (
                                                            <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => handleOpenRenameFolder(e, f)}
                                                                    className="p-1 rounded hover:bg-site-accent/20 text-site-muted hover:text-site-accent transition-colors"
                                                                    title="Klasörü Yeniden Adlandır"
                                                                >
                                                                    <Pencil className="w-3 h-3" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => handleDeleteFolder(e, f)}
                                                                    className="p-1 rounded hover:bg-rose-500/20 text-site-muted hover:text-rose-400 transition-colors"
                                                                    title="Klasörü Sil"
                                                                >
                                                                    <Trash2 className="w-3 h-3" />
                                                                </button>
                                                            </div>
                                                        )}
                                                        {f.badge && (
                                                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${f.badgeColor}`}>
                                                                {f.badge}
                                                            </span>
                                                        )}
                                                        <span className="text-[11px] text-site-muted/70">
                                                            {f.total}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Mail Accounts List */}
                                <div className="pt-3 border-t border-site-border">
                                    <div className="text-[11px] font-semibold text-site-muted tracking-wider px-3 mb-2 flex items-center justify-between">
                                        <span>Kayıtlı Hesaplar</span>
                                        <span className="text-[10px] text-site-muted font-normal">{accounts.length} hesap</span>
                                    </div>
                                    <div className="space-y-1">
                                        {accounts.map((acc) => {
                                            const isSelected = currentAccount?.id === acc.id;
                                            return (
                                                <button
                                                    key={acc.id}
                                                    type="button"
                                                    onClick={() => handleAccountChange(acc.id)}
                                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors text-left ${
                                                        isSelected
                                                            ? 'bg-site-accent/10 border border-site-accent/30 text-site-text font-semibold'
                                                            : 'text-site-muted hover:text-site-text hover:bg-site-bg/60'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className={`w-2 h-2 rounded-full shrink-0 ${isSelected ? 'bg-site-accent animate-pulse' : 'bg-slate-600'}`} />
                                                        <div className="truncate">
                                                            <div className="truncate text-site-text font-medium">{acc.name || acc.email}</div>
                                                            <div className="truncate text-[10px] text-site-muted">{acc.email}</div>
                                                        </div>
                                                    </div>
                                                    {acc.unread_count > 0 && (
                                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 shrink-0">
                                                            {acc.unread_count}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Account Footer details */}
                                {currentAccount && (
                                    <div className="pt-3 border-t border-site-border text-[11px] text-site-muted space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span>Varsayılan Gönderen:</span>
                                            <span className={currentAccount.is_default_sender ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                                                {currentAccount.is_default_sender ? 'Evet' : 'Hayır'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span>Bildirim Alıcısı:</span>
                                            <span className={currentAccount.is_default_notify ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                                                {currentAccount.is_default_notify ? 'Evet' : 'Hayır'}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Middle Column: Message List (col 12 -> col 4 on md) */}
                    <div className={`md:col-span-4 border-b md:border-b-0 md:border-r border-site-border flex flex-col h-full overflow-hidden ${
                        mobileView === 'detail' ? 'hidden md:flex' : 'flex'
                    }`}>
                        {/* Search and List Header */}
                        <div className="p-3 border-b border-site-border bg-site-card space-y-2 shrink-0">
                            <form onSubmit={handleSearchSubmit} className="relative">
                                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-site-muted" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="E-postalarda ara..."
                                    className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg bg-site-bg border border-site-border text-site-text placeholder:text-site-muted/50 focus:outline-none focus:border-site-accent transition-colors"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchQuery('');
                                            router.get(`/${adminPrefix}/mailbox`, { account_id: currentAccount?.id, folder });
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-site-muted hover:text-site-text"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </form>

                            {/* Header or Bulk Actions Toolbar */}
                            {selectedIds.length > 0 ? (
                                <div className="flex items-center justify-between bg-site-accent/15 border border-site-accent/30 rounded-lg px-2.5 py-1.5 text-xs animate-fadeIn">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <input
                                            type="checkbox"
                                            checked={messages.length > 0 && selectedIds.length === messages.length}
                                            onChange={handleToggleSelectAll}
                                            className="w-3.5 h-3.5 rounded border-site-border bg-site-bg text-site-accent focus:ring-site-accent cursor-pointer"
                                            title="Tümünü Seç / Seçimi Kaldır"
                                        />
                                        <span className="font-bold text-site-accent truncate">
                                            {selectedIds.length} seçildi
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => handleBulkAction('read')}
                                            className="p-1 rounded hover:bg-site-accent/20 text-site-text transition-colors"
                                            title="Okundu İşaretle"
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleBulkAction('unread')}
                                            className="p-1 rounded hover:bg-site-accent/20 text-site-text transition-colors"
                                            title="Okunmadı İşaretle"
                                        >
                                            <Mail className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleBulkAction('star')}
                                            className="p-1 rounded hover:bg-site-accent/20 text-amber-400 transition-colors"
                                            title="Yıldızla"
                                        >
                                            <Star className="w-3.5 h-3.5" />
                                        </button>

                                        {/* Bulk Move Dropdown */}
                                        <div className="relative">
                                            <button
                                                type="button"
                                                onClick={() => setBulkMoveOpen(!bulkMoveOpen)}
                                                className={`p-1 rounded transition-colors flex items-center gap-0.5 ${bulkMoveOpen ? 'bg-site-accent text-slate-950 font-bold' : 'hover:bg-site-accent/20 text-site-text'}`}
                                                title="Klasöre Taşı..."
                                            >
                                                <FolderInput className="w-3.5 h-3.5" />
                                            </button>
                                            {bulkMoveOpen && (
                                                <div className="absolute right-0 top-full mt-1.5 w-44 bg-slate-900 border border-site-border rounded-xl shadow-2xl z-30 py-1 divide-y divide-site-border/50 text-xs font-sans">
                                                    <div className="px-2.5 py-1 text-[10px] font-semibold text-site-muted uppercase tracking-wider">
                                                        Hedef Klasör
                                                    </div>
                                                    <div className="max-h-44 overflow-y-auto p-1 space-y-0.5">
                                                        {folderTabs
                                                            .filter((f) => f.id !== 'starred' && f.id !== folder)
                                                            .map((f) => (
                                                                <button
                                                                    key={f.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setBulkMoveOpen(false);
                                                                        handleBulkAction('move', f.id);
                                                                    }}
                                                                    className="w-full text-left px-2 py-1.5 rounded hover:bg-site-accent/15 hover:text-site-accent transition-colors truncate"
                                                                >
                                                                    {f.label}
                                                                </button>
                                                            ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Bulk Restore if in Trash */}
                                        {folder === 'trash' && (
                                            <button
                                                type="button"
                                                onClick={() => handleBulkAction('restore')}
                                                className="p-1 rounded hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                                                title="Gelen Kutusuna Geri Yükle"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                            </button>
                                        )}

                                        {/* Bulk Delete */}
                                        <button
                                            type="button"
                                            onClick={() => handleBulkAction(folder === 'trash' ? 'permanent_delete' : 'delete')}
                                            className="p-1 rounded hover:bg-rose-500/20 text-rose-400 transition-colors"
                                            title={folder === 'trash' ? 'Kalıcı Olarak Sil' : 'Çöp Kutusuna Taşı'}
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>

                                        {/* Clear Selection */}
                                        <button
                                            type="button"
                                            onClick={() => setSelectedIds([])}
                                            className="p-1 rounded hover:bg-white/10 text-site-muted hover:text-site-text transition-colors"
                                            title="Seçimi Kaldır"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between text-xs text-site-muted px-1">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={false}
                                            onChange={handleToggleSelectAll}
                                            className="w-3.5 h-3.5 rounded border-site-border bg-site-bg text-site-accent focus:ring-site-accent cursor-pointer"
                                            title="Tümünü Seç"
                                        />
                                        <span className="font-semibold text-site-text capitalize">
                                            {folderTabs.find((f) => f.id === folder)?.label || folder}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleSync()}
                                            disabled={syncing}
                                            className="p-1 rounded text-site-muted hover:text-site-accent transition-colors"
                                            title="Bu klasörü sunucudan yenile"
                                        >
                                            <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin text-site-accent' : ''}`} />
                                        </button>
                                    </div>
                                    <span className="text-[11px]">{messages.length} mesaj</span>
                                </div>
                            )}
                        </div>

                        {/* Message Items List */}
                        <div className="flex-1 overflow-y-auto divide-y divide-site-border/60 min-h-0">
                            {messages.length === 0 ? (
                                <div className="p-8 text-center text-site-muted">
                                    <Mail className="w-8 h-8 mx-auto mb-2 opacity-30" />
                                    <p className="text-xs font-medium">Bu klasörde e-posta bulunmuyor.</p>
                                    {search ? (
                                        <p className="text-[11px] text-site-muted/70 mt-1">
                                            "{search}" araması ile eşleşen sonuç bulunamadı.
                                        </p>
                                    ) : (
                                        <div className="mt-3 flex flex-col items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleSync()}
                                                disabled={syncing || syncingAll}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-site-bg border border-site-border text-site-accent hover:bg-site-accent/10 text-xs font-medium transition-colors"
                                            >
                                                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                                                <span>Bu Klasörü Sunucudan Eşitle</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                messages.map((msg) => {
                                    const isSelected = selectedMsg?.id === msg.id;
                                    const isChecked = selectedIds.includes(msg.id);
                                    const isDraggingThis = draggedMessage?.id === msg.id;
                                    const isSentFolder = folder === 'sent' || msg.folder === 'sent';
                                    const displayName = isSentFolder
                                        ? (msg.recipient_name ? `Kime: ${msg.recipient_name}` : `Kime: ${msg.recipient_email}`)
                                        : (msg.sender_name || msg.sender_email);

                                    return (
                                        <div
                                            key={msg.id}
                                            draggable={true}
                                            onDragStart={(e) => handleDragStart(e, msg)}
                                            onDragEnd={handleDragEnd}
                                            onContextMenu={(e) => handleContextMenu(e, msg)}
                                            onClick={() => handleSelectMessage(msg)}
                                            className={`p-3 cursor-grab active:cursor-grabbing transition-all relative group select-none ${
                                                isDraggingThis
                                                    ? 'opacity-30 scale-[0.98] border-2 border-dashed border-site-accent bg-site-accent/10'
                                                    : isChecked
                                                    ? 'bg-site-accent/20 border-l-4 border-site-accent shadow-sm ring-1 ring-site-accent/30'
                                                    : isSelected
                                                    ? 'bg-site-accent/15 border-l-4 border-site-accent shadow-sm'
                                                    : !msg.is_read
                                                    ? 'bg-site-bg/70 hover:bg-site-bg'
                                                    : 'hover:bg-site-bg/40'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2 mb-1">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onClick={(e) => e.stopPropagation()}
                                                        onChange={() => handleToggleSelectOne(msg.id)}
                                                        className="w-3.5 h-3.5 rounded border-site-border bg-site-bg text-site-accent focus:ring-site-accent cursor-pointer shrink-0"
                                                        title="Seç"
                                                    />
                                                    <GripVertical
                                                        className="w-3 h-3 text-site-muted/30 group-hover:text-site-accent/70 shrink-0 transition-colors hidden sm:block"
                                                        title="Sürükle ve klasöre bırak"
                                                    />
                                                    {!msg.is_read && (
                                                        <span className="w-2 h-2 rounded-full bg-site-accent shrink-0" title="Okunmadı" />
                                                    )}
                                                    <span className={`text-xs truncate ${!msg.is_read ? 'font-bold text-site-text' : 'font-medium text-site-text/80'}`}>
                                                        {displayName}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {msg.attachments && msg.attachments.length > 0 && (
                                                        <span className="inline-flex items-center gap-0.5 text-[10px] text-site-accent/90" title={`${msg.attachments.length} dosya eki`}>
                                                            <Paperclip className="w-3 h-3" />
                                                        </span>
                                                    )}
                                                    <span className="text-[10px] text-site-muted whitespace-nowrap">
                                                        {msg.received_at ? formatTurkishDateTime(msg.received_at) : ''}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleToggleStar(e, msg)}
                                                        className={`p-1 rounded transition-colors ${
                                                            msg.is_starred
                                                                ? 'text-amber-400 hover:text-amber-300'
                                                                : 'text-site-muted/50 hover:text-site-text group-hover:inline-block'
                                                        }`}
                                                        title={msg.is_starred ? 'Yıldızı Kaldır' : 'Yıldızla'}
                                                    >
                                                        <Star className={`w-3.5 h-3.5 ${msg.is_starred ? 'fill-amber-400' : ''}`} />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className={`text-xs truncate mb-1 ${!msg.is_read ? 'font-semibold text-site-text' : 'text-site-text/90'}`}>
                                                {msg.subject || '(Konu Yok)'}
                                            </div>

                                            <div className="text-[11px] text-site-muted truncate line-clamp-1">
                                                {msg.body_text || '(Mesaj içeriği bulunmuyor)'}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Right Column: Selected Message Detail View (col 12 -> col 5 on md) */}
                    <div className={`md:col-span-5 flex flex-col bg-site-card h-full overflow-hidden ${
                        mobileView === 'list' ? 'hidden md:flex' : 'flex'
                    }`}>
                        {selectedMsg ? (
                            <div className="flex-1 flex flex-col h-full overflow-hidden">
                                {/* Detail Header Actions */}
                                <div className="p-3 sm:p-4 border-b border-site-border flex items-center justify-between gap-2 bg-site-bg/30 shrink-0">
                                    <div className="flex items-center gap-2">
                                        {/* Back button for mobile */}
                                        <button
                                            type="button"
                                            onClick={() => setMobileView('list')}
                                            className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-site-bg border border-site-border text-site-text hover:text-site-accent text-xs font-semibold"
                                            title="Listeye Dön"
                                        >
                                            <ArrowLeft className="w-4 h-4 text-site-accent" />
                                            <span>Geri</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => openCompose(selectedMsg, false)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-site-accent text-slate-950 font-bold text-xs shadow-sm hover:opacity-90 transition-all cursor-pointer"
                                            title="Bu e-postayı yanıtla"
                                        >
                                            <Reply className="w-3.5 h-3.5" />
                                            <span>Yanıtla</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => openCompose(selectedMsg, true)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-site-bg border border-site-border hover:border-site-accent/60 text-site-text hover:text-site-accent text-xs font-semibold transition-all cursor-pointer"
                                            title="Tüm alıcıları ve CC adreslerini dahil ederek yanıtla"
                                        >
                                            <ReplyAll className="w-3.5 h-3.5 text-site-accent" />
                                            <span className="hidden sm:inline">Tümüne Yanıtla</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={(e) => handleToggleStar(e, selectedMsg)}
                                            className={`p-1.5 rounded-lg border border-site-border text-xs transition-colors ${
                                                selectedMsg.is_starred
                                                    ? 'bg-amber-400/10 text-amber-400 border-amber-400/30'
                                                    : 'text-site-muted hover:text-site-text hover:bg-site-bg'
                                            }`}
                                            title={selectedMsg.is_starred ? 'Yıldızı Kaldır' : 'Yıldızla'}
                                        >
                                            <Star className={`w-4 h-4 ${selectedMsg.is_starred ? 'fill-amber-400' : ''}`} />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={(e) => handleToggleRead(e, selectedMsg)}
                                            className="p-1.5 rounded-lg border border-site-border text-site-muted hover:text-site-text hover:bg-site-bg text-xs transition-colors"
                                            title={selectedMsg.is_read ? 'Okunmadı olarak işaretle' : 'Okundu olarak işaretle'}
                                        >
                                            {selectedMsg.is_read ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4 text-site-accent" />}
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        {/* Theme Mode Toggle (Light / Dark) for reading HTML emails */}
                                        <button
                                            type="button"
                                            onClick={() => setEmailThemeMode(emailThemeMode === 'dark' ? 'light' : 'dark')}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-site-border text-site-muted hover:text-site-text hover:border-site-accent/50 text-xs font-medium transition-colors cursor-pointer"
                                            title={emailThemeMode === 'dark' ? 'Açık arka planda görüntüle (Orijinal tasarım)' : 'Koyu temaya dön'}
                                        >
                                            {emailThemeMode === 'dark' ? (
                                                <>
                                                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                                                    <span className="hidden sm:inline text-[11px]">Açık Tema</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Moon className="w-3.5 h-3.5 text-indigo-400" />
                                                    <span className="hidden sm:inline text-[11px]">Koyu Tema</span>
                                                </>
                                            )}
                                        </button>

                                        {/* Move to Folder Dropdown in Detail View */}
                                        <div className="relative">
                                            <select
                                                value=""
                                                onChange={(e) => {
                                                    if (e.target.value) {
                                                        handleMoveMessage(selectedMsg.id, e.target.value);
                                                    }
                                                }}
                                                aria-label="Klasöre Taşı"
                                                className="px-2.5 py-1.5 pr-7 text-xs rounded-lg bg-site-bg border border-site-border text-site-muted hover:text-site-text hover:border-site-accent/50 focus:outline-none focus:border-site-accent transition-colors appearance-none cursor-pointer font-medium"
                                                title="Başka bir klasöre taşı"
                                            >
                                                <option value="" disabled>Klasöre Taşı...</option>
                                                {folderTabs
                                                    .filter((f) => f.id !== 'starred' && f.id !== selectedMsg.folder)
                                                    .map((f) => (
                                                        <option key={f.id} value={f.id}>
                                                            {f.label}
                                                        </option>
                                                    ))}
                                            </select>
                                            <FolderInput className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-site-muted" />
                                        </div>

                                        {selectedMsg.folder === 'trash' ? (
                                            <button
                                                type="button"
                                                onClick={() => handleRestoreMessage(selectedMsg)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/25 transition-colors"
                                                title="Gelen Kutusuna Geri Yükle"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                                <span>Geri Yükle</span>
                                            </button>
                                        ) : null}

                                        <button
                                            type="button"
                                            onClick={() => handleDeleteMessage(selectedMsg)}
                                            className="p-1.5 rounded-lg border border-site-border text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 transition-colors"
                                            title={selectedMsg.folder === 'trash' ? 'Kalıcı Olarak Sil' : 'Çöp Kutusuna Taşı'}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Detail Message Meta */}
                                <div className="p-3 sm:p-4 border-b border-site-border bg-site-bg/10 shrink-0">
                                    <h2 className="text-base font-bold text-site-text mb-3 leading-snug">
                                        {selectedMsg.subject || '(Konu Yok)'}
                                    </h2>

                                    <div className="flex items-start justify-between gap-3 text-xs">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-site-accent/20 to-blue-500/20 border border-site-accent/40 flex items-center justify-center font-bold text-site-accent shrink-0">
                                                {((selectedMsg.sender_name || selectedMsg.sender_email || 'U').charAt(0)).toLocaleUpperCase('tr-TR')}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-semibold text-site-text truncate flex items-center gap-1.5">
                                                    <span>{selectedMsg.sender_name || selectedMsg.sender_email}</span>
                                                    {selectedMsg.sender_email && selectedMsg.sender_name && (
                                                        <span className="text-[11px] text-site-muted font-normal">
                                                            &lt;{selectedMsg.sender_email}&gt;
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-site-muted truncate">
                                                    <span className="font-semibold text-site-text/80">Kime:</span> {selectedMsg.recipient_name ? `${selectedMsg.recipient_name} <${selectedMsg.recipient_email}>` : selectedMsg.recipient_email}
                                                </div>
                                                {selectedMsg.cc && (
                                                    <div className="text-[11px] text-site-muted truncate mt-0.5">
                                                        <span className="font-semibold text-site-text/80">CC:</span> {selectedMsg.cc}
                                                    </div>
                                                )}
                                                {selectedMsg.bcc && (
                                                    <div className="text-[11px] text-site-muted truncate mt-0.5">
                                                        <span className="font-semibold text-site-text/80">BCC:</span> {selectedMsg.bcc}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="text-[11px] text-site-muted shrink-0 text-right">
                                            {selectedMsg.received_at ? formatTurkishDateTime(selectedMsg.received_at) : ''}
                                        </div>
                                    </div>
                                </div>

                                {/* Detail Body View */}
                                <div className="p-5 flex-1 overflow-y-auto min-h-0 bg-site-bg/20">
                                    {selectedMsg.body_html && selectedMsg.body_html.replace(/<[^>]+>/g, '').trim().length > 0 ? (
                                        emailThemeMode === 'light' ? (
                                            <div className="bg-white text-slate-900 rounded-xl p-5 shadow-sm border border-slate-200 overflow-x-auto">
                                                <div
                                                    className="text-xs leading-relaxed prose max-w-none break-words"
                                                    dangerouslySetInnerHTML={{ __html: selectedMsg.body_html }}
                                                />
                                            </div>
                                        ) : (
                                            <div
                                                className="text-xs text-site-text leading-relaxed prose prose-invert max-w-none break-words mailbox-email-body"
                                                dangerouslySetInnerHTML={{ __html: selectedMsg.body_html }}
                                            />
                                        )
                                    ) : (
                                        <div className="text-xs text-site-text leading-relaxed whitespace-pre-wrap font-sans break-words">
                                            {selectedMsg.body_text || '(Mesaj içeriği bulunmuyor)'}
                                        </div>
                                    )}
                                </div>

                                {/* Attachments Section (if any) */}
                                {selectedMsg.attachments && selectedMsg.attachments.length > 0 && (
                                    <div className="p-3 sm:p-4 border-t border-site-border bg-site-bg/40 shrink-0 max-h-56 overflow-y-auto">
                                        <div className="flex items-center gap-2 mb-2.5 text-xs font-semibold text-site-text">
                                            <Paperclip className="w-4 h-4 text-site-accent" />
                                            <span>Ekli Dosyalar ({selectedMsg.attachments.length})</span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            {selectedMsg.attachments.map((att) => {
                                                const isImage = att.is_image || att.content_type?.startsWith('image/');
                                                return (
                                                    <div
                                                        key={att.id}
                                                        className="flex items-center justify-between p-2.5 rounded-xl border border-site-border bg-site-card hover:border-site-accent/40 transition-all gap-3 group"
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            {isImage ? (
                                                                <div
                                                                    onClick={() => setPreviewImage(att)}
                                                                    className="relative w-12 h-12 rounded-lg overflow-hidden border border-site-border bg-site-bg shrink-0 cursor-pointer group/img"
                                                                    title="Önizlemek için tıklayın"
                                                                >
                                                                    <img
                                                                        src={att.preview_url}
                                                                        alt={att.filename}
                                                                        className="w-full h-full object-cover group-hover/img:scale-110 transition-transform"
                                                                        loading="lazy"
                                                                    />
                                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity text-white">
                                                                        <Eye className="w-4 h-4" />
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="w-10 h-10 rounded-lg bg-site-bg border border-site-border flex items-center justify-center shrink-0 text-site-accent">
                                                                    <FileText className="w-5 h-5" />
                                                                </div>
                                                            )}

                                                            <div className="min-w-0">
                                                                <div className="text-xs font-medium text-site-text truncate" title={att.filename}>
                                                                    {att.filename}
                                                                </div>
                                                                <div className="text-[10px] text-site-muted">
                                                                    {att.formatted_size || formatFileSize(att.size)}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            {isImage && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPreviewImage(att)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-site-bg hover:bg-site-accent/15 border border-site-border hover:border-site-accent/40 text-site-text hover:text-site-accent text-xs font-medium transition-colors cursor-pointer"
                                                                    title="Fotoğrafı Önizle"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5" />
                                                                    <span className="hidden sm:inline">Önizle</span>
                                                                </button>
                                                            )}

                                                            <a
                                                                href={att.url}
                                                                download={att.filename}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-site-bg hover:bg-site-accent/15 border border-site-border hover:border-site-accent/40 text-site-text hover:text-site-accent text-xs font-medium transition-colors"
                                                                title="İndir"
                                                            >
                                                                <Download className="w-3.5 h-3.5" />
                                                                <span className="hidden sm:inline">İndir</span>
                                                            </a>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Quick Reply Box at bottom */}
                                <div className="p-3 border-t border-site-border bg-site-bg/20 flex items-center justify-between">
                                    <div className="text-xs text-site-muted">
                                        Bu e-postayı <span className="text-site-accent font-medium">{currentAccount?.email}</span> üzerinden yanıtlayabilirsiniz.
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openCompose(selectedMsg, false)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-site-bg border border-site-border text-site-text hover:border-site-accent/50 text-xs font-semibold transition-colors cursor-pointer"
                                            title="Yalnızca göndereni yanıtla"
                                        >
                                            <Reply className="w-3.5 h-3.5 text-site-accent" />
                                            <span>Yanıtla</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openCompose(selectedMsg, true)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-site-bg border border-site-border text-site-text hover:border-site-accent/50 text-xs font-semibold transition-colors cursor-pointer"
                                            title="Tüm alıcıları ve CC adreslerini dahil ederek yanıtla"
                                        >
                                            <ReplyAll className="w-3.5 h-3.5 text-site-accent" />
                                            <span>Tümüne Yanıtla</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-site-muted">
                                <div className="w-16 h-16 rounded-2xl bg-site-bg border border-site-border flex items-center justify-center mb-3">
                                    <Mail className="w-8 h-8 opacity-40 text-site-muted" />
                                </div>
                                <h3 className="text-sm font-bold text-site-text mb-1">E-posta Seçilmedi</h3>
                                <p className="text-xs max-w-xs text-site-muted">
                                    İçeriğini ve ayrıntılarını görüntülemek için sol listeden bir e-posta seçin veya yeni bir e-posta gönderin.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Compose Modal */}
            {composeOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
                    <div className="bg-site-card border border-site-border rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp">
                        {/* Modal Header */}
                        <div className="px-5 py-3.5 border-b border-site-border flex items-center justify-between bg-site-bg/50 shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-site-accent/15 border border-site-accent/30 flex items-center justify-center text-site-accent">
                                    <Send className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-site-text">Yeni E-posta Gönder</h3>
                                    <p className="text-[11px] text-site-muted">Hesabınız üzerinden SMTP sunucusuyla e-posta iletin.</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setComposeOpen(false)}
                                className="p-1 rounded-lg text-site-muted hover:text-site-text hover:bg-site-bg transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Form */}
                        <form onSubmit={handleSendMail} className="p-5 space-y-4 overflow-y-auto flex-1">
                            {composeError && (
                                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{composeError}</span>
                                </div>
                            )}

                            {composeSuccess && (
                                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span>{composeSuccess}</span>
                                </div>
                            )}

                            {/* Sender and Recipient in Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* Sender Account */}
                                <div>
                                    <label className="block text-xs font-semibold text-site-text mb-1">
                                        Gönderen Hesap (Kimden) <span className="text-rose-400">*</span>
                                    </label>
                                    <select
                                        value={composeForm.mail_account_id}
                                        onChange={(e) => setComposeForm({ ...composeForm, mail_account_id: e.target.value })}
                                        required
                                        className="w-full px-3 py-2 text-xs rounded-lg bg-site-bg border border-site-border text-site-text focus:outline-none focus:border-site-accent transition-colors"
                                    >
                                        {accounts.map((acc) => (
                                            <option key={acc.id} value={acc.id}>
                                                {acc.name ? `${acc.name} <${acc.email}>` : acc.email}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* To (Recipient) */}
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="block text-xs font-semibold text-site-text">
                                            Alıcı E-posta (Kime) <span className="text-rose-400">*</span>
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setShowCcBcc(!showCcBcc)}
                                            className="text-[11px] text-site-accent hover:underline font-semibold cursor-pointer"
                                        >
                                            {showCcBcc ? 'CC / BCC Gizle' : '+ CC / BCC Ekle'}
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        value={composeForm.to}
                                        onChange={(e) => setComposeForm({ ...composeForm, to: e.target.value })}
                                        placeholder="kisi1@alanadi.com; kisi2@alanadi.com"
                                        required
                                        className="w-full px-3 py-2 text-xs rounded-lg bg-site-bg border border-site-border text-site-text placeholder:text-site-muted/50 focus:outline-none focus:border-site-accent transition-colors"
                                    />
                                    <p className="text-[10px] text-site-muted mt-1">
                                        Çoklu alıcılar için adresleri noktalı virgül (;) veya virgül ile ayırabilirsiniz.
                                    </p>
                                </div>
                            </div>

                            {/* CC and BCC fields (toggleable or if already populated) */}
                            {(showCcBcc || composeForm.cc || composeForm.bcc) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-site-bg/60 border border-site-border/80 animate-fadeIn">
                                    <div>
                                        <label className="block text-xs font-semibold text-site-text mb-1 flex items-center justify-between">
                                            <span>Bilgi (CC)</span>
                                            <span className="text-[10px] text-site-muted font-normal">; ile ayırın</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={composeForm.cc}
                                            onChange={(e) => setComposeForm({ ...composeForm, cc: e.target.value })}
                                            placeholder="cc1@alanadi.com; cc2@alanadi.com"
                                            className="w-full px-3 py-2 text-xs rounded-lg bg-site-bg border border-site-border text-site-text placeholder:text-site-muted/50 focus:outline-none focus:border-site-accent transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-site-text mb-1 flex items-center justify-between">
                                            <span>Gizli Alıcı (BCC)</span>
                                            <span className="text-[10px] text-site-muted font-normal">; ile ayırın</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={composeForm.bcc}
                                            onChange={(e) => setComposeForm({ ...composeForm, bcc: e.target.value })}
                                            placeholder="bcc1@alanadi.com; bcc2@alanadi.com"
                                            className="w-full px-3 py-2 text-xs rounded-lg bg-site-bg border border-site-border text-site-text placeholder:text-site-muted/50 focus:outline-none focus:border-site-accent transition-colors"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Subject */}
                            <div>
                                <label className="block text-xs font-semibold text-site-text mb-1">
                                    Konu <span className="text-rose-400">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={composeForm.subject}
                                    onChange={(e) => setComposeForm({ ...composeForm, subject: e.target.value })}
                                    placeholder="E-posta konusu..."
                                    required
                                    className="w-full px-3 py-2 text-xs rounded-lg bg-site-bg border border-site-border text-site-text placeholder:text-site-muted/50 focus:outline-none focus:border-site-accent transition-colors"
                                />
                            </div>

                            {/* Rich Text Editor Body */}
                            <div>
                                <label className="block text-xs font-semibold text-site-text mb-1">
                                    Mesaj İçeriği (Zengin Metin Editörü) <span className="text-rose-400">*</span>
                                </label>
                                <RichTextEditor
                                    value={composeForm.body}
                                    onChange={(html) => setComposeForm((prev) => ({ ...prev, body: html }))}
                                    placeholder="E-posta mesajınızı buraya yazınız..."
                                    minHeight="200px"
                                />
                            </div>

                            {/* Attachments Section */}
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="block text-xs font-semibold text-site-text">
                                        Ekli Dosyalar
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="inline-flex items-center gap-1.5 text-xs text-site-accent hover:underline font-medium cursor-pointer"
                                    >
                                        <Paperclip className="w-3.5 h-3.5" />
                                        <span>Dosya Ekle</span>
                                    </button>
                                </div>

                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    multiple
                                    onChange={handleFileChange}
                                    className="hidden"
                                />

                                {composeAttachments.length > 0 ? (
                                    <div className="space-y-1.5 p-2 rounded-xl bg-site-bg border border-site-border">
                                        {composeAttachments.map((file, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-site-card border border-site-border/60 text-xs"
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <Paperclip className="w-3.5 h-3.5 text-site-accent shrink-0" />
                                                    <span className="text-site-text truncate font-medium">{file.name}</span>
                                                    <span className="text-[10px] text-site-muted shrink-0">({formatFileSize(file.size)})</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveAttachment(idx)}
                                                    className="p-1 text-site-muted hover:text-rose-400 transition-colors shrink-0"
                                                    title="Eki kaldır"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border border-dashed border-site-border hover:border-site-accent/40 rounded-xl p-3 text-center text-xs text-site-muted hover:text-site-text cursor-pointer transition-colors"
                                    >
                                        <Paperclip className="w-4 h-4 mx-auto mb-1 opacity-50" />
                                        <span>Dosya eklemek için tıklayın (Maks. 20 MB/dosya)</span>
                                    </div>
                                )}
                            </div>

                            {/* Actions */}
                            <div className="pt-3 border-t border-site-border flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setComposeOpen(false)}
                                    disabled={composeSending}
                                    className="px-4 py-2 rounded-lg bg-site-bg border border-site-border text-site-muted hover:text-site-text text-xs font-medium transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={composeSending}
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-site-accent text-slate-950 text-xs font-bold shadow-md shadow-site-accent/20 hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer"
                                >
                                    {composeSending ? (
                                        <>
                                            <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                                            <span>Gönderiliyor...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-3.5 h-3.5" />
                                            <span>E-postayı Gönder</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Create / Rename Folder Modal */}
            {folderModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fadeIn">
                    <div className="relative max-w-md w-full bg-site-card border border-site-border rounded-2xl shadow-2xl overflow-hidden animate-scaleUp">
                        {/* Header */}
                        <div className="px-5 py-4 border-b border-site-border flex items-center justify-between bg-site-bg/60">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-site-accent/15 border border-site-accent/30 flex items-center justify-center text-site-accent">
                                    {folderModal.mode === 'create' ? <FolderPlus className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                                </div>
                                <h3 className="text-sm font-bold text-site-text">
                                    {folderModal.mode === 'create' ? 'Yeni Klasör Oluştur' : 'Klasörü Yeniden Adlandır'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFolderModal((prev) => ({ ...prev, isOpen: false }))}
                                className="p-1 rounded-lg text-site-muted hover:text-site-text hover:bg-site-bg transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Form */}
                        <form onSubmit={handleFolderModalSubmit} className="p-5 space-y-4">
                            {folderModal.error && (
                                <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                                    <span>{folderModal.error}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-semibold text-site-text mb-1.5">
                                    Klasör Adı
                                </label>
                                <input
                                    type="text"
                                    value={folderModal.name}
                                    onChange={(e) => setFolderModal((prev) => ({ ...prev, name: e.target.value }))}
                                    placeholder="Örn: Projeler, Faturalar, Kişisel..."
                                    autoFocus
                                    maxLength={50}
                                    className="w-full px-3.5 py-2.5 rounded-lg bg-site-bg border border-site-border text-site-text placeholder-site-muted/60 text-xs focus:outline-none focus:border-site-accent transition-colors"
                                />
                                <p className="text-[11px] text-site-muted mt-1.5">
                                    {folderModal.mode === 'create'
                                        ? 'Oluşturulan klasör e-posta sunucunuzda (IMAP) anında aktif hale gelecektir.'
                                        : 'Klasör adı IMAP sunucusunda ve kayıtlı iletilerinizde güncellenecektir.'}
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-site-border">
                                <button
                                    type="button"
                                    onClick={() => setFolderModal((prev) => ({ ...prev, isOpen: false }))}
                                    disabled={folderModal.loading}
                                    className="px-4 py-2 rounded-lg bg-site-bg border border-site-border text-site-muted hover:text-site-text text-xs font-medium transition-colors cursor-pointer"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={folderModal.loading || !folderModal.name.trim()}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-site-accent text-slate-950 text-xs font-bold shadow-md shadow-site-accent/20 hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer"
                                >
                                    {folderModal.loading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                                    <span>{folderModal.mode === 'create' ? 'Oluştur' : 'Kaydet'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirm Modal */}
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

            {/* Image Lightbox Preview Modal */}
            {previewImage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fadeIn"
                    onClick={() => setPreviewImage(null)}
                >
                    <div
                        className="relative max-w-4xl max-h-[90vh] w-full bg-site-card border border-site-border rounded-2xl overflow-hidden shadow-2xl flex flex-col animate-scaleUp"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="px-5 py-3 border-b border-site-border flex items-center justify-between bg-site-bg/70 shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <ImageIcon className="w-4 h-4 text-site-accent shrink-0" />
                                <span className="text-xs font-bold text-site-text truncate">{previewImage.filename}</span>
                                <span className="text-[10px] text-site-muted shrink-0">({previewImage.formatted_size || formatFileSize(previewImage.size)})</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <a
                                    href={previewImage.url}
                                    download={previewImage.filename}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-site-accent text-slate-950 text-xs font-bold shadow-sm hover:opacity-90 transition-opacity"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>İndir</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setPreviewImage(null)}
                                    className="p-1.5 rounded-lg text-site-muted hover:text-site-text hover:bg-site-bg transition-colors cursor-pointer"
                                    title="Kapat (Esc)"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Image Display */}
                        <div className="p-4 flex items-center justify-center overflow-auto max-h-[calc(90vh-65px)] bg-black/50 select-none">
                            <img
                                src={previewImage.preview_url}
                                alt={previewImage.filename}
                                className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg shadow-lg"
                            />
                        </div>
                    </div>
                </div>
            )}
            {/* Custom Multi-Context Menu (Messages, Folders, Sidebar) */}
            {contextMenu.isOpen && (
                <div
                    className="fixed z-50 min-w-56 bg-slate-900/95 backdrop-blur-md border border-site-border rounded-xl shadow-2xl py-1 text-xs text-site-text select-none animate-fadeIn divide-y divide-site-border/50 font-sans"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    onClick={(e) => e.stopPropagation()}
                    onContextMenu={(e) => e.preventDefault()}
                >
                    {/* 1. Email Message Context Menu */}
                    {contextMenu.type === 'message' && contextMenu.message && (
                        <>
                            <div className="py-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSelectMessage(contextMenu.message);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <MailOpen className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Görüntüle</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        openCompose(contextMenu.message, false);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <Reply className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Yanıtla</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        openCompose(contextMenu.message, true);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <ReplyAll className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Tümüne Yanıtla</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        handleToggleStar(e, contextMenu.message);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <Star className={`w-3.5 h-3.5 ${contextMenu.message.is_starred ? 'fill-amber-400 text-amber-400' : 'text-site-muted'}`} />
                                    <span>{contextMenu.message.is_starred ? 'Yıldızı Kaldır' : 'Yıldız Ekle'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        handleToggleRead(e, contextMenu.message);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    {contextMenu.message.is_read ? (
                                        <Mail className="w-3.5 h-3.5 text-site-muted" />
                                    ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-site-muted" />
                                    )}
                                    <span>{contextMenu.message.is_read ? 'Okunmadı İşaretle' : 'Okundu İşaretle'}</span>
                                </button>
                            </div>

                            {/* Move to Folder Sub-list */}
                            <div className="py-1">
                                <div className="px-3 py-1 text-[10px] font-semibold text-site-muted uppercase tracking-wider flex items-center justify-between">
                                    <span>Klasöre Taşı</span>
                                    <FolderInput className="w-3.5 h-3.5 text-site-accent" />
                                </div>
                                <div className="max-h-36 overflow-y-auto space-y-0.5 px-1 py-0.5">
                                    {folderTabs
                                        .filter((f) => f.id !== 'starred' && f.id !== contextMenu.message.folder)
                                        .map((f) => {
                                            const Icon = f.icon;
                                            return (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => {
                                                        handleMoveMessage(contextMenu.message.id, f.id);
                                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                                    }}
                                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer text-xs"
                                                >
                                                    <Icon className="w-3.5 h-3.5 text-site-muted shrink-0" />
                                                    <span className="truncate">{f.label}</span>
                                                </button>
                                            );
                                        })}
                                </div>
                            </div>

                            {/* Delete Actions */}
                            <div className="py-1">
                                {contextMenu.message.folder === 'trash' ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleRestoreMessage(contextMenu.message);
                                                setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3 py-1.5 text-emerald-400 hover:bg-emerald-500/15 transition-colors text-left font-medium cursor-pointer"
                                        >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Gelen Kutusuna Geri Yükle</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleDeleteMessage(contextMenu.message, true);
                                                setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3 py-1.5 text-rose-400 hover:bg-rose-500/15 transition-colors text-left font-medium cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Kalıcı Olarak Sil</span>
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleDeleteMessage(contextMenu.message, false);
                                                setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3 py-1.5 text-amber-400 hover:bg-amber-500/15 transition-colors text-left font-medium cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Çöp Kutusuna Taşı</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleDeleteMessage(contextMenu.message, true);
                                                setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                            }}
                                            className="w-full flex items-center gap-2.5 px-3 py-1.5 text-rose-400 hover:bg-rose-500/15 transition-colors text-left font-medium cursor-pointer"
                                        >
                                            <AlertOctagon className="w-3.5 h-3.5" />
                                            <span>Doğrudan Kalıcı Sil</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        </>
                    )}

                    {/* 2. Folder Context Menu */}
                    {contextMenu.type === 'folder' && contextMenu.folder && (
                        <>
                            <div className="px-3 py-1.5 text-[10px] font-bold text-site-accent tracking-wider border-b border-site-border/40 flex items-center justify-between">
                                <span className="truncate">{contextMenu.folder.label || contextMenu.folder.name}</span>
                                <span className="text-[10px] text-site-muted font-normal shrink-0">
                                    {contextMenu.folder.total || 0} e-posta
                                </span>
                            </div>

                            <div className="py-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleFolderChange(contextMenu.folder.id);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <MailOpen className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Klasörü Aç</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSync(contextMenu.folder.id);
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <RefreshCw className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Bu Klasörü Eşitle (IMAP)</span>
                                </button>
                            </div>

                            {/* Trash Folder Specific: Empty Trash */}
                            {contextMenu.folder.id === 'trash' && (
                                <div className="py-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            handleEmptyTrash();
                                            setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-rose-400 hover:bg-rose-500/15 transition-colors text-left font-medium cursor-pointer"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Çöp Kutusunu Boşalt</span>
                                    </button>
                                </div>
                            )}

                            {/* Custom Folder Actions (Rename & Delete with full items notice) */}
                            {contextMenu.folder.can_manage && (
                                <div className="py-1">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            handleOpenRenameFolder(e, contextMenu.folder);
                                            setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                    >
                                        <Pencil className="w-3.5 h-3.5 text-site-muted" />
                                        <span>Yeniden Adlandır</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            handleDeleteFolder(e, contextMenu.folder);
                                            setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-rose-400 hover:bg-rose-500/15 transition-colors text-left font-medium cursor-pointer"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Klasörü ve İçeriğini Sil</span>
                                    </button>
                                </div>
                            )}

                            <div className="py-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleOpenCreateFolder();
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-site-accent hover:bg-site-accent/15 transition-colors text-left font-medium cursor-pointer"
                                >
                                    <FolderPlus className="w-3.5 h-3.5" />
                                    <span>Yeni Klasör Oluştur</span>
                                </button>
                            </div>
                        </>
                    )}

                    {/* 3. Folder Sidebar Background Context Menu */}
                    {contextMenu.type === 'sidebar' && (
                        <>
                            <div className="px-3 py-1.5 text-[10px] font-bold text-site-accent tracking-wider border-b border-site-border/40">
                                <span>Klasör İşlemleri</span>
                            </div>
                            <div className="py-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleOpenCreateFolder();
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-site-accent hover:bg-site-accent/15 transition-colors text-left font-medium cursor-pointer"
                                >
                                    <FolderPlus className="w-3.5 h-3.5" />
                                    <span>Yeni Klasör Oluştur</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleSyncAll();
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <RotateCcw className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Tüm Klasörleri Eşitle</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        openCompose();
                                        setContextMenu((prev) => ({ ...prev, isOpen: false }));
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-site-accent/15 hover:text-site-accent transition-colors text-left cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5 text-site-muted" />
                                    <span>Yeni E-posta Yaz</span>
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Scoped CSS for Email Body readability in Dark Mode */}
            <style>{`
                .mailbox-email-body [style*="rgb(0, 0, 0)"],
                .mailbox-email-body [style*="rgb(0,0,0)"],
                .mailbox-email-body [style*="#000"],
                .mailbox-email-body [style*="color: black"],
                .mailbox-email-body font[color="#000000"],
                .mailbox-email-body font[color="black"] {
                    color: #f1f5f9 !important;
                }
            `}</style>
        </AdminLayout>
    );
}
