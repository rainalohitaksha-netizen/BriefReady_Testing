/* ==========================================================================
   BriefReady — Deterministic Rule-Based Request Analyzer
   Strictly evidence-grounded: never invents unstated client facts.
   Every Confirmed / Unclear item cites a verbatim phrase from the user's input.
   ========================================================================== */

(function (global) {
  'use strict';

  const BR = (global.BriefReady = global.BriefReady || {});

  const SAMPLES = {
    ecommerce: {
      title: 'E-Commerce Storefront',
      text: "Build an e-commerce website with product pages and online payment. Make it modern and complete it ASAP. Customers should also be able to create accounts and view orders on mobile. We'll send the product images."
    },
    saas: {
      title: 'Client Booking Portal',
      text: "We want a simple appointment booking app for our service team by next month. Clients should book appointments and get email reminders. Our coordinator will handle the service info, and we want a clean minimal look."
    },
    redesign: {
      title: 'Company Website Redesign',
      text: "We need a website redesign with a contact form, blog section, and pricing page. Make it sleek and user-friendly, and finish quickly so we can launch soon."
    }
  };

  /* ------------------------------------------------------------------------
     Rule Definitions (Verbatim Regex Extraction)
     ------------------------------------------------------------------------ */

  const PROJECT_TYPE_RULES = [
    {
      id: 'type-ecommerce',
      category: 'Deliverables',
      title: 'E-commerce website',
      regex: /\b(e-?commerce\s+(?:website|site|store|platform)|online\s+(?:store|shop))\b/i,
      describe: function (q) { return 'Build an online storefront (' + q + ').'; },
      deliverable: 'E-commerce storefront foundation',
      isEcommerce: true
    },
    {
      id: 'type-booking',
      category: 'Deliverables',
      title: 'Appointment booking application',
      regex: /\b((?:patient\s+)?booking\s+(?:app|website|portal|system)|appointment\s+(?:booking\s+)?(?:app|system|portal))\b/i,
      describe: function (q) { return 'Build a scheduling/booking interface (' + q + ').'; },
      deliverable: 'Booking application foundation'
    },
    {
      id: 'type-webapp',
      category: 'Deliverables',
      title: 'Web application / portal',
      regex: /\b((?:web\s+app(?:lication)?|saas\s+(?:app|platform|dashboard)|client\s+portal|dashboard|mobile\s+app(?:lication)?)(?:\s+for\s+(?:our|my|a|the)\s+(?:[a-z]+\s+){0,2}[a-z]+)?)\b/i,
      describe: function (q) { return 'Build the requested digital product (' + q + ').'; },
      deliverable: 'Core application foundation'
    },
    {
      id: 'type-landing',
      category: 'Deliverables',
      title: 'Landing page',
      regex: /\b(landing\s+page(?:\s+for\s+(?:our|my|a|the)\s+(?:[a-z]+\s+){0,2}[a-z]+)?)\b/i,
      describe: function (q) { return 'Design and develop a focused landing page (' + q + ').'; },
      deliverable: 'Responsive landing page'
    },
    {
      id: 'type-portfolio',
      category: 'Deliverables',
      title: 'Portfolio website',
      regex: /\b(portfolio\s+(?:website|site))\b/i,
      describe: function (q) { return 'Build a portfolio showcase (' + q + ').'; },
      deliverable: 'Portfolio website'
    },
    {
      id: 'type-redesign',
      category: 'Deliverables',
      title: 'Website redesign',
      regex: /\b((?:website|site|app)\s+redesign|redesign\s+(?:our|my|the)\s+(?:website|site|app))\b/i,
      describe: function (q) { return 'Redesign the existing digital property (' + q + ').'; },
      deliverable: 'Redesigned website'
    },
    {
      id: 'type-website',
      category: 'Deliverables',
      title: 'Website build',
      regex: /\b(website\s+for\s+(?:our|my|a|the)\s+(?!with\b|that\b|featuring\b|including\b|and\b)[a-z0-9-]+(?:\s+(?!with\b|that\b|featuring\b|including\b|and\b)[a-z0-9-]+){0,2}|(?:company|business|agency|startup|service)\s+website|website)\b/i,
      describe: function (q) { return 'Design and build the requested website (' + q + ').'; },
      deliverable: 'Core website structure'
    }
  ];

  const FEATURE_RULES = [
    {
      id: 'feat-contact',
      category: 'Features',
      title: 'Contact form',
      regex: /\b(contact\s+form|inquiry\s+form|lead\s+form|get\s+in\s+touch\s+form)\b/i,
      describe: function () { return 'Include a functional contact/inquiry form.'; },
      deliverable: 'Contact form'
    },
    {
      id: 'feat-gallery',
      category: 'Features',
      title: 'Photo gallery',
      regex: /\b((?:photo|image|media|product)\s+gallery|gallery\s+section)\b/i,
      describe: function () { return 'Include a visual photo/image gallery.'; },
      deliverable: 'Photo gallery'
    },
    {
      id: 'feat-product-pages',
      category: 'Features',
      title: 'Product pages',
      regex: /\b(product\s+(?:pages?|catalog|listings?))\b/i,
      describe: function () { return 'Dedicated product listing/detail pages explicitly requested.'; },
      deliverable: 'Product pages',
      isEcommerce: true
    },
    {
      id: 'feat-payment',
      category: 'Features',
      title: 'Online payment',
      regex: /\b(online\s+payments?|payment\s+(?:gateway|integration|processing)|checkout(?:\s+flow)?|accept\s+(?:cards?|payments?)|stripe|paypal|razorpay)\b/i,
      describe: function () { return 'Support online customer payments / checkout.'; },
      deliverable: 'Online payment / checkout integration',
      needsPaymentProviderCheck: true
    },
    {
      id: 'feat-cart',
      category: 'Features',
      title: 'Shopping cart',
      regex: /\b(shopping\s+cart|add\s+to\s+cart|cart\s+functionality)\b/i,
      describe: function () { return 'Shopping cart for managing selected items.'; },
      deliverable: 'Shopping cart'
    },
    {
      id: 'feat-accounts',
      category: 'Features',
      title: 'User accounts & authentication',
      regex: /\b((?:create\s+)?(?:user\s+)?accounts?|sign\s*up|login|authentication|customer\s+portal)\b/i,
      describe: function () { return 'Allow users/customers to register and sign in.'; },
      deliverable: 'User account & login flow'
    },
    {
      id: 'feat-orders',
      category: 'Features',
      title: 'Order tracking / history',
      regex: /\b((?:view|track)\s+orders?|order\s+(?:tracking|history|management))\b/i,
      describe: function () { return 'Allow customers to view or track their orders.'; },
      deliverable: 'Order history & tracking view'
    },
    {
      id: 'feat-appointments',
      category: 'Features',
      title: 'Appointment scheduling',
      regex: /\b(book\s+appointments?|appointment\s+scheduling|calendar\s+booking|time\s+slots?)\b/i,
      describe: function () { return 'Enable users to select dates/times and book appointments.'; },
      deliverable: 'Appointment scheduling flow'
    },
    {
      id: 'feat-reminders',
      category: 'Features',
      title: 'Email / SMS reminders',
      regex: /\b((?:email|sms|text)\s+(?:reminders?|notifications?|alerts?)|automated\s+reminders?)\b/i,
      describe: function () { return 'Send automated reminders/notifications to users.'; },
      deliverable: 'Automated notification/reminder setup'
    },
    {
      id: 'feat-mobile',
      category: 'Constraints',
      title: 'Mobile compatibility',
      regex: /\b(on\s+mobile|mobile-?friendly|mobile\s+responsive|responsive\s+design|works?\s+on\s+phones?)\b/i,
      describe: function () { return 'Must work cleanly on mobile devices.'; },
      deliverable: 'Mobile-responsive layout'
    },
    {
      id: 'feat-blog',
      category: 'Features',
      title: 'Blog / CMS',
      regex: /\b(blog(?:\s+section)?|cms|content\s+management|news\s+articles?)\b/i,
      describe: function () { return 'Include a blog or editable content section.'; },
      deliverable: 'Blog / content section'
    },
    {
      id: 'feat-search',
      category: 'Features',
      title: 'Search & filtering',
      regex: /\b(search(?:\s+bar)?(?:\s+and\s+filter(?:ing|s)?)?|filtering|filter\s+by)\b/i,
      describe: function () { return 'Provide search and/or category filtering.'; },
      deliverable: 'Search and filter controls'
    },
    {
      id: 'feat-admin',
      category: 'Features',
      title: 'Admin dashboard',
      regex: /\b(admin\s+(?:panel|dashboard)|back\s*office)\b/i,
      describe: function () { return 'Include an administrative interface for internal management.'; },
      deliverable: 'Admin management view'
    },
    {
      id: 'feat-menu',
      category: 'Features',
      title: 'Menu / pricing display',
      regex: /\b(menu\s+page|digital\s+menu|pricing\s+(?:table|page|plans?))\b/i,
      describe: function () { return 'Display menu items or structured pricing tiers.'; },
      deliverable: 'Menu / pricing display'
    },
    {
      id: 'feat-map',
      category: 'Features',
      title: 'Location map & hours',
      regex: /\b(google\s+map|location\s+map|opening\s+hours|store\s+locator)\b/i,
      describe: function () { return 'Display business location map and/or operating hours.'; },
      deliverable: 'Location map & hours section'
    },
    {
      id: 'feat-seo',
      category: 'Constraints',
      title: 'SEO setup',
      regex: /\b(seo(?:\s+friendly|\s+optimization)?|search\s+engine\s+optimization)\b/i,
      describe: function () { return 'Include baseline on-page SEO metadata and structure.'; },
      deliverable: 'On-page SEO setup'
    }
  ];

  const CONCRETE_DETAIL_RULES = [
    {
      id: 'detail-pages',
      category: 'Deliverables',
      title: 'Page count specified',
      regex: /\b(\d+\s*(?:to|-)\s*\d+\s+pages?|\d+\s+pages?|one-?page|single-?page|multi-?page)\b/i,
      describe: function (q) { return 'Client specified page scope: "' + q + '".'; },
      satisfies: 'pages'
    },
    {
      id: 'detail-budget',
      category: 'Constraints',
      title: 'Budget stated',
      regex: /((?:budget\s+(?:is|of|around|under|up\s+to)\s+)?(?:\$|£|€|₹|USD\s*|INR\s*)\s?\d[\d,]*(?:\s?(?:k|K))?(?:\s*[-–to]+\s*(?:\$|£|€|₹)?\d[\d,]*(?:k|K)?)?)/i,
      describe: function (q) { return 'Explicit budget figure stated by client: "' + q + '".'; },
      satisfies: 'budget'
    },
    {
      id: 'detail-date',
      category: 'Dates',
      title: 'Specific target date / timeframe',
      regex: /\b((?:by|before|on|until|launch(?:ing)?\s+on)\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?|(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)|\d{1,2}\/\d{1,2}\/\d{2,4})\b/i,
      describe: function (q) { return 'Concrete schedule stated by client: "' + q + '".'; },
      satisfies: 'timeline'
    },
    {
      id: 'detail-payment-provider',
      category: 'Constraints',
      title: 'Payment provider specified',
      regex: /\b(stripe|paypal|razorpay|square|shopify\s+payments)\b/i,
      describe: function (q) { return 'Client named a specific payment provider: "' + q + '".'; },
      satisfies: 'paymentProvider'
    },
    {
      id: 'detail-hosting',
      category: 'Responsibilities',
      title: 'Domain / hosting mentioned',
      regex: /\b((?:we|i)\s+(?:already\s+)?(?:have|own)\s+(?:a\s+|the\s+)?(?:domain|hosting)(?:\s+and\s+hosting)?|host(?:ed|ing)?\s+on\s+(?:netlify|vercel|aws|godaddy|cloudflare|wordpress|shopify))\b/i,
      describe: function (q) { return 'Hosting/domain status mentioned: "' + q + '".'; },
      satisfies: 'hosting'
    },
    {
      id: 'detail-client-photos',
      category: 'Responsibilities',
      title: 'Client supplying photos / media',
      regex: /\b((?:we'll|we\s+will|i'll|i\s+will|client\s+will)\s+(?:send|provide|supply|share)\s+(?:the\s+|our\s+)?(?:product\s+)?(?:photos?|images?|pictures?|logo|assets?|videos?))\b/i,
      describe: function (q) { return 'Client confirmed responsibility for visual assets ("' + q + '").'; },
      satisfies: 'photos',
      clientResponsibility: function (q) { return 'Client confirmed: "' + q + '" (delivery date to be confirmed).'; }
    },
    {
      id: 'detail-client-copy',
      category: 'Responsibilities',
      title: 'Client handling written content / info',
      regex: /\b((?:we'll|we\s+will|i'll|i\s+will|our\s+[a-z]+\s+will)\s+(?:send|provide|supply|write|handle)\s+(?:the\s+|our\s+)?(?:copy|text|content|written\s+content|service\s+info|clinic\s+info|product\s+descriptions?|info(?:rmation)?))\b/i,
      describe: function (q) { return 'Client confirmed content ownership: "' + q + '".'; },
      satisfies: 'copy',
      clientResponsibility: function (q) { return 'Client confirmed: "' + q + '".'; }
    },
    {
      id: 'detail-brand',
      category: 'Constraints',
      title: 'Brand guidelines / references stated',
      regex: /\b((?:we\s+have|attached|using\s+our)\s+(?:brand\s+guidelines?|style\s+guide|figma\s+(?:file|design)|design\s+system))\b/i,
      describe: function (q) { return 'Client noted existing brand/design reference: "' + q + '".'; },
      satisfies: 'visual'
    }
  ];

  const VAGUE_TERM_RULES = [
    {
      id: 'vague-modern',
      category: 'Constraints',
      title: 'Visual direction ("modern")',
      term: 'modern',
      regex: /\b(modern|sleek|stylish|trendy|fresh|cool)\b/i,
      whyUnclear: 'Style adjectives like this are subjective—one client imagines minimalist editorial while another imagines bold high-contrast layouts.',
      question: 'Can you share 2–3 websites whose visual look and feel you like so we align on style before designing?',
      priority: 'Medium',
      coversDomain: 'visual'
    },
    {
      id: 'vague-minimal',
      category: 'Constraints',
      title: 'Visual style ("clean / minimal")',
      term: 'clean / minimal',
      regex: /\b(clean\s+minimal(?:\s+look)?|minimalist|minimal\s+look|clean\s+look|nice\s+design|good-?looking|professional\s+look)\b/i,
      whyUnclear: 'General aesthetic terms do not specify typography, color palette, layout density, or brand references.',
      question: 'Do you have brand colors, a logo, or 2–3 reference sites that capture the exact style you have in mind?',
      priority: 'Medium',
      coversDomain: 'visual'
    },
    {
      id: 'vague-asap',
      category: 'Dates',
      title: 'Target launch timeline ("ASAP / quickly")',
      term: 'ASAP',
      regex: /\b(asap|as\s+soon\s+as\s+possible|quickly|fast|urgently?|right\s+away|soon)\b/i,
      whyUnclear: 'Urgency words give no calendar date or milestone. One client means 10 days; another means 6 weeks.',
      question: 'What exact target launch date are you aiming for, and is there a specific event or opening tied to it?',
      priority: 'High',
      coversDomain: 'timeline'
    },
    {
      id: 'vague-next-month',
      category: 'Dates',
      title: 'Imprecise deadline ("next month")',
      term: 'next month',
      regex: /\b(by\s+next\s+month|next\s+month|next\s+week|this\s+month|end\s+of\s+the\s+month)\b/i,
      whyUnclear: 'Relative timeframes do not define an exact launch date, review checkpoints, or content handoff deadlines.',
      question: 'Which specific date next month do you need the project live, and when can your team review drafts?',
      priority: 'High',
      coversDomain: 'timeline'
    },
    {
      id: 'vague-simple',
      category: 'Features',
      title: 'Scope complexity ("simple / basic")',
      term: 'simple',
      regex: /\b(simple|basic|easy\s+to\s+use|user-?friendly|lightweight|standard|straightforward)\b/i,
      whyUnclear: '"Simple" hides how many screens, user flows, edge cases, or integrations are actually expected.',
      question: 'Which exact screens and core user actions must be included in version 1—and what can stay out of scope?',
      priority: 'High',
      coversDomain: 'scopeComplexity'
    },
    {
      id: 'vague-budget',
      category: 'Constraints',
      title: 'Vague budget expectation',
      term: 'affordable / low-cost',
      regex: /\b(cheap|affordable|low-?cost|budget-?friendly|reasonable\s+price)\b/i,
      whyUnclear: 'Relative pricing terms mean completely different numbers to different clients.',
      question: 'What target budget range have you allocated for this project so we can tailor scope accordingly?',
      priority: 'High',
      coversDomain: 'budget'
    },
    {
      id: 'vague-open-ended',
      category: 'Deliverables',
      title: 'Open-ended scope phrase',
      term: 'etc. / and more',
      regex: /\b(etc\.?|and\s+more|stuff\s+like\s+that|similar\s+features|everything\s+needed)\b/i,
      whyUnclear: 'Open-ended phrases leave deliverables undefined and frequently trigger unpaid scope creep.',
      question: 'Could you list every specific feature or page you expect so we leave nothing ambiguous?',
      priority: 'High',
      coversDomain: 'pages'
    }
  ];

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */

  function overlaps(spans, start, end) {
    return spans.some(function (s) {
      return start < s.end && end > s.start;
    });
  }

  function deriveProjectTitle(rawText, confirmedItems, customTitle) {
    if (customTitle && customTitle.trim()) {
      return customTitle.trim();
    }
    const lower = rawText.toLowerCase();
    if (lower.indexOf('e-commerce') !== -1 || lower.indexOf('ecommerce') !== -1) return 'E-Commerce Storefront';
    if (lower.indexOf('booking') !== -1) return 'Client Booking Portal';
    if (lower.indexOf('redesign') !== -1) return 'Company Website Redesign';
    if (confirmedItems.length > 0) {
      const first = confirmedItems[0].title;
      return first.charAt(0).toUpperCase() + first.slice(1);
    }
    const words = rawText.trim().split(/\s+/).slice(0, 5).join(' ');
    return words ? words.replace(/[.,!?]+$/, '') : 'Untitled Project';
  }

  function findUnclassifiedClauses(rawText, spans) {
    const sentences = [];
    const regex = /[^.!?\n]+[.!?]?/g;
    let m;
    while ((m = regex.exec(rawText)) !== null) {
      const trimmed = m[0].trim();
      if (trimmed.length < 18) continue;
      const start = m.index;
      const end = m.index + m[0].length;
      const hasMatch = spans.some(function (s) {
        return s.start >= start && s.end <= end;
      });
      if (!hasMatch) {
        sentences.push({
          id: 'rev_' + sentences.length,
          quote: trimmed,
          note: 'Could not be confidently matched to a standard category. Review manually before adding to confirmed scope.'
        });
      }
    }
    return sentences;
  }

  /* ------------------------------------------------------------------------
     Main Analyzer Entry Point
     ------------------------------------------------------------------------ */

  function analyzeRequest(rawText, customTitle) {
    const text = String(rawText || '').trim();
    const confirmed = [];
    const unclear = [];
    const missing = [];
    const spans = [];
    const satisfied = {};
    const unclearDomains = {};
    let hasEcommerce = false;
    let needsPaymentProvider = false;

    // 1. Vague terms first so single subjective words (like "modern", "ASAP") get exact highlight spans
    VAGUE_TERM_RULES.forEach(function (rule) {
      const match = rule.regex.exec(text);
      if (match) {
        const start = match.index;
        const end = start + match[0].length;
        const exactQuote = text.slice(start, end);
        if (!overlaps(spans, start, end)) {
          const itemId = rule.id;
          unclear.push({
            id: itemId,
            category: rule.category,
            title: rule.title.replace(/\(".*?"\)/, '("' + exactQuote + '")'),
            term: exactQuote,
            quote: exactQuote,
            start: start,
            end: end,
            whyUnclear: rule.whyUnclear,
            question: rule.question,
            priority: rule.priority
          });
          spans.push({
            start: start,
            end: end,
            quote: exactQuote,
            status: 'unclear',
            itemId: itemId,
            term: exactQuote
          });
          if (rule.coversDomain) {
            unclearDomains[rule.coversDomain] = true;
          }
        }
      }
    });

    // 2. Project Type (pick the best matching primary deliverable)
    for (let i = 0; i < PROJECT_TYPE_RULES.length; i++) {
      const rule = PROJECT_TYPE_RULES[i];
      const match = rule.regex.exec(text);
      if (match) {
        const start = match.index;
        const end = start + match[0].length;
        const exactQuote = text.slice(start, end);
        if (!overlaps(spans, start, end)) {
          confirmed.push({
            id: rule.id,
            category: rule.category,
            title: rule.title,
            description: rule.describe(exactQuote),
            quote: exactQuote,
            start: start,
            end: end,
            deliverable: rule.deliverable,
            sourceType: 'extracted'
          });
          spans.push({
            start: start,
            end: end,
            quote: exactQuote,
            status: 'confirmed',
            itemId: rule.id
          });
          if (rule.isEcommerce) hasEcommerce = true;
          break;
        }
      }
    }

    // 3. Explicit Features
    FEATURE_RULES.forEach(function (rule) {
      const match = rule.regex.exec(text);
      if (match) {
        const start = match.index;
        const end = start + match[0].length;
        const exactQuote = text.slice(start, end);
        if (!overlaps(spans, start, end)) {
          confirmed.push({
            id: rule.id,
            category: rule.category,
            title: rule.title,
            description: rule.describe(exactQuote),
            quote: exactQuote,
            start: start,
            end: end,
            deliverable: rule.deliverable,
            sourceType: 'extracted'
          });
          spans.push({
            start: start,
            end: end,
            quote: exactQuote,
            status: 'confirmed',
            itemId: rule.id
          });
          if (rule.isEcommerce) hasEcommerce = true;
          if (rule.needsPaymentProviderCheck) needsPaymentProvider = true;
        }
      }
    });

    // 4. Concrete Details (Dates, Budget, Page Counts, Client Responsibilities, Payment Providers)
    CONCRETE_DETAIL_RULES.forEach(function (rule) {
      const match = rule.regex.exec(text);
      if (match) {
        const start = match.index;
        const end = start + match[0].length;
        const exactQuote = text.slice(start, end);
        if (!overlaps(spans, start, end)) {
          confirmed.push({
            id: rule.id,
            category: rule.category,
            title: rule.title,
            description: rule.describe(exactQuote),
            quote: exactQuote,
            start: start,
            end: end,
            clientResponsibility: rule.clientResponsibility ? rule.clientResponsibility(exactQuote) : null,
            sourceType: 'extracted'
          });
          spans.push({
            start: start,
            end: end,
            quote: exactQuote,
            status: 'confirmed',
            itemId: rule.id
          });
        }
        if (rule.satisfies) satisfied[rule.satisfies] = true;
      }
    });

    // Sort spans chronologically for verbatim rendering
    spans.sort(function (a, b) { return a.start - b.start; });

    // 5. Missing Information (Essential scoping pillars never silently assumed)
    if (!satisfied.pages) {
      missing.push({
        id: 'miss-pages',
        category: 'Deliverables',
        title: hasEcommerce ? 'Number of product pages & site structure' : 'Page count & sitemap',
        explanation: 'The client did not state how many pages or screens are needed. Do not assume a page count.',
        question: hasEcommerce
          ? 'Roughly how many product pages and supporting pages (Home, About, Cart, Contact) are needed at launch?'
          : 'Which exact pages or screens do you need included (for example: Home, About, Services, Menu, Contact)?',
        priority: 'High'
      });
    }

    if (needsPaymentProvider && !satisfied.paymentProvider) {
      missing.push({
        id: 'miss-payment-provider',
        category: 'Constraints',
        title: 'Payment provider / gateway',
        explanation: 'Online payment was requested, but no payment processor (such as Stripe, PayPal, or Razorpay) was specified.',
        question: 'Which payment gateway should we integrate (e.g., Stripe, PayPal, Razorpay), and do you already have a merchant account?',
        priority: 'High'
      });
    }

    if (!satisfied.timeline && !unclearDomains.timeline) {
      missing.push({
        id: 'miss-timeline',
        category: 'Dates',
        title: 'Target deadline / launch date',
        explanation: 'No target completion date or launch milestone was provided in the request.',
        question: 'What target launch date or milestone are you aiming for?',
        priority: 'High'
      });
    }

    if (!satisfied.budget && !unclearDomains.budget) {
      missing.push({
        id: 'miss-budget',
        category: 'Constraints',
        title: 'Budget range',
        explanation: 'No budget range or financial ceiling was mentioned by the client.',
        question: 'Do you have a target budget range in mind so we can propose the right level of scope?',
        priority: 'High'
      });
    }

    if (!satisfied.visual && !unclearDomains.visual) {
      missing.push({
        id: 'miss-visual',
        category: 'Constraints',
        title: 'Design direction & brand assets',
        explanation: 'No visual style, brand guidelines, or reference sites were mentioned.',
        question: 'Do you have existing brand guidelines/logo, or 2–3 reference sites whose look you like?',
        priority: 'Medium'
      });
    }

    if (!satisfied.copy) {
      missing.push({
        id: 'miss-copy',
        category: 'Responsibilities',
        title: satisfied.photos ? 'Written copy & page text' : 'Content & asset responsibilities',
        explanation: satisfied.photos
          ? 'The client promised photos, but did not state who will write the page text and descriptions.'
          : 'The client did not state who will provide written copy, images, product details, or brand assets.',
        question: satisfied.photos
          ? 'You mentioned sending photos—will you also provide the written text for each page, or should copywriting be scoped separately?'
          : 'Who will provide the written copy, images, and brand assets, and when will they be ready?',
        priority: 'Medium'
      });
    }

    if (!satisfied.hosting) {
      missing.push({
        id: 'miss-hosting',
        category: 'Responsibilities',
        title: 'Domain, hosting & definition of done',
        explanation: 'The request does not state whether a domain/hosting account exists or what final sign-off criteria apply.',
        question: 'Do you already own a domain name and hosting, and what criteria define final sign-off for launch?',
        priority: 'Low'
      });
    }

    // 6. Unclassified clauses safety net
    const needsReview = findUnclassifiedClauses(text, spans);

    const analysis = {
      confirmed: confirmed,
      unclear: unclear,
      missing: missing,
      needsReview: needsReview,
      spans: spans
    };

    const title = deriveProjectTitle(text, confirmed, customTitle);
    const checklist = buildChecklistFromAnalysis(analysis);
    const questions = BR.Questions ? BR.Questions.generateFromAnalysis(analysis) : [];

    const project = {
      id: BR.Storage ? BR.Storage.generateId('proj') : 'proj_' + Date.now(),
      title: title,
      originalRequest: text,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      saved: false,
      analysis: analysis,
      checklist: checklist,
      questions: questions,
      brief: null
    };

    project.brief = buildBriefFromAnalysis(project);
    return project;
  }

  /* ------------------------------------------------------------------------
     Deliverables Checklist Builder (Strictly Confirmed vs To Be Confirmed)
     ------------------------------------------------------------------------ */

  function buildChecklistFromAnalysis(analysis) {
    const items = [];
    const seen = {};

    analysis.confirmed.forEach(function (item) {
      const label = item.deliverable || item.title;
      if (label && !seen[label.toLowerCase()]) {
        seen[label.toLowerCase()] = true;
        items.push({
          id: 'chk_' + item.id,
          label: label,
          status: 'confirmed',
          checked: false
        });
      }
    });

    analysis.unclear.forEach(function (item) {
      items.push({
        id: 'chk_' + item.id,
        label: 'Clarify: ' + item.title,
        status: 'tbc',
        checked: false
      });
    });

    analysis.missing.forEach(function (item) {
      items.push({
        id: 'chk_' + item.id,
        label: 'Confirm: ' + item.title,
        status: 'tbc',
        checked: false
      });
    });

    return items;
  }

  /* ------------------------------------------------------------------------
     Honest Editable Brief Builder (Zero Invented Facts)
     ------------------------------------------------------------------------ */

  function buildBriefFromAnalysis(project) {
    const a = project.analysis;

    // Overview strictly summarizes confirmed items only
    const confirmedTitles = a.confirmed.map(function (c) { return c.title; });
    const overview = confirmedTitles.length > 0
      ? 'Based strictly on the client\'s message, this project covers: ' + confirmedTitles.join(', ') + '. Unresolved scope, timeline, and budget items remain marked "To be confirmed" pending client approval.'
      : 'No explicit project deliverables could be automatically confirmed from the pasted message. To be confirmed after reviewing the original request with the client.';

    // Objectives
    const objectives = confirmedTitles.length > 0
      ? '- Deliver the explicitly confirmed scope (' + confirmedTitles.slice(0, 4).join(', ') + ').\n- Resolve all flagged ambiguities and missing decisions with the client before final quoting and build kickoff.\n- Success metrics and launch sign-off criteria: To be confirmed.'
      : '- Clarify core project goals and expected outcomes with the client (To be confirmed).';

    // Confirmed Requirements
    const confirmedText = a.confirmed.length > 0
      ? a.confirmed.map(function (c) {
          const source = c.sourceType === 'client_answer'
            ? '(Client answer: "' + c.quote + '")'
            : '(Evidence: "' + c.quote + '")';
          return '• ' + c.title + ' — ' + c.description + ' ' + source;
        }).join('\n')
      : 'No confirmed requirements recorded yet. Review the original request or add client answers.';

    // Unresolved Requirements (Unclear + Missing)
    const unresolvedLines = [];
    a.unclear.forEach(function (u) {
      unresolvedLines.push('• [Unclear — To be confirmed] ' + u.title + ': Client wrote "' + u.quote + '". ' + u.whyUnclear);
    });
    a.missing.forEach(function (m) {
      unresolvedLines.push('• [Missing — To be confirmed] ' + m.title + ': ' + m.explanation);
    });
    const unresolvedText = unresolvedLines.length > 0
      ? unresolvedLines.join('\n')
      : 'All tracked scoping questions have been confirmed by the client.';

    // Deliverables
    const deliverableLines = [];
    a.confirmed.forEach(function (c) {
      if (c.deliverable || c.category === 'Deliverables' || c.category === 'Features') {
        deliverableLines.push('• [Confirmed] ' + (c.deliverable || c.title));
      }
    });
    if (a.missing.some(function (m) { return m.id === 'miss-pages'; })) {
      deliverableLines.push('• [To be confirmed] Exact page count and final sitemap');
    }
    if (a.unclear.length > 0 || a.missing.length > 0) {
      deliverableLines.push('• [To be confirmed] Final delivery schedule & acceptance milestones');
    }
    const deliverablesText = deliverableLines.length > 0
      ? deliverableLines.join('\n')
      : 'Deliverables list: To be confirmed.';

    // Client Responsibilities
    const clientRespLines = [];
    a.confirmed.forEach(function (c) {
      if (c.clientResponsibility) {
        clientRespLines.push('• ' + c.clientResponsibility);
      } else if (c.category === 'Responsibilities') {
        clientRespLines.push('• ' + c.description);
      }
    });
    const hasMissingCopy = a.missing.some(function (m) { return m.id === 'miss-copy'; });
    const hasMissingHosting = a.missing.some(function (m) { return m.id === 'miss-hosting'; });
    if (hasMissingCopy) clientRespLines.push('• Written page copy and content handoff date: To be confirmed.');
    if (hasMissingHosting) clientRespLines.push('• Domain name and hosting credentials: To be confirmed.');
    clientRespLines.push('• Timely feedback and written sign-off on unresolved brief items.');
    const clientResponsibilities = clientRespLines.join('\n');

    // Developer Responsibilities
    const devLines = [];
    if (confirmedTitles.length > 0) {
      devLines.push('• Implement confirmed scope items: ' + confirmedTitles.slice(0, 5).join(', ') + '.');
    } else {
      devLines.push('• Scope of implementation: To be confirmed.');
    }
    devLines.push('• Provide updated timeline and estimate once all "To be confirmed" items are answered.');
    devLines.push('• Final technical stack, testing, and deployment scope: To be confirmed.');
    const developerResponsibilities = devLines.join('\n');

    // Questions Requiring Client Approval
    const questions = project.questions || [];
    const questionsText = questions.length > 0
      ? questions.map(function (q, idx) {
          return (idx + 1) + '. [' + q.priority + ' · ' + q.category + '] ' + q.question;
        }).join('\n')
      : 'No open client questions remaining.';

    return {
      title: project.title,
      overview: overview,
      objectives: objectives,
      confirmedText: confirmedText,
      unresolvedText: unresolvedText,
      deliverablesText: deliverablesText,
      clientResponsibilities: clientResponsibilities,
      developerResponsibilities: developerResponsibilities,
      questionsText: questionsText,
      userEdited: false
    };
  }

  /* ------------------------------------------------------------------------
     Readiness & Completeness Metrics
     ------------------------------------------------------------------------ */

  function getReadinessMetrics(analysis) {
    const confirmed = analysis.confirmed.length;
    const unclear = analysis.unclear.length;
    const missing = analysis.missing.length;
    const total = Math.max(1, confirmed + unclear + missing);
    const pct = Math.round((confirmed / total) * 100);
    const unclearPct = Math.round((unclear / total) * 100);
    const missingPct = Math.max(0, 100 - pct - unclearPct);

    let statusLabel = 'Clarification required';
    let statusClass = 'status-pill--missing';

    if (unclear === 0 && missing === 0 && confirmed > 0) {
      statusLabel = 'Ready for kickoff';
      statusClass = 'status-pill--confirmed';
    } else if (pct >= 55) {
      statusLabel = 'Partially ready';
      statusClass = 'status-pill--unclear';
    }

    return {
      confirmed: confirmed,
      unclear: unclear,
      missing: missing,
      total: confirmed + unclear + missing,
      pct: pct,
      unclearPct: unclearPct,
      missingPct: missingPct,
      statusLabel: statusLabel,
      statusClass: statusClass
    };
  }

  /* ------------------------------------------------------------------------
     Close the Gap: Convert an Unclear or Missing Item into Confirmed
     ------------------------------------------------------------------------ */

  function resolveGapItem(project, itemId, clientAnswer) {
    const answer = String(clientAnswer || '').trim();
    if (!answer) return project;

    const a = project.analysis;
    let resolved = null;

    const uIdx = a.unclear.findIndex(function (u) { return u.id === itemId; });
    if (uIdx >= 0) {
      const u = a.unclear.splice(uIdx, 1)[0];
      resolved = {
        id: u.id,
        category: u.category,
        title: u.title.replace(/\s*\(".*?"\)/, ''),
        description: answer,
        quote: answer,
        start: u.start,
        end: u.end,
        deliverable: u.title.replace(/\s*\(".*?"\)/, '') + ': ' + answer,
        sourceType: 'client_answer'
      };
      // Update matching highlight span to confirmed
      a.spans.forEach(function (s) {
        if (s.itemId === itemId) s.status = 'confirmed';
      });
    } else {
      const mIdx = a.missing.findIndex(function (m) { return m.id === itemId; });
      if (mIdx >= 0) {
        const m = a.missing.splice(mIdx, 1)[0];
        resolved = {
          id: m.id,
          category: m.category,
          title: m.title,
          description: answer,
          quote: answer,
          start: -1,
          end: -1,
          deliverable: m.title + ': ' + answer,
          sourceType: 'client_answer'
        };
      }
    }

    if (resolved) {
      a.confirmed.push(resolved);
      // Sync checklist item
      const chk = (project.checklist || []).find(function (c) { return c.id === 'chk_' + itemId; });
      if (chk) {
        chk.label = resolved.title + ' — ' + answer;
        chk.status = 'confirmed';
        chk.checked = true;
      } else {
        project.checklist.push({
          id: 'chk_' + itemId,
          label: resolved.title + ' — ' + answer,
          status: 'confirmed',
          checked: true
        });
      }
      // Regenerate remaining client questions
      if (BR.Questions) {
        project.questions = BR.Questions.generateFromAnalysis(a);
      }
      // Refresh brief fields unless user explicitly overwrote them; update unresolved & questions always
      const freshBrief = buildBriefFromAnalysis(project);
      if (!project.brief || !project.brief.userEdited) {
        project.brief = freshBrief;
      } else {
        project.brief.confirmedText = freshBrief.confirmedText;
        project.brief.unresolvedText = freshBrief.unresolvedText;
        project.brief.questionsText = freshBrief.questionsText;
      }
    }

    return project;
  }

  BR.Analyzer = {
    SAMPLES: SAMPLES,
    analyzeRequest: analyzeRequest,
    buildChecklistFromAnalysis: buildChecklistFromAnalysis,
    buildBriefFromAnalysis: buildBriefFromAnalysis,
    getReadinessMetrics: getReadinessMetrics,
    resolveGapItem: resolveGapItem
  };
})(window);
