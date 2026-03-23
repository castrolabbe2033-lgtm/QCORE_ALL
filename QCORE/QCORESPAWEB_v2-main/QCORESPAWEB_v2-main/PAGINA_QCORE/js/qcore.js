/**
 * QCore Group Technologies — Main JavaScript
 * Scroll reveals, smooth navigation, form handling, cursor glow
 */
'use strict';

(function () {

    const translations = {
        en: {
            'nav.home': 'Home',
            'nav.about': 'About',
            'nav.services': 'Services',
            'nav.products': 'Products',
            'nav.roadmap': 'Roadmap',
            'nav.contact': 'Contact',
            'nav.talk': "Let's Talk",
            'home.kicker': '// Overview',
            'home.title': 'Explore QCORE',
            'home.desc': 'Navigate through our corporate sections to learn more.',
            'home.card.about.title': 'About',
            'home.card.about.desc': 'Vision, mission, and governance.',
            'home.card.services.title': 'Services',
            'home.card.services.desc': 'Our core business verticals.',
            'home.card.products.title': 'Products',
            'home.card.products.desc': 'Flagship solutions and roadmap.',
            'home.card.contact.title': 'Contact',
            'home.card.contact.desc': 'Start a conversation with QCORE.',
            'future.kicker': '// Future initiatives',
            'future.title': 'What is coming next',
            'future.desc': 'Strategic projects designed to expand the QCORE ecosystem.',
            'future.card.labs.title': 'QCORE Labs',
            'future.card.labs.desc': 'Applied R&D for AI, automation, and next-gen platforms.',
            'future.card.analytics.title': 'QCORE Analytics',
            'future.card.analytics.desc': 'Business intelligence and predictive reporting suite.',
            'future.card.ventures.title': 'QCORE Ventures',
            'future.card.ventures.desc': 'Strategic investments in scalable digital assets.',
            'hero.subtitle': 'Technology holding driving high-impact digital solutions for enterprises, institutions, and education. Innovation with a global vision.',
            'cta.products': 'Explore Our Products',
            'cta.about': 'Meet QCORE',
            'stats.foundation': 'Founded',
            'stats.company': 'Company',
            'stats.coretech': 'Core Tech',
            'stats.presence': 'Presence',
            'hero.scroll': 'Scroll',
            'about.kicker': '// Who We Are',
            'page.about.title': 'About QCORE',
            'page.about.desc': 'A technology holding built to develop, invest in, and scale digital solutions with real impact.',
            'about.title': 'Corporate technology with global vision',
            'about.desc': 'QCORE SPA is a technology holding built to develop, invest in, and scale digital solutions with real impact.',
            'about.vision.title': 'Vision',
            'about.vision.desc': 'Become a reference technology holding, recognized for excellence, innovation, and the ability to transform key industries.',
            'about.mission.title': 'Mission',
            'about.mission.desc': 'Design and operate robust digital solutions that raise competitiveness, with a focus on outcomes and institutional trust.',
            'about.governance.title': 'Governance',
            'about.governance.desc': 'SpA structure with clear governance, compliance focus, and long-term relationships.',
            'services.kicker': '// Business Lines',
            'page.services.title': 'Services & Capabilities',
            'page.services.desc': 'A structured portfolio of technology services and strategic verticals.',
            'services.title': 'Corporate ecosystem',
            'services.desc': 'Five strategic verticals to operate, innovate, and invest in key markets.',
            'services.primary': 'Primary',
            'services.software.title': 'Software & AI Development',
            'services.software.desc': 'Web platforms, mobile apps, and AI solutions for enterprises. From strategy to production deployment.',
            'services.education.title': 'Education & E-Learning',
            'services.education.desc': 'Solutions for schools and institutions: academic management, digital content, and continuous learning.',
            'services.consulting.title': 'Digital Consulting',
            'services.consulting.desc': 'Digital transformation, cloud, and data analytics with a corporate-grade approach.',
            'services.commerce.title': 'Technology Trade',
            'services.commerce.desc': 'Import and export of technology, licenses, and educational materials for strategic markets.',
            'services.invest.title': 'Investments & Holding',
            'services.invest.desc': 'Investments in assets and strategic stakes with a focus on sustainable growth.',
            'products.kicker': '// Product ecosystem',
            'page.products.title': 'Products & Platforms',
            'page.products.desc': 'Flagship solutions engineered for measurable impact.',
            'products.title': 'Products with real impact',
            'products.desc': 'Digital solutions designed to solve real market challenges.',
            'products.flagship': 'v3.0 · Flagship Product',
            'products.quote': '"The Operating System for Education"',
            'products.summary': 'SaaS platform that unifies finance, academics, and school communications with AI. Predictive analytics and automated management.',
            'products.mockup.subtitle': 'Smart school management v3.0',
            'products.features.ai': 'AI assessments',
            'products.features.roles': 'Dynamic role management',
            'products.features.notifications': 'Smart notifications',
            'products.features.analytics': 'Predictive analytics',
            'products.features.finance': 'Integrated Smart Finance',
            'products.features.mobile': 'Native mobile app',
            'products.cta.visit': 'Smart Student',
            'products.cta.info': 'Request Information',
            'products.cta.demo': 'Book a Demo',
            'products.stack': 'Stack:',
            'products.coming': 'Coming soon',
            'products.unitcore.subtitle': 'Clinical Research Intelligence Platform',
            'products.unitcore.desc': 'Expert business intelligence and financial management system for Oncological Clinical Studies. Crosses SAP, Information System and Budget data with an interactive dashboard.',
            'products.unitcore.quote': '"Clinical finance, operations and insight in one command center"',
            'products.unitcore.feature1': 'SAP, SIS and budget consolidation',
            'products.unitcore.feature2': 'Interactive KPI dashboards',
            'products.unitcore.feature3': 'Research finance traceability',
            'products.unitcore.feature4': 'Decision support for clinical teams',
            'products.unitcore.mockup': 'Research operations and finance intelligence',
            'products.roadix.subtitle': 'SaaS · Mechanical Workshop Management',
            'products.roadix.desc': 'B2B SaaS platform for operational and financial management of automotive workshops. Kanban, electronic invoicing, CRM, inventory and real-time customer portal.',
            'products.roadix.quote': '"One control tower for workshop operations, sales and after-service"',
            'products.roadix.feature1': 'Live repair workflow board',
            'products.roadix.feature2': 'CRM and quote traceability',
            'products.roadix.feature3': 'Inventory and invoicing automation',
            'products.roadix.feature4': 'Customer status portal in real time',
            'products.roadix.mockup': 'Automotive workshop operations on a single dashboard',
            'products.luxium.subtitle': 'Marketplace · Beauty & Barbershop On-Demand',
            'products.luxium.desc': 'On-demand SaaS marketplace for beauty salons and barbershops in Santiago. In-Salon booking and home service (Delivery) with real-time GPS tracking.',
            'products.luxium.quote': '"Beauty appointments, mobility and logistics in the same marketplace"',
            'products.luxium.feature1': 'In-salon and home appointments',
            'products.luxium.feature2': 'Real-time GPS service tracking',
            'products.luxium.feature3': 'Marketplace for salons and barbers',
            'products.luxium.feature4': 'Coverage and routing optimization',
            'products.luxium.mockup': 'On-demand beauty booking with smart logistics',
            'roadmap.kicker': '// Roadmap',
            'page.roadmap.title': 'Execution Roadmap',
            'page.roadmap.desc': 'Milestones that guide our delivery and expansion strategy.',
            'roadmap.title': 'Roadmap 2026',
            'roadmap.desc': 'Strategic plan focused on growth and regional expansion.',
            'roadmap.q1.title': 'Launch',
            'roadmap.q1.desc': 'Consolidation: Smart Student v3.0 on Vercel, smartstudent.cl domain, and analytics.',
            'roadmap.q2.title': 'Expansion',
            'roadmap.q2.desc': 'PWA and first pilot customers in schools. QCore Business kickoff.',
            'roadmap.q3.title': 'Scale',
            'roadmap.q3.desc': 'Native mobile app, LLM integration, and regional expansion.',
            'roadmap.q4.title': 'Consolidation',
            'roadmap.q4.desc': 'Launch QCore Analytics and prepare for international expansion.',
            'contact.kicker': '// Contact',
            'page.contact.title': "Let's Connect",
            'page.contact.desc': 'Tell us about your project and we will get back to you shortly.',
            'contact.title': "Let's Talk",
            'contact.desc': 'Need reliable technology? Book a Smart Student demo or tell us about your project.',
            'form.name': 'Name',
            'form.company': 'Company / Organization',
            'form.email': 'Email',
            'form.message': 'How can we help you?',
            'form.submit': 'Send Message',
            'modal.title': 'Form submitted',
            'modal.desc': 'Thanks for reaching out. We will reply soon.',
            'modal.close': 'Close',
            'footer.company': 'Company',
            'footer.products': 'Products',
            'footer.coming': '(coming soon)',
            'footer.desc': 'Technology holding. Software, AI, and digital transformation.',
            'footer.copy': '© 2026 QCORE SPA · All rights reserved.'
        },
        es: {
            'nav.home': 'Inicio',
            'nav.about': 'Nosotros',
            'nav.services': 'Servicios',
            'nav.products': 'Productos',
            'nav.roadmap': 'Roadmap',
            'nav.contact': 'Contacto',
            'nav.talk': 'Hablemos',
            'home.kicker': '// Resumen',
            'home.title': 'Explora QCORE',
            'home.desc': 'Navega por nuestras secciones corporativas para conocer mas.',
            'home.card.about.title': 'Nosotros',
            'home.card.about.desc': 'Vision, mision y gobernanza.',
            'home.card.services.title': 'Servicios',
            'home.card.services.desc': 'Nuestras verticales de negocio.',
            'home.card.products.title': 'Productos',
            'home.card.products.desc': 'Soluciones flagship y roadmap.',
            'home.card.contact.title': 'Contacto',
            'home.card.contact.desc': 'Inicia una conversacion con QCORE.',
            'future.kicker': '// Proximos proyectos',
            'future.title': 'Lo que viene a continuacion',
            'future.desc': 'Iniciativas estrategicas para expandir el ecosistema QCORE.',
            'future.card.labs.title': 'QCORE Labs',
            'future.card.labs.desc': 'I+D aplicada en IA, automatizacion y nuevas plataformas.',
            'future.card.analytics.title': 'QCORE Analytics',
            'future.card.analytics.desc': 'Suite de inteligencia de negocios y reportes predictivos.',
            'future.card.ventures.title': 'QCORE Ventures',
            'future.card.ventures.desc': 'Inversiones estrategicas en activos digitales escalables.',
            'hero.subtitle': 'Holding tecnologico que impulsa soluciones digitales de alto impacto para empresas, instituciones y el sector educativo. Innovacion aplicada con vision global.',
            'cta.products': 'Conoce Nuestros Productos',
            'cta.about': 'Conoce QCORE',
            'stats.foundation': 'Fundacion',
            'stats.company': 'Sociedad',
            'stats.coretech': 'Core Tech',
            'stats.presence': 'Presencia',
            'hero.scroll': 'Scroll',
            'about.kicker': '// Quienes somos',
            'page.about.title': 'Sobre QCORE',
            'page.about.desc': 'Holding tecnologico creado para desarrollar, invertir y escalar soluciones digitales con impacto real.',
            'about.title': 'Tecnologia corporativa con vision global',
            'about.desc': 'QCORE SPA es un holding tecnologico creado para desarrollar, invertir y escalar soluciones digitales con impacto real.',
            'about.vision.title': 'Vision',
            'about.vision.desc': 'Ser el holding tecnologico referente, reconocido por su excelencia, innovacion y capacidad de transformar industrias clave.',
            'about.mission.title': 'Mision',
            'about.mission.desc': 'Disenar y operar soluciones digitales robustas que eleven la competitividad, con enfoque en resultados y confianza institucional.',
            'about.governance.title': 'Gobernanza',
            'about.governance.desc': 'Estructura SpA con gobernanza clara, foco en cumplimiento y relaciones de largo plazo.',
            'services.kicker': '// Lineas de negocio',
            'page.services.title': 'Servicios y capacidades',
            'page.services.desc': 'Portafolio estructurado de servicios tecnologicos y verticales estrategicas.',
            'services.title': 'Ecosistema corporativo',
            'services.desc': 'Cinco verticales estrategicas para operar, innovar e invertir en mercados clave.',
            'services.primary': 'Principal',
            'services.software.title': 'Desarrollo de Software e IA',
            'services.software.desc': 'Plataformas web, aplicaciones moviles y soluciones de inteligencia artificial. De la estrategia al despliegue productivo.',
            'services.education.title': 'Educacion y E-Learning',
            'services.education.desc': 'Soluciones para colegios e instituciones: gestion educativa, contenidos digitales y formacion continua.',
            'services.consulting.title': 'Consultoria Digital',
            'services.consulting.desc': 'Transformacion digital, cloud y analitica de datos con enfoque corporativo.',
            'services.commerce.title': 'Comercio Tecnologico',
            'services.commerce.desc': 'Importacion y exportacion de tecnologia, licencias y material didactico para mercados estrategicos.',
            'services.invest.title': 'Inversiones y Holding',
            'services.invest.desc': 'Inversion en bienes y participaciones estrategicas con foco en crecimiento sostenible.',
            'products.kicker': '// Ecosistema de productos',
            'page.products.title': 'Productos y plataformas',
            'page.products.desc': 'Soluciones flagship disenadas para impacto medible.',
            'products.title': 'Productos con impacto real',
            'products.desc': 'Soluciones digitales disenadas para resolver desafios reales del mercado.',
            'products.flagship': 'v3.0 · Producto Flagship',
            'products.quote': '"El Sistema Operativo de la Educacion"',
            'products.summary': 'Plataforma SaaS que unifica finanzas, academia y comunicacion escolar con IA. Analitica predictiva y automatizacion de gestion.',
            'products.mockup.subtitle': 'Gestion escolar inteligente v3.0',
            'products.features.ai': 'Evaluaciones con IA',
            'products.features.roles': 'Gestion de roles dinamica',
            'products.features.notifications': 'Notificaciones inteligentes',
            'products.features.analytics': 'Analitica predictiva',
            'products.features.finance': 'Smart Finance integrado',
            'products.features.mobile': 'App movil nativa',
            'products.cta.visit': 'Smart Student',
            'products.cta.info': 'Solicitar informacion',
            'products.cta.demo': 'Agendar Demo',
            'products.stack': 'Stack:',
            'products.coming': 'Proximamente',
            'products.unitcore.subtitle': 'Plataforma de Inteligencia para Investigación Clínica',
            'products.unitcore.desc': 'Sistema experto de inteligencia de negocios y gestión financiera para Estudios Clínicos Oncológicos. Cruza datos SAP, Sistema de Información y Budgets con dashboard interactivo.',
            'products.unitcore.quote': '"Finanzas clinicas, operacion e insight en un solo centro de mando"',
            'products.unitcore.feature1': 'Consolidacion de SAP, SIS y presupuesto',
            'products.unitcore.feature2': 'Dashboards interactivos con KPIs',
            'products.unitcore.feature3': 'Trazabilidad financiera de estudios',
            'products.unitcore.feature4': 'Soporte a decisiones para equipos clinicos',
            'products.unitcore.mockup': 'Inteligencia para operaciones y finanzas de investigacion',
            'products.roadix.subtitle': 'SaaS · Gestión de Talleres Mecánicos',
            'products.roadix.desc': 'Plataforma SaaS B2B para la gestión operativa y financiera de talleres automotrices. Kanban, facturación electrónica, CRM, inventario y portal del cliente en tiempo real.',
            'products.roadix.quote': '"Una sola torre de control para operacion, ventas y postservicio del taller"',
            'products.roadix.feature1': 'Tablero vivo del flujo de reparaciones',
            'products.roadix.feature2': 'CRM y trazabilidad de cotizaciones',
            'products.roadix.feature3': 'Automatizacion de inventario y facturacion',
            'products.roadix.feature4': 'Portal del cliente en tiempo real',
            'products.roadix.mockup': 'Operacion de talleres automotrices en un solo dashboard',
            'products.luxium.subtitle': 'Marketplace · Belleza & Barbería On-Demand',
            'products.luxium.desc': 'Marketplace SaaS on-demand para salones de belleza y barberías en Santiago. Reserva presencial (In-Salon) y atención a domicilio (Delivery) con tracking GPS en tiempo real.',
            'products.luxium.quote': '"Reservas de belleza, movilidad y logistica en un mismo marketplace"',
            'products.luxium.feature1': 'Reservas presenciales y a domicilio',
            'products.luxium.feature2': 'Tracking GPS del servicio en tiempo real',
            'products.luxium.feature3': 'Marketplace para salones y barberias',
            'products.luxium.feature4': 'Optimizacion de cobertura y rutas',
            'products.luxium.mockup': 'Reservas on-demand de belleza con logistica inteligente',
            'roadmap.kicker': '// Hoja de ruta',
            'page.roadmap.title': 'Roadmap de ejecucion',
            'page.roadmap.desc': 'Hitos que guian la entrega y expansion.',
            'roadmap.title': 'Roadmap 2026',
            'roadmap.desc': 'Plan estrategico orientado a crecimiento y expansion regional.',
            'roadmap.q1.title': 'Lanzamiento',
            'roadmap.q1.desc': 'Consolidacion: Smart Student v3.0 en Vercel, dominio smartstudent.cl y analitica.',
            'roadmap.q2.title': 'Expansion',
            'roadmap.q2.desc': 'PWA y primeros clientes piloto en colegios. Inicio de QCore Business.',
            'roadmap.q3.title': 'Escalamiento',
            'roadmap.q3.desc': 'App movil nativa, integracion LLM y expansion regional.',
            'roadmap.q4.title': 'Consolidacion',
            'roadmap.q4.desc': 'Lanzamiento de QCore Analytics y preparacion para expansion internacional.',
            'contact.kicker': '// Contacto',
            'page.contact.title': 'Conectemos',
            'page.contact.desc': 'Cuentanos tu proyecto y te responderemos a la brevedad.',
            'contact.title': 'Hablemos',
            'contact.desc': 'Necesitas tecnologia confiable? Agenda una demo de Smart Student o conversemos sobre tu proyecto.',
            'form.name': 'Nombre',
            'form.company': 'Institucion / Empresa',
            'form.email': 'Email',
            'form.message': 'En que podemos ayudarte?',
            'form.submit': 'Enviar Mensaje',
            'modal.title': 'Formulario enviado',
            'modal.desc': 'Gracias por contactarnos. Te responderemos pronto.',
            'modal.close': 'Cerrar',
            'footer.company': 'Empresa',
            'footer.products': 'Productos',
            'footer.coming': '(proximamente)',
            'footer.desc': 'Holding tecnologico. Desarrollo de software, inteligencia artificial y transformacion digital.',
            'footer.copy': '© 2026 QCORE SPA · Todos los derechos reservados.'
        }
    };

    /* =====================
       Scroll Reveal
       ===================== */
    function initReveal() {
        const reveals = document.querySelectorAll('.reveal');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                    observer.unobserve(entry.target); // animate once
                }
            });
        }, {
            threshold: 0.12,
            rootMargin: '0px 0px -40px 0px'
        });

        reveals.forEach((el) => observer.observe(el));
    }

    /* =====================
       Active Nav Highlight
       ===================== */
    function initNavHighlight() {
        const navLinks = document.querySelectorAll('[data-nav]');
        const path = window.location.pathname.split('/').pop();
        let active = 'home';

        if (path && path !== 'index.html') {
            active = path.replace('.html', '');
        }

        navLinks.forEach((link) => {
            link.classList.toggle('!text-white', link.dataset.nav === active);
        });
    }

    /* =====================
       Smooth Scroll (anchor)
       ===================== */
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach((a) => {
            a.addEventListener('click', (e) => {
                const target = document.querySelector(a.getAttribute('href'));
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });
    }

    /* =====================
       Language Switcher
       ===================== */
    function initLanguage() {
        const toggles = document.querySelectorAll('[data-lang-toggle]');
        let currentLang = localStorage.getItem('qcore-lang') || 'en';

        function applyLanguage(lang) {
            const dict = translations[lang];
            if (!dict) return;

            const elements = document.querySelectorAll('[data-i18n]');
            const placeholders = document.querySelectorAll('[data-i18n-placeholder]');

            elements.forEach((el) => {
                const key = el.dataset.i18n;
                if (dict[key]) {
                    el.textContent = dict[key];
                }
            });

            placeholders.forEach((el) => {
                const key = el.dataset.i18nPlaceholder;
                if (dict[key]) {
                    el.setAttribute('placeholder', dict[key]);
                }
            });

            document.documentElement.lang = lang;
            localStorage.setItem('qcore-lang', lang);
            currentLang = lang;

            toggles.forEach((btn) => {
                btn.textContent = lang === 'en' ? 'EN' : 'ES';
                btn.classList.toggle('active', lang === 'en');
            });
        }

        toggles.forEach((btn) => {
            btn.addEventListener('click', () => {
                applyLanguage(currentLang === 'en' ? 'es' : 'en');
            });
        });

        const observer = new MutationObserver((mutations) => {
            const hasNewTranslatableNodes = mutations.some((mutation) => {
                return Array.from(mutation.addedNodes).some((node) => {
                    return node.nodeType === Node.ELEMENT_NODE
                        && (node.matches?.('[data-i18n], [data-i18n-placeholder]')
                            || node.querySelector?.('[data-i18n], [data-i18n-placeholder]'));
                });
            });

            if (hasNewTranslatableNodes) {
                applyLanguage(currentLang);
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });

        applyLanguage(currentLang);
    }

    /* =====================
       Contact Form (Web3Forms)
       ===================== */
    function initForm() {
        const form = document.getElementById('contact-form');
        const modal = document.getElementById('form-success');
        const modalClose = document.getElementById('form-success-close');
        if (!form) return;

        function closeModal() {
            if (!modal) return;
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            document.body.classList.remove('modal-open');
        }

        if (modalClose) {
            modalClose.addEventListener('click', closeModal);
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = form.querySelector('button[type="submit"]');
            const original = btn ? btn.innerHTML : '';
            if (btn) {
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i> Enviando...';
                btn.disabled = true;
            }

            try {
                const formData = new FormData(form);
                const response = await fetch('https://api.web3forms.com/submit', {
                    method: 'POST',
                    body: formData,
                    headers: { 'Accept': 'application/json' }
                });

                if (!response.ok) {
                    throw new Error('Error al enviar el formulario');
                }

                form.reset();
                if (modal) {
                    modal.classList.remove('hidden');
                    modal.classList.add('flex');
                    document.body.classList.add('modal-open');
                }
            } catch (err) {
                alert('No se pudo enviar el formulario. Intentalo nuevamente.');
            } finally {
                if (btn) {
                    btn.innerHTML = original;
                    btn.disabled = false;
                }
            }
        });
    }

    /* =====================
       Cursor Glow Effect
       ===================== */
    function initCursorGlow() {
        // Only on desktop
        if (window.innerWidth < 768) return;

        const glow = document.createElement('div');
        glow.classList.add('cursor-glow');
        document.body.appendChild(glow);

        let mouseX = 0, mouseY = 0;
        let glowX = 0, glowY = 0;

        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        });

        function animate() {
            // Smooth follow
            glowX += (mouseX - glowX) * 0.08;
            glowY += (mouseY - glowY) * 0.08;
            glow.style.left = glowX + 'px';
            glow.style.top = glowY + 'px';
            requestAnimationFrame(animate);
        }
        animate();
    }

    /* =====================
       Counter Animation
       ===================== */
    function initCounters() {
        const counters = document.querySelectorAll('[data-count]');
        if (!counters.length) return;

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    const el = entry.target;
                    const target = parseInt(el.dataset.count);
                    let current = 0;
                    const step = Math.ceil(target / 40);
                    const timer = setInterval(() => {
                        current += step;
                        if (current >= target) {
                            current = target;
                            clearInterval(timer);
                        }
                        el.textContent = current.toLocaleString();
                    }, 30);
                    observer.unobserve(el);
                }
            });
        }, { threshold: 0.5 });

        counters.forEach((c) => observer.observe(c));
    }

    /* =====================
       Navbar scroll shadow
       ===================== */
    function initNavScroll() {
        const nav = document.querySelector('nav');
        if (!nav) return;

        window.addEventListener('scroll', () => {
            if (window.scrollY > 100) {
                nav.style.boxShadow = '0 4px 30px rgba(0, 0, 0, 0.3)';
            } else {
                nav.style.boxShadow = 'none';
            }
        });
    }

    /* =====================
       Init All
       ===================== */
    document.addEventListener('DOMContentLoaded', () => {
        initReveal();
        initNavHighlight();
        initSmoothScroll();
        initLanguage();
        initForm();
        initCursorGlow();
        initCounters();
        initNavScroll();
    });

})();
