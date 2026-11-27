<!DOCTYPE html>
<html lang="{{ $lang === 'tr' ? 'tr' : 'en' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $lang === 'tr' ? 'Yeni İletişim Mesajı' : 'New Contact Inquiry' }}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9; line-height: 1.6;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b0f19; padding: 30px 15px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" style="max-width: 600px; background-color: #131c2e; border: 1px solid #1f293d; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);">
                    <!-- Brand Top Bar -->
                    <tr>
                        <td style="padding: 24px 30px; background-color: #172238; border-bottom: 1px solid #1f293d;">
                            <table role="presentation" width="100%">
                                <tr>
                                    <td>
                                        <div style="font-size: 18px; font-weight: 700; color: #38bdf8; letter-spacing: -0.5px;">
                                            Mahmut Tüysüz
                                        </div>
                                        <div style="font-size: 12px; color: #94a3b8; font-family: 'Courier New', Courier, monospace;">
                                            {{ $lang === 'tr' ? 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı' : 'Senior Software & DevOps Specialist' }}
                                        </div>
                                    </td>
                                    <td align="right">
                                        <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 600; font-family: 'Courier New', Courier, monospace; background-color: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);">
                                            {{ $lang === 'tr' ? 'Yeni Mesaj' : 'New Inquiry' }}
                                        </span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- Body Content -->
                    <tr>
                        <td style="padding: 30px;">
                            <h1 style="margin: 0 0 16px; font-size: 20px; font-weight: 700; color: #ffffff;">
                                {{ $lang === 'tr' ? 'Web Sitenizden Yeni Bir İletişim Mesajı Alındı' : 'New Contact Inquiry Received From Website' }}
                            </h1>
                            <p style="margin: 0 0 24px; font-size: 14px; color: #94a3b8;">
                                {{ $lang === 'tr' 
                                    ? 'Aşağıdaki mesaj bir ziyaretçi tarafından mahmuttuysuz.net iletişim formu doldurularak iletilmiştir:' 
                                    : 'The following inquiry was submitted by a visitor via the contact form on mahmuttuysuz.net:' 
                                }}
                            </p>

                            <!-- Sender Details Card -->
                            <table role="presentation" width="100%" style="background-color: #0b0f19; border: 1px solid #1f293d; border-radius: 12px; margin-bottom: 24px; font-size: 13px;">
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #1f293d; color: #94a3b8; width: 35%;">
                                        <strong>{{ $lang === 'tr' ? 'Gönderen Adı:' : 'Sender Name:' }}</strong>
                                    </td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #1f293d; color: #f1f5f9; font-weight: 600;">
                                        {{ $contact->name }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #1f293d; color: #94a3b8;">
                                        <strong>{{ $lang === 'tr' ? 'E-posta Adresi:' : 'Email Address:' }}</strong>
                                    </td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #1f293d; color: #38bdf8;">
                                        <a href="mailto:{{ $contact->email }}" style="color: #38bdf8; text-decoration: none;">
                                            {{ $contact->email }}
                                        </a>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #1f293d; color: #94a3b8;">
                                        <strong>{{ $lang === 'tr' ? 'Mesaj Konusu:' : 'Subject:' }}</strong>
                                    </td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #1f293d; color: #f1f5f9; font-weight: 600;">
                                        {{ $contact->subject }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; color: #94a3b8;">
                                        <strong>{{ $lang === 'tr' ? 'Tarih & Saat:' : 'Date & Time:' }}</strong>
                                    </td>
                                    <td style="padding: 12px 16px; color: #cbd5e1; font-family: 'Courier New', Courier, monospace;">
                                        {{ $contact->created_at ? $contact->created_at->format('d.m.Y H:i:s') : now()->format('d.m.Y H:i:s') }}
                                    </td>
                                </tr>
                            </table>

                            <!-- Message Content Box -->
                            <div style="margin-bottom: 24px;">
                                <div style="font-size: 13px; font-weight: 600; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
                                    {{ $lang === 'tr' ? 'İletilen Mesaj Metni' : 'Submitted Message Content' }}
                                </div>
                                <div style="background-color: #0b0f19; border: 1px solid #1f293d; border-left: 3px solid #38bdf8; border-radius: 8px; padding: 18px; font-size: 14px; color: #e2e8f0; white-space: pre-line; line-height: 1.7;">
                                    {!! nl2br(e($contact->message)) !!}
                                </div>
                            </div>

                            <!-- Action Reply Button -->
                            <div style="text-align: center; margin-top: 30px;">
                                <a href="mailto:{{ $contact->email }}?subject=Re:%20{{ urlencode($contact->subject) }}" style="display: inline-block; background-color: #38bdf8; color: #0b0f19; padding: 12px 28px; border-radius: 8px; font-size: 14px; font-weight: 700; text-decoration: none; box-shadow: 0 4px 14px rgba(56, 189, 248, 0.3);">
                                    {{ $lang === 'tr' ? 'Gönderene E-posta ile Yanıt Ver →' : 'Reply to Sender via Email →' }}
                                </a>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 20px 30px; background-color: #0b0f19; border-top: 1px solid #1f293d; text-align: center; font-size: 12px; color: #64748b;">
                            <div>
                                &copy; {{ date('Y') }} Mahmut Tüysüz Portfolio System.
                            </div>
                            <div style="margin-top: 4px; font-size: 11px;">
                                {{ $lang === 'tr' ? 'Bu e-posta otomatik olarak mahmuttuysuz.net iletişim altyapısı tarafından oluşturulmuştur.' : 'This email was generated automatically by mahmuttuysuz.net contact services.' }}
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
