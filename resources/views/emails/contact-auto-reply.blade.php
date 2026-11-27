<!DOCTYPE html>
<html lang="{{ $lang === 'tr' ? 'tr' : 'en' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $lang === 'tr' ? 'Mesajınız Başarıyla Alındı' : 'Your Message Has Been Received' }}</title>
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
                                        <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 600; font-family: 'Courier New', Courier, monospace; background-color: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3);">
                                            {{ $lang === 'tr' ? '✓ Alındı' : '✓ Received' }}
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
                                {{ $lang === 'tr' ? 'Mesajınız Başarıyla Tarafıma Ulaştı' : 'Your Message Has Been Successfully Received' }}
                            </h1>
                            <p style="margin: 0 0 16px; font-size: 14px; color: #cbd5e1;">
                                {{ $lang === 'tr' 
                                    ? "Merhaba {$contact->name}," 
                                    : "Hello {$contact->name}," 
                                }}
                            </p>
                            <p style="margin: 0 0 24px; font-size: 14px; color: #94a3b8; line-height: 1.7;">
                                {{ $lang === 'tr' 
                                    ? 'Web sitem üzerinden gönderdiğiniz iletişim mesajı için teşekkür ederim. İlettiğiniz bilgileri aldım; en kısa sürede detaylı şekilde inceleyip sizinle geri dönüş yapacağım.' 
                                    : 'Thank you for reaching out via my personal portfolio website. I have received your inquiry and will review the details and get back to you as soon as possible.' 
                                }}
                            </p>

                            <!-- Message Summary Card -->
                            <div style="background-color: #0b0f19; border: 1px solid #1f293d; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
                                <div style="font-size: 12px; font-weight: 600; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">
                                    {{ $lang === 'tr' ? 'İlettiğiniz Mesajın Özeti:' : 'Summary of Your Message:' }}
                                </div>
                                <div style="font-size: 13px; color: #94a3b8; margin-bottom: 8px;">
                                    <strong>{{ $lang === 'tr' ? 'Konu:' : 'Subject:' }}</strong> <span style="color: #f1f5f9;">{{ $contact->subject }}</span>
                                </div>
                                <div style="font-size: 13px; color: #94a3b8; margin-bottom: 8px;">
                                    <strong>{{ $lang === 'tr' ? 'Yanıt Adresi:' : 'Reply Email:' }}</strong> <span style="color: #38bdf8;">{{ $contact->email }}</span>
                                </div>
                                <div style="font-size: 13px; color: #94a3b8; margin-top: 12px; padding-top: 12px; border-top: 1px dashed #1f293d;">
                                    <strong>{{ $lang === 'tr' ? 'Mesajınız:' : 'Your Message:' }}</strong>
                                    <div style="color: #e2e8f0; margin-top: 6px; font-size: 13px; white-space: pre-line; line-height: 1.6;">
                                        {!! nl2br(e($contact->message)) !!}
                                    </div>
                                </div>
                            </div>

                            <p style="margin: 0 0 24px; font-size: 14px; color: #94a3b8; line-height: 1.7;">
                                {{ $lang === 'tr'
                                    ? "Acil bir proje veya danışmanlık talebiniz varsa, doğrudan info@mahmuttuysuz.net e-posta adresi üzerinden de bana ulaşabilirsiniz."
                                    : "If you have an urgent inquiry or consultancy request, you can also reach me directly at info@mahmuttuysuz.net."
                                }}
                            </p>

                            <!-- Sign-off -->
                            <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid #1f293d; font-size: 14px; color: #cbd5e1;">
                                <div>{{ $lang === 'tr' ? 'Saygılarımla,' : 'Best regards,' }}</div>
                                <div style="font-weight: 700; color: #38bdf8; margin-top: 4px; font-size: 15px;">Mahmut Tüysüz</div>
                                <div style="font-size: 12px; color: #94a3b8; font-family: 'Courier New', Courier, monospace; margin-top: 2px;">
                                    {{ $lang === 'tr' ? 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı' : 'Senior Software Development & DevOps Specialist' }}
                                </div>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 20px 30px; background-color: #0b0f19; border-top: 1px solid #1f293d; text-align: center; font-size: 12px; color: #64748b;">
                            <div>
                                <a href="https://mahmuttuysuz.net" style="color: #38bdf8; text-decoration: none;">mahmuttuysuz.net</a> &bull;
                                <a href="https://github.com/mahmuttysz" style="color: #94a3b8; text-decoration: none; margin-left: 8px;">GitHub</a> &bull;
                                <a href="https://linkedin.com/in/mahmuttuysuz" style="color: #94a3b8; text-decoration: none; margin-left: 8px;">LinkedIn</a>
                            </div>
                            <div style="margin-top: 8px; font-size: 11px;">
                                &copy; {{ date('Y') }} Mahmut Tüysüz. {{ $lang === 'tr' ? 'Tüm hakları saklıdır.' : 'All rights reserved.' }}
                            </div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
