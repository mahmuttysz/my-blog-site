<?php

namespace Database\Seeders;

use App\Models\Blog;
use App\Models\BlogComment;
use App\Models\Experience;
use App\Models\Project;
use App\Models\SiteSetting;
use App\Models\SocialLink;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class PortfolioSeeder extends Seeder
{
    /**
     * Default bilingual privacy notice stored under site_settings.privacy_content.
     * A line that starts with "# " is a heading. A blank line separates paragraphs.
     *
     * @return array{tr: string, en: string, active: bool}
     */
    public static function defaultPrivacyContent(): array
    {
        return [
            'active' => true,
            'tr' => <<<'TEXT'
# Kim tutuyor

Bu site Mahmut Tüysüz tarafından işletilen kişisel bir portfolyo ve blogdur. İletişim formundan, yorumlardan ve ziyaret kayıtlarından gelen bilgiler yalnızca site sahibine aittir ve üçüncü kişilere satılmaz.

Silme veya düzeltme için info@mahmuttuysuz.net adresine yazmanız yeterlidir.

# İletişim formu

Formda ad, e-posta, konu ve mesaj tutulur. Mesaj, yanıtlayabilmek için panelde kalır ve yapılandırılmışsa site sahibinin posta kutusuna da düşer. Size otomatik bir alındı postası gidebilir.

Bu kayıtlar panelden silinene kadar durur.

# Yorumlar ve beğeniler

Yorumda ad, isteğe bağlı e-posta ve yorum metni tutulur. Yorum, onaylanmadan sitede görünmez. Onaylanmış yorum, silinene kadar yazının altında kalır.

Beğeni, aynı kişinin tekrar sayılmaması için IP adresiyle eşlenir. Beğeni kaldırılınca bu eşleşme de kalkar.

# Ziyaret kayıtları

Açık sayfalarda IP adresi, tarayıcı bilgisi, bakılan adres, yönlendiren sayfa ve zaman kaydedilir. Bu kayıt güvenlik ve hangi sayfaların okunduğunu görmek içindir.

60 günden eski ziyaret kayıtları her gün otomatik silinir.

# Çerez ve tarayıcı kaydı

Formların sahte istekten korunması için oturum çerezi kullanılır. Bu çerez sizi başka sitelerde takip etmez.

Tema seçimi ve uygulama yükleme hatırlatmasının kapatılması yalnızca tarayıcınızda durur, sunucuya gönderilmez.

# Dış hizmetler

Yazı tipleri tarayıcınız tarafından Google Fonts üzerinden yüklenir. İletişim ve yorum formunda bot doğrulaması açıksa kontrol Cloudflare Turnstile ile yapılır; bu kontrol sırasında Cloudflare kendi hizmet şartlarına göre teknik veri işler.

Posta, sizin yazdığınız adrese yanıt vermek için sitenin kendi posta sunucusu üzerinden gider.
TEXT,
            'en' => <<<'TEXT'
# Who holds it

This site is a personal portfolio and blog run by Mahmut Tüysüz. Details from the contact form, comments, and visit logs stay with the site owner and are not sold.

Write to info@mahmuttuysuz.net to ask for a correction or deletion.

# Contact form

The form stores your name, email, subject, and message. The message stays in the admin panel so it can be answered, and it is also copied to the site mailbox when mail is configured. You may receive an automatic acknowledgement.

These records stay until they are deleted from the panel.

# Comments and likes

A comment stores the name, an optional email, and the comment text. It is not shown until it is approved. An approved comment stays under the article until it is deleted.

A like is tied to an IP address so the same person is not counted twice. Removing the like removes that match.

# Visit logs

Public pages record the IP address, browser, requested URL, referring page, and time. The log is there for security and to see which pages are read.

Visit logs older than 60 days are deleted automatically every day.

# Cookies and browser storage

A session cookie protects forms against forged requests. It does not follow you across other sites.

The theme choice and a dismissed install prompt stay in your browser only and are not sent to the server.

# Outside services

Fonts are loaded by your browser from Google Fonts. When bot checks are enabled on the contact and comment forms, Cloudflare Turnstile performs the check and processes technical data under its own terms.

Mail goes through the site's own mail server so a reply can reach the address you wrote.
TEXT,
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // 0. Default Super Admin User (first user). Existing passwords are left untouched.
        $initialPassword = (string) config('app.admin_initial_password');

        if (app()->isProduction() && (strlen($initialPassword) < 12 || hash_equals('password123', $initialPassword))) {
            throw new RuntimeException('ADMIN_PASSWORD en az 12 karakter olmalı ve password123 olamaz.');
        }

        if ($initialPassword === '') {
            $initialPassword = 'password123';
        }

        User::firstOrCreate(
            ['email' => 'admin@mahmuttuysuz.net'],
            [
                'name' => 'Mahmut Tüysüz',
                'username' => 'mahmut',
                'role' => 'superadmin',
                'password' => Hash::make($initialPassword),
                'must_change_password' => false,
                'email_verified_at' => now(),
            ]
        );

        // Social Media Accounts (Dynamic)
        $socials = [
            [
                'name' => 'GitHub',
                'url' => 'https://github.com/mahmuttysz',
                'icon_type' => 'preset',
                'icon_value' => 'github',
                'is_active' => true,
                'sort_order' => 1,
            ],
            [
                'name' => 'LinkedIn',
                'url' => 'https://linkedin.com/in/mahmuttuysuz',
                'icon_type' => 'preset',
                'icon_value' => 'linkedin',
                'is_active' => true,
                'sort_order' => 2,
            ],
            [
                'name' => 'WhatsApp',
                'url' => 'https://wa.me/mahmuttuysuz',
                'icon_type' => 'preset',
                'icon_value' => 'whatsapp',
                'is_active' => true,
                'sort_order' => 3,
            ],
        ];

        foreach ($socials as $social) {
            SocialLink::firstOrCreate(
                ['name' => $social['name']],
                $social
            );
        }

        // 1. Site Settings / Profile
        SiteSetting::firstOrCreate(
            ['key' => 'profile'],
            [
                'value' => [
                    'name' => 'Mahmut Tüysüz',
                    'title_tr' => 'Kıdemli Yazılım Geliştirme & DevOps Uzmanı',
                    'title_en' => 'Senior Software Development & DevOps Specialist',
                    'subtitle_tr' => '10+ yıllık deneyimimle ölçeklenebilir sistemler, modern web teknolojileri ve güçlü altyapılar geliştiriyorum.',
                    'subtitle_en' => 'With 10+ years of experience, building scalable systems, modern web technologies, and resilient infrastructure.',
                    'about_tr' => "Kıdemli Yazılım Geliştirme Uzmanı olarak, 10 yılı aşan kapsamlı deneyimimle yazılım geliştirme süreçlerinde derin bir uzmanlık sunmaktayım. Yenilikçi çözümler geliştirme ve karmaşık projeleri yönetme konusundaki yetkinliğim, ekipler arası iş birliğini güçlendirirken yüksek kaliteli yazılım ürünlerinin zamanında teslim edilmesini sağlamaktadır.\n\nTeknolojik gelişmelere ayak uydurarak sürekli öğrenme ve kendimi geliştirme tutkum, sektördeki en iyi uygulamaları uygulamamı ve projelere değer katmamı mümkün kılmaktadır.",
                    'about_en' => "As a Senior Software Development Specialist with over 10 years of extensive experience, I offer deep expertise in software development lifecycles. My proficiency in delivering innovative solutions and managing complex architectures strengthens cross-team collaboration while ensuring high-quality software delivery on time.\n\nMy passion for continuous learning and keeping up with technological advancements allows me to implement industry best practices and deliver sustainable value to every project.",
                    'email' => 'info@mahmuttuysuz.net',
                    'location' => 'İzmir, Türkiye',
                    'experience_years' => '10+',
                    'completed_projects' => '40+',
                    'tech_stack_count' => '25+',
                ],
            ]
        );

        SiteSetting::firstOrCreate(
            ['key' => 'privacy_content'],
            ['value' => self::defaultPrivacyContent()]
        );

        // Tech stack categories for the skills section
        SiteSetting::firstOrCreate(
            ['key' => 'skills'],
            [
                'value' => [
                    [
                        'category' => 'Backend & Frameworks',
                        'items' => ['PHP 8.6', 'Laravel 13', 'C# / .NET Core', 'Node.js', 'Express.js', 'CodeIgniter', 'REST & SOAP APIs', 'Microservices'],
                    ],
                    [
                        'category' => 'Frontend & UI',
                        'items' => ['React.js', 'Inertia.js', 'Vue.js', 'TypeScript', 'Tailwind CSS', 'Vite', 'HTML5 / SCSS'],
                    ],
                    [
                        'category' => 'Databases & Cache',
                        'items' => ['MariaDB', 'PostgreSQL', 'MySQL', 'Microsoft SQL Server', 'Redis', 'Database Optimization'],
                    ],
                    [
                        'category' => 'DevOps & Cloud',
                        'items' => ['Docker & Compose', 'Linux (Rocky / Ubuntu)', 'Nginx / IIS', 'Coolify', 'CI/CD Pipelines', 'Git & GitHub Actions'],
                    ],
                ],
            ]
        );

        // 2. Projects
        $projects = [
            [
                'title_tr' => 'Kişisel Portfolyo (Laravel & React)',
                'title_en' => 'Personal Portfolio (Laravel & React)',
                'description_tr' => 'Laravel, Inertia.js, React ve MariaDB kullanılarak geliştirilmiş modern, dinamik ve çift dilli kişisel portfolyo web uygulaması.',
                'description_en' => 'Modern, dynamic, and bilingual personal portfolio web application built with Laravel, Inertia.js, React, and MariaDB.',
                'github_url' => 'https://github.com/mahmuttysz/my-web-site-laravel',
                'live_url' => 'https://mahmuttuysuz.net',
                'category' => 'laravel',
                'tags' => ['PHP', 'Laravel', 'React', 'Inertia.js', 'MariaDB', 'Tailwind CSS'],
                'featured' => true,
                'sort_order' => 1,
            ],
            [
                'title_tr' => 'Kişisel Web Sitem (Node.js)',
                'title_en' => 'Personal Website (Node.js)',
                'description_tr' => 'Node.js, Express.js ile geliştirilmiş, kişisel web siteme ait kaynak kodları.',
                'description_en' => 'Source code of personal website built with Node.js and Express.js.',
                'github_url' => 'https://github.com/mahmuttysz/my-web-site-nodejs',
                'live_url' => null,
                'category' => 'nodejs',
                'tags' => ['Node.js', 'Express.js', 'MariaDB'],
                'featured' => true,
                'sort_order' => 2,
            ],
            [
                'title_tr' => 'Kişisel Web Sitem (ASP.NET Core)',
                'title_en' => 'Personal Website (ASP.NET Core)',
                'description_tr' => 'ASP.NET Core ile geliştirilmiş, kişisel web sitemin önceki versiyonuna ait kaynak kodları.',
                'description_en' => 'Source code of previous portfolio version built with ASP.NET Core.',
                'github_url' => 'https://github.com/mahmuttysz/MyProject',
                'live_url' => null,
                'category' => 'dotnet',
                'tags' => ['C#', '.NET Core', 'MSSQL'],
                'featured' => true,
                'sort_order' => 3,
            ],
            [
                'title_tr' => 'Mikroservis Çalışmam',
                'title_en' => 'Microservice Architecture Demo',
                'description_tr' => 'Dağıtık mimariler ve olay odaklı servis iletişimi üzerine geliştirilmiş mikroservis uygulaması.',
                'description_en' => 'Microservice application developed focusing on distributed architectures and event-driven communication.',
                'github_url' => 'https://github.com/mahmuttysz/MyMicroServiceApp',
                'live_url' => null,
                'category' => 'dotnet',
                'tags' => ['C#', '.NET Core', 'MSSQL', 'Docker', 'RabbitMQ'],
                'featured' => true,
                'sort_order' => 4,
            ],
            [
                'title_tr' => 'Panorama To Netsis',
                'title_en' => 'Panorama To Netsis Integration',
                'description_tr' => 'Panorama (Univera) platformundan Netsis platformuna çift yönlü güvenli veri aktarma ve senkronizasyon modülüdür.',
                'description_en' => 'Bi-directional secure data transfer and synchronization module from Panorama (Univera) to Netsis ERP.',
                'github_url' => 'https://github.com/mahmuttysz/PanoramaToNetsis',
                'live_url' => null,
                'category' => 'enterprise',
                'tags' => ['C#', '.NET Framework', 'MSSQL', 'NetOpenX'],
                'featured' => true,
                'sort_order' => 5,
            ],
            [
                'title_tr' => 'Kişisel Web Sitem (PHP CodeIgniter3)',
                'title_en' => 'Personal Website (PHP CodeIgniter3)',
                'description_tr' => 'PHP CodeIgniter framework ile geliştirilmiş, kişisel web sitemin önceki versiyonuna ait kaynak kodları.',
                'description_en' => 'Source code of personal website version developed using PHP CodeIgniter framework.',
                'github_url' => 'https://github.com/mahmuttysz/MyWebSite',
                'live_url' => null,
                'category' => 'php',
                'tags' => ['PHP', 'CodeIgniter3', 'MariaDB'],
                'featured' => false,
                'sort_order' => 6,
            ],
            [
                'title_tr' => 'PC Shutdown Task Otomasyonu',
                'title_en' => 'PC Shutdown Task Automation',
                'description_tr' => 'Zamanlanmış görevler ve sistem kapatma işlemlerini yöneten masaüstü otomasyon uygulaması.',
                'description_en' => 'Desktop automation utility managing scheduled tasks and system shutdowns.',
                'github_url' => 'https://github.com/mahmuttysz/PcShutDownTask',
                'live_url' => null,
                'category' => 'tools',
                'tags' => ['C#', '.NET Core', 'WPF'],
                'featured' => false,
                'sort_order' => 7,
            ],
            [
                'title_tr' => 'Mail Bot & Form Otomasyonu',
                'title_en' => 'Mail Bot & Form Automation',
                'description_tr' => 'Form veri işleme, e-posta tetikleme ve otomatik bildirim servisleri sağlayan hobi uygulaması.',
                'description_en' => 'Utility app handling form processing, email triggering, and automated notifications.',
                'github_url' => 'https://github.com/mahmuttysz/FormAppDev',
                'live_url' => null,
                'category' => 'tools',
                'tags' => ['C#', '.NET Core'],
                'featured' => false,
                'sort_order' => 8,
            ],
        ];

        foreach ($projects as $item) {
            Project::firstOrCreate(
                ['title_tr' => $item['title_tr']],
                $item
            );
        }

        // 3. Experiences
        $experiences = [
            [
                'role_tr' => 'Kıdemli Yazılım Geliştirme ve DevOps Uzmanı',
                'role_en' => 'Senior Software Development & DevOps Specialist',
                'company' => 'Adorel Lojistik Yazılım Bilişim Telekominikasyon A.Ş.',
                'start_date' => '2026-09-01',
                'end_date' => null,
                'description_tr' => "Kurumsal ölçekteki CRM, ERP ve lojistik platformlarının geliştirilmesi, modernizasyonu ve canlı ortam operasyonlarında aktif sorumluluk alıyorum.\n\n• Laravel, React ve TypeScript ile Full-Stack geliştirme ve API entegrasyonları.\n• Lojistik, finans, muhasebe, CRM ve operasyonel iş süreçlerinin geliştirilmesi.\n• Docker, Coolify, Redis ve PostgreSQL altyapılarında DevOps, deployment ve sistem yönetimi.\n• Kritik üretim hatalarının giderilmesi, performans, güvenlik ve veri tutarlılığı iyileştirmeleri.\n• Mevcut sistem mimarisinin analizi, teknik problemlerin çözümü ve sürdürülebilir yazılım geliştirme.",
                'description_en' => "Active responsibility in developing, modernizing, and maintaining production operations for enterprise-scale CRM, ERP, and logistics platforms.\n\n• Full-Stack development and API integrations using Laravel, React, and TypeScript.\n• Implementing business processes for logistics, finance, accounting, and CRM.\n• DevOps, deployment, and infrastructure management with Docker, Coolify, Redis, and PostgreSQL.\n• Production bug triage, query performance tuning, security audits, and data integrity safeguards.\n• Architectural analysis, resolving technical bottlenecks, and ensuring clean, maintainable code.",
                'technologies' => ['PHP', 'Laravel', 'React', 'TypeScript', 'PostgreSQL', 'Redis', 'Docker', 'Coolify', 'REST/SOAP API', 'Git', 'CI/CD'],
            ],
            [
                'role_tr' => 'Kıdemli Yazılım Geliştirme Uzmanı',
                'role_en' => 'Senior Software Developer (Freelance)',
                'company' => 'Serbest (Freelance)',
                'start_date' => '2026-01-01',
                'end_date' => '2026-09-01',
                'description_tr' => 'Kurumsal ve bireysel müşterilere özel CRM, ERP ve web platformları geliştirme, mimari danışmanlık ve DevOps süreçleri sağlama.',
                'description_en' => 'Delivering custom CRM, ERP, and web platforms, architectural consulting, and DevOps pipeline implementations for various enterprise and private clients.',
                'technologies' => ['PHP', 'Laravel', 'Vue.js', 'React', 'Docker', 'MariaDB', 'Linux'],
            ],
            [
                'role_tr' => 'Kıdemli Yazılım Geliştirme Uzmanı',
                'role_en' => 'Senior Software Development Specialist',
                'company' => 'Uzaktan Gelir Bilişim Eğitim ve Danışmanlık A.Ş.',
                'start_date' => '2024-01-01',
                'end_date' => '2026-01-01',
                'description_tr' => "PHP OOP, Laravel Framework, Vue.js, Inertia.js ve Node.js kullanarak web tabanlı online eğitim platformlarına yeni özellikler ekleme ve performans optimizasyonu. .NET Core ile Web API'leri geliştirme. Linux sunucularda Docker ile konteynerizasyon ve IIS/Nginx dağıtım yapılandırmaları yönetimi.",
                'description_en' => 'Developed scalable features and performance enhancements for web-based online educational systems using Laravel, Vue.js, Inertia.js, and Node.js. Built high-throughput Web APIs with .NET Core. Managed Linux (Rocky/CentOS) server deployments, Docker containerization, and IIS/Nginx configs.',
                'technologies' => ['Laravel', 'Inertia.js', 'Vue.js', '.NET Core', 'Docker', 'Linux', 'Nginx', 'IIS'],
            ],
            [
                'role_tr' => 'Kıdemli Yazılım Geliştirme Uzmanı',
                'role_en' => 'Senior Software Development Specialist',
                'company' => 'Dokare Teknoloji ve Yazılım Ltd. Şti.',
                'start_date' => '2022-04-01',
                'end_date' => '2024-01-01',
                'description_tr' => 'Firmalara özel CRM ve ERP yazılım çözümleri. C# ASP.NET Core, EF Core ve PHP Laravel ile ölçeklenebilir uygulamalar. iyzico, PAYTR ve Paratika ödeme geçitleri entegrasyonları.',
                'description_en' => 'Custom CRM and ERP enterprise software solutions. Built scalable backends using C# ASP.NET Core, EF Core, and PHP Laravel. Implemented payment gateways with iyzico, PAYTR, and Paratika.',
                'technologies' => ['C#', 'ASP.NET Core', 'EF Core', 'Laravel', 'iyzico', 'PAYTR', 'Vue.js'],
            ],
            [
                'role_tr' => 'Kıdemli Yazılım Geliştirme Uzmanı',
                'role_en' => 'Senior Software Developer',
                'company' => 'Miya Barkod, Yazılım ve Otomasyon Ltd. Şti.',
                'start_date' => '2021-12-01',
                'end_date' => '2022-03-01',
                'description_tr' => 'C# NetOpenX altyapısı ile Netsis ERP özel Windows Forms ve DevExpress uygulamaları. Panorama Web Servis entegrasyonu ve Angular ile Univera-Netsis arası çift yönlü veri aktarım altyapısı.',
                'description_en' => 'Custom Netsis ERP Windows Forms & DevExpress solutions via C# NetOpenX. Integrated Panorama Web Services and engineered bi-directional Univera-to-Netsis data pipeline using Angular.',
                'technologies' => ['C#', 'NetOpenX', 'Netsis', 'Angular', 'DevExpress', 'MSSQL'],
            ],
            [
                'role_tr' => 'Back-End Geliştirici',
                'role_en' => 'Back-End Developer',
                'company' => 'Egegen',
                'start_date' => '2021-03-01',
                'end_date' => '2021-10-01',
                'description_tr' => 'PHP CodeIgniter ile e-ticaret platformları, otomasyon sistemleri ve kurumsal web siteleri. .NET Web API entegrasyonları, ödeme sistemleri ve NetOpenX modülleri.',
                'description_en' => 'Back-end development for e-commerce and corporate applications using PHP CodeIgniter. Built .NET Web APIs, payment gateways, and NetOpenX modules.',
                'technologies' => ['PHP', 'CodeIgniter', '.NET Web API', 'MySQL', 'Payment Gateways'],
            ],
            [
                'role_tr' => 'Tam Yığın Geliştirici',
                'role_en' => 'Full-Stack Developer',
                'company' => 'Mini Bilişim Hizmetleri Ltd. Şti.',
                'start_date' => '2020-11-01',
                'end_date' => '2021-03-01',
                'description_tr' => 'OOP PHP, CodeIgniter, HTML5/CSS3/jQuery ile web siteleri ve paneller. MySQL & MSSQL veritabanı optimizasyonları ve C# Windows Forms uygulamaları.',
                'description_en' => 'Full-stack development using OOP PHP, CodeIgniter, jQuery, and MySQL/MSSQL optimization. Developed desktop tools with C# Windows Forms.',
                'technologies' => ['PHP', 'JavaScript', 'MySQL', 'MSSQL', 'C#', 'HTML5/CSS3'],
            ],
        ];

        foreach ($experiences as $item) {
            Experience::firstOrCreate(
                [
                    'company' => $item['company'],
                    'role_tr' => $item['role_tr'],
                ],
                $item
            );
        }

        // 4. Blogs with initial Likes
        $blogs = [
            [
                'slug' => 'devops-102-ci-cd-surecleri-ve-otomasyon-rehberi',
                'slug_en' => 'devops-102-cicd-pipelines-and-automation-guide',
                'title_tr' => 'DevOps 102: CI/CD Süreçleri ve Otomasyon Rehberi',
                'title_en' => 'DevOps 102: CI/CD Pipelines and Automation Guide',
                'summary_tr' => 'Manuel dağıtımlara (deployment) son veren CI/CD boru hatlarının yapısı, otomatik test entegrasyonu, pipeline aşamaları ve pratik bir GitHub Actions konfigürasyon örneği.',
                'summary_en' => 'Saying goodbye to manual deployments: CI/CD pipeline architecture, automated testing integration, build stages, and a practical GitHub Actions workflow guide.',
                'content_tr' => "Yazılım geliştirme süreçlerinde hız ve güvenilirlik, modern ekiplerin en kritik iki hedefidir. CI/CD (Continuous Integration / Continuous Deployment) tam bu noktada devreye girerek kodun her commit'te otomatik test edilmesini ve canlı ortama hatasız dağıtılmasını sağlar.\n\n### Temel Aşamalar:\n1. **Linting & Code Quality**: Pint, ESLint vb. ile kod standardı kontrolü.\n2. **Automated Testing**: PHPUnit, Pest veya Jest ile birim ve entegrasyon testleri.\n3. **Artifact Building**: Vite ile frontend asset derlemesi.\n4. **Zero-Downtime Deploy**: Coolify veya Docker Swarm ile kesintisiz yayına alma.",
                'content_en' => 'Speed and reliability are the two most critical goals for modern development teams. CI/CD bridges the gap by ensuring every commit is automatically tested and deployed seamlessly to production environments.',
                'read_time' => 6,
                'published_date' => '2026-11-10',
                'tags' => ['DevOps', 'CI/CD', 'GitHub Actions', 'Docker'],
            ],
            [
                'slug' => 'devops-101-modern-yazilim-gelistirmenin-kalbine-yolculuk',
                'slug_en' => 'devops-101-journey-to-the-heart-of-modern-software-development',
                'title_tr' => 'DevOps 101: Modern Yazılım Geliştirmenin Kalbine Yolculuk',
                'title_en' => 'DevOps 101: Journey to the Heart of Modern Software Development',
                'summary_tr' => 'DevOps Nedir? 4 Maddede Modern Yazılım Süreçleri, Kültürü ve Altyapı Otomasyonunun Önemi.',
                'summary_en' => 'What is DevOps? Modern software engineering lifecycles, cultural mindset, and infrastructure automation in 4 core pillars.',
                'content_tr' => 'DevOps yalnızca araçlardan (Docker, Kubernetes) ibaret değildir; geliştirici (Dev) ve operasyon (Ops) ekiplerinin ortak sorumluluk aldığı bir kültür ve çalışma felsefesidir.',
                'content_en' => 'DevOps is not just a collection of tools; it represents a cultural philosophy where development and operations teams share end-to-end ownership of product reliability.',
                'read_time' => 5,
                'published_date' => '2026-10-24',
                'tags' => ['DevOps', 'Kültür', 'Docker', 'Linux'],
            ],
            [
                'slug' => 'yazilim-102-modern-web-api-tasarimi-ve-en-iyi-pratikler',
                'slug_en' => 'software-102-modern-web-api-design-and-best-practices',
                'title_tr' => 'Yazılım 102: Modern Web API Tasarımı ve En İyi Pratikler',
                'title_en' => 'Software 102: Modern Web API Design and Best Practices',
                'summary_tr' => 'Güvenli, ölçeklenebilir ve geliştirici dostu Web API’leri inşa etmek için temel ilkeler, doğru HTTP status kullanımı, güvenlik (JWT), pagination ve versiyonlama stratejileri.',
                'summary_en' => 'Essential principles for building secure, scalable, developer-friendly Web APIs: proper HTTP status codes, JWT authentication, pagination, and versioning strategies.',
                'content_tr' => 'İyi tasarlanmış bir API, sadece arka uç ile ön ucu bağlamakla kalmaz; sistemin gelecekteki genişleyebilirliğinin temelini oluşturur.',
                'content_en' => 'A well-designed API does not merely bridge the backend with frontend; it lays the foundation for future extensibility and developer happiness.',
                'read_time' => 7,
                'published_date' => '2026-10-05',
                'tags' => ['API', 'REST', 'JWT', 'Laravel'],
            ],
            [
                'slug' => 'yazilim-101-clean-code-ve-surdurulebilir-mimari',
                'slug_en' => 'software-101-clean-code-and-sustainable-architecture',
                'title_tr' => 'Yazılım 101: Clean Code ve Sürdürülebilir Mimari',
                'title_en' => 'Software 101: Clean Code and Sustainable Architecture',
                'summary_tr' => 'Yazılım geliştirme süreçlerinde kodun sadece "çalışması" yeterli değildir. Projenin bakımını kolaylaştıracak Clean Code ilkeleri, refactoring örnekleri ve sürdürülebilir mimari kuralları.',
                'summary_en' => 'In software development, code merely "working" is never enough. Clean Code principles, refactoring patterns, and sustainable architecture rules for long-term maintainability.',
                'content_tr' => 'Herhangi bir aptal bilgisayarın anlayabileceği kodu yazabilir. İyi programcılar ise insanların anlayabileceği kodu yazar. (Martin Fowler)',
                'content_en' => 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand. (Martin Fowler)',
                'read_time' => 5,
                'published_date' => '2026-09-18',
                'tags' => ['Clean Code', 'Mimari', 'Refactoring', 'Best Practices'],
            ],
        ];

        foreach ($blogs as $item) {
            $blog = Blog::firstOrCreate(
                ['slug' => $item['slug']],
                $item
            );

            // Add sample comments for first blog
            // if ($item['slug'] === 'devops-102-ci-cd-surecleri-ve-otomasyon-rehberi') {
            //     BlogComment::firstOrCreate(
            //         [
            //             'blog_id' => $blog->id,
            //             'author_email' => 'can.demir@example.com',
            //         ],
            //         [
            //             'author_name' => 'Can Demir',
            //             'content' => 'Çok faydalı ve akıcı bir makale olmuş, GitHub Actions yaml örneği özellikle işime yaradı. Teşekkürler!',
            //             'is_approved' => true,
            //             'created_at' => now()->subDays(2),
            //         ]
            //     );

            //     BlogComment::firstOrCreate(
            //         [
            //             'blog_id' => $blog->id,
            //             'author_email' => 'zeynep.kaya@example.com',
            //         ],
            //         [
            //             'author_name' => 'Zeynep Kaya',
            //             'content' => 'CI/CD süreçlerinde test adımlarının paralelleştirilmesi hakkında da bir yazı gelir mi acaba? Harika bir içerik!',
            //             'is_approved' => false, // Pending moderation for testing!
            //             'created_at' => now()->subHours(3),
            //         ]
            //     );
            // }
        }

        // Seed default Mail Settings, Accounts and Mailbox
        $this->call(MailSettingSeeder::class);
        $this->call(MailAccountSeeder::class);
    }
}
