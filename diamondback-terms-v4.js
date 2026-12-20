// =====================================================================
// STANDARD TERMS, VERSION 4  (December 2026): milestone billing
// ---------------------------------------------------------------------
// Builds on version 3. For one-off projects:
//  * The provider is Diamondback Coding LLC, and the client is named as a
//    business with the person who signs for it.
//  * No payment waits for "completion". A down payment is due on signing and
//    every other dollar is attached to a named milestone, invoiced when that
//    milestone is delivered and accepted.
//  * The timeline (start, target completion, each milestone's period) is
//    part of the agreement, and says plainly what moves the dates.
//  * Post-launch support is a defined bug-fix period, separate from the
//    optional maintenance plan, which is its own subscription.
//  * Hosting and third-party costs follow the arrangement chosen for this
//    client instead of one fixed sentence.
//  * Terms specific to the kind of work (website, store, SEO, CRM,
//    software, integration) are written into every agreement for it.
// Recurring plans keep version 3 wording apart from the LLC name.
// Not a substitute for review by a Texas-licensed attorney.
// =====================================================================
const CLAUSES_V4 = {
    parties: {
        heading: 'The parties',
        body: [
            `This agreement is between {{COMPANY_LEGAL}}, a {{STATE_FULL}} limited liability company with its principal place of business at {{COMPANY_ADDRESS}} ("Provider", "we", "us"), and {{CLIENT_PARTY}} ("Client", "you").`,
            `{{SIGNER_SENTENCE}}`,
            `It takes effect on the date you sign it electronically and remains in force until every milestone in it has been delivered and paid for, or it is terminated as set out below.`,
        ],
    },

    projectScope: {
        heading: 'What this project includes',
        body: ['{{SCOPE_INTRO}}', '{{PACKAGE_SCOPE}}'],
    },

    timeline: {
        heading: 'Project timeline',
        body: [
            `Work is scheduled to start on {{START_DATE}} and the target date for completing the final milestone is {{END_DATE}}. The milestones, the period allowed for each and their target dates are set out in the payment schedule in this agreement.`,
            `Work begins once the down payment has cleared. If it clears after the start date, every date in this agreement moves by the same number of days.`,
            `Target dates are good-faith estimates, not guarantees, and time is not of the essence. A date moves, by at least the length of the delay, when we are waiting on content, feedback, approvals, access or payment from you, when you ask for a change to scope, or when a third-party provider causes a delay. We will tell you as soon as we know a date is likely to move and give you a revised date.`,
            `If work is held up waiting on you for more than fifteen (15) consecutive days, we may pause the project and reschedule it around our other commitments. If it is paused for more than sixty (60) days, we may close it and invoice the milestone in progress for the work completed on it.`,
        ],
    },

    milestonePayment: {
        heading: 'Payment schedule',
        emphasis: true,
        body: [
            `The total price of this project is {{TOTAL}}, made up of {{SUBTOTAL}} for the work and {{TAX}} sales tax. It is paid in installments: a down payment when you sign, then one payment for each milestone. No part of the price is held back to be paid at the end of the project.`,
            `{{DEPOSIT_SENTENCE}}`,
            `Each milestone is invoiced when we deliver it to you for review and it is accepted under the acceptance terms below. Each milestone invoice is due within {{NET_DAYS}} days of the invoice date. The amount of every installment, including its share of sales tax, is shown in the payment schedule, and together the installments add up to exactly the total price.`,
            `Invoices are emailed to you and posted in your customer portal, where you can pay by card or bank transfer. We may pause work on the next milestone while a milestone invoice is overdue, and we hand over the final deliverables, credentials and source files once every installment is paid.`,
        ],
    },

    acceptance: {
        heading: 'Review and acceptance of milestones',
        body: [
            `When a milestone is ready we will tell you what has been delivered and how to review it. You have five (5) business days to review it and either approve it or tell us in writing about any specific way it does not match this agreement.`,
            `If you report something that does not match this agreement, we will correct it and deliver it again for a further five (5) business day review. Requests for something new or different are changes to scope, not defects.`,
            `A milestone is accepted when you approve it, when the review period ends without a written report of a specific defect, or when you start using the deliverable in your business, whichever happens first. Minor issues that do not stop a deliverable from working do not prevent acceptance; we will fix them as part of the next milestone or the post-launch support period.`,
        ],
    },

    latePayment: {
        heading: 'Late payment',
        body: [
            `An installment not paid by its due date carries a late charge of {{LATE_FEE_PCT_V4}}% of the unpaid installment for each thirty (30) day period, or part of one, that it remains unpaid after {{GRACE_PHRASE}}, or the maximum permitted by applicable law if that is lower. Each late charge is added to the invoice it relates to, and you will be told by email when one is added.`,
            `If an installment is more than fifteen (15) days overdue we may suspend work and withhold deliverables until the account is current, without liability for any resulting delay. You remain responsible for our reasonable costs of collection, including reasonable attorneys' fees.`,
            `If a payment is reversed, charged back or returned unpaid, you are responsible for the original amount plus any fee our bank or processor charges us, and we may require a different payment method going forward.`,
        ],
    },

    hostingAndThirdParty: {
        heading: 'Hosting, domains and third-party costs',
        body: ['{{HOSTING_SENTENCE}}', '{{THIRD_PARTY_SENTENCE}}',
            `Any third-party cost that is not already included in the price above will be quoted to you before it is incurred and is never added without your approval. Third-party services carry their own terms, which apply to you as their customer.`],
    },

    postLaunchSupport: {
        heading: 'Post-launch support and maintenance',
        body: [
            `For {{SUPPORT_DAYS_WORDS}} days after the final milestone is accepted (the "support period") we will fix, at no charge, any bug or defect in the work we delivered that stops it working as described in this agreement. Report issues by email or through your customer portal; we aim to respond within two (2) business days.`,
            `The support period covers fixing what we built. It does not include new features or pages, content or design changes, training beyond the handover, software, plugin or framework updates, security monitoring, backups, uptime monitoring, hosting management, search engine work, or problems caused by changes made by you, another developer or a third-party service. Those are covered by a maintenance plan or billed at our then-current rates with your approval.`,
            `{{MAINTENANCE_SENTENCE}}`,
        ],
    },

    warrantyAndDisclaimer: {
        heading: 'Warranty and disclaimer',
        body: [
            `We warrant that we will perform the work in a professional and workmanlike manner consistent with industry standards.`,
            `Fixing defects during the support period described above is your sole and exclusive remedy for a defect in the work. It does not cover changes of mind, new requirements, problems caused by changes made by you or a third party, or failures in third-party software or services.`,
            `EXCEPT AS STATED ABOVE, ALL DELIVERABLES, SOFTWARE AND SERVICES ARE PROVIDED "AS IS" AND "AS AVAILABLE". WE DISCLAIM ALL OTHER WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT. WE DO NOT WARRANT UNINTERRUPTED OR ERROR-FREE OPERATION, SECURITY FROM EVERY THREAT, COMPATIBILITY WITH EVERY BROWSER OR DEVICE, ANY SEARCH RANKING, TRAFFIC, LEADS, SALES OR OTHER BUSINESS RESULT, OR THAT ANY DELIVERABLE MEETS LEGAL REQUIREMENTS THAT APPLY TO YOUR BUSINESS.`,
        ],
    },

    limitationOfLiability: {
        heading: 'Limitation of liability',
        emphasis: true,
        body: [
            `TO THE FULLEST EXTENT PERMITTED BY LAW, WE ARE NOT LIABLE TO YOU FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, LOST REVENUE, LOST DATA, LOST BUSINESS OPPORTUNITY, LOSS OF GOODWILL, BUSINESS INTERRUPTION, OR THE COST OF REPLACEMENT SERVICES, HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, EVEN IF WE WERE ADVISED THAT THEY WERE POSSIBLE.`,
            `OUR TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATING TO THIS AGREEMENT, COMBINED, WILL NOT EXCEED THE TOTAL AMOUNT YOU HAVE PAID US UNDER THIS AGREEMENT.`,
            `These limits reflect the price of our services and are an essential part of the bargain between us. They apply even if a limited remedy fails of its essential purpose, and they protect our members, managers, employees and contractors as well as us.`,
            `Nothing in this agreement limits or excludes liability for fraud, willful injury to a person or property, willful misconduct, gross negligence, or violation of law, or any other liability that the law of the place where you are located does not allow to be limited. Any such liability is limited only to the extent that law allows.`,
            `You are responsible for keeping your own backups of your data and content.`,
        ],
    },

    termination: {
        heading: 'Termination',
        body: [
            `Either of us may terminate this agreement on fourteen (14) days' written notice. Either of us may terminate immediately if the other materially breaches and does not cure within ten (10) days of written notice.`,
            `On termination you must pay every installment for milestones already delivered, the milestone in progress in proportion to the work completed on it, and any expenses we committed with your approval. The down payment is non-refundable once work has started, because it covers reserved capacity, discovery and planning already done. If we terminate without cause before work starts, we refund the down payment in full.`,
            `We will hand over completed, paid-for deliverables. Work that has not been paid for remains ours.`,
        ],
    },
};

// Terms specific to the kind of work. Each block is written into every
// agreement for that service, right after the scope.
const SERVICE_TERMS_V4 = {
    web_development: {
        heading: 'Terms specific to website projects',
        body: [
            `Design: the design is presented for your approval before development begins. The price includes the revision rounds stated in the scope; changes to an approved design after development has started are a change to scope.`,
            `Content: you supply final text, images, logos and other content unless the scope says we provide them. Placeholder content is replaced with yours before launch; delays in content move the timeline. You are responsible for the accuracy and legality of your content, including any claims about your products or services.`,
            `Browsers and devices: the site is built to work on the current and previous major versions of Chrome, Safari, Edge and Firefox, on desktop and on current iOS and Android phones and tablets. Older browsers are not supported unless the scope says so.`,
            `Launch: we launch the site to the hosting set out in this agreement once the final milestone is accepted and every installment is paid. You are responsible for the domain name renewal unless a maintenance plan says otherwise.`,
            `Accessibility, privacy and legal pages: we follow accessibility good practice, but we do not certify compliance with the ADA or WCAG. Privacy policies, terms of use and cookie notices are your responsibility; we can place text you supply.`,
        ],
    },
    ecommerce: {
        heading: 'Terms specific to online store projects',
        body: [
            `Platform and payments: the store runs on the platform and payment processor named in the scope. Your merchant account, processor fees, transaction fees and any platform subscription are yours, and the processor's terms apply to you directly.`,
            `Card data: payments are taken through the processor's hosted or embedded checkout, so card numbers are handled by the processor rather than stored on your site. You remain responsible for your own PCI DSS obligations as a merchant.`,
            `Products and policies: you supply product names, descriptions, prices, images, inventory, shipping rates and options. You are responsible for your prices, shipping, returns, refunds and warranty policies, for collecting and remitting sales tax on what you sell, and for complying with consumer protection law.`,
            `Imports: product imports are included up to the number of products stated in the scope. Cleaning or reformatting product data you supply is a change to scope.`,
            `Testing: we test checkout with the processor's test mode before launch. Live orders after launch are your responsibility to fulfil.`,
        ],
    },
    seo: {
        heading: 'Terms specific to search engine optimization',
        body: [
            `No guaranteed rankings: search engines decide rankings with their own changing systems, which nobody outside those companies controls. We do not promise any particular position, traffic, leads or sales, and no statement by us should be read as such a promise.`,
            `Methods: we use only methods that follow Google's published search guidelines. We will not buy links or use techniques that risk a penalty, even if asked to.`,
            `Access: you give us access to Google Search Console, Google Business Profile, analytics and your website as needed, and you keep ownership of those accounts. We may make on-page changes to titles, descriptions, headings, structured data and internal links as part of the work.`,
            `Reporting: we report on the work completed and the measurements agreed in the scope. Results take time to appear and can change after the work ends.`,
            `Ongoing work: this agreement covers the SEO work described in the scope. Continuing monthly SEO is a separate plan.`,
        ],
    },
    crm_implementation: {
        heading: 'Terms specific to CRM implementation',
        body: [
            `Configuration: we configure the CRM as described in the scope, including the pipelines, fields, users, roles and automations listed. Additional workflows, integrations or modules are a change to scope.`,
            `Data migration: if the scope includes migrating data, you supply an export in a usable format. We map and import it, but you are responsible for the accuracy of the data, for having the right to use it, and for reviewing the imported records before go-live.`,
            `Messaging and consent: if the CRM sends email or text messages for you, you are responsible for having consent from your contacts and for complying with CAN-SPAM, the Telephone Consumer Protection Act and similar laws. Sending limits and fees of the email and text providers apply.`,
            `Subscription: use of the Diamondback CRM after launch requires an active subscription under its own terms. Your data stays yours and can be exported as set out in the software terms of this agreement.`,
            `Training: the handover includes the training stated in the scope. Further training is billed at our then-current rates.`,
        ],
    },
    custom_software: {
        heading: 'Terms specific to custom software',
        body: [
            `Specification: the software is built to the specification agreed in the scope and the discovery milestone. Once a milestone's specification is approved, changes to it are a change to scope.`,
            `Source code: on payment in full you receive the source code for the work produced specifically for you, in a repository you control, together with the deployment notes needed to run it.`,
            `Open-source and third-party components: the software may use open-source libraries and third-party services, each under its own licence. We choose components with licences that permit your intended commercial use and will tell you about any that carry notable obligations.`,
            `Environments: we deploy to the staging and production environments set out in the scope. Hosting, cloud and third-party service costs are yours unless the scope says otherwise.`,
            `Testing: we test the software against the agreed specification before each milestone is delivered. You are responsible for testing it with your real data and processes during the review period.`,
        ],
    },
    integration: {
        heading: 'Terms specific to integrations and API work',
        body: [
            `Third-party systems: the integration depends on systems run by other companies. You provide working credentials and any paid access those systems require, and you are responsible for your accounts with them.`,
            `Changes by others: if a third party changes, limits or withdraws its API after the integration is accepted, updating the integration is a change to scope or covered by a maintenance plan.`,
            `Data handling: data passes between systems as described in the scope. You are responsible for having the right to move that data and for any notices your customers need about it.`,
            `Limits: usage limits, rate limits and fees set by the third party apply. We build reasonable error handling and retries but cannot guarantee another company's uptime.`,
        ],
    },
};

const SERVICE_SCOPE_INTRO_V4 = {
    web_development: 'We will design, build and launch the website described below.',
    ecommerce: 'We will design, build and launch the online store described below.',
    seo: 'We will carry out the search engine optimization work described below.',
    crm_implementation: 'We will configure and launch the CRM described below.',
    custom_software: 'We will design, build, test and deploy the software described below.',
    integration: 'We will build and deploy the integration described below.',
};

const KEY_TERMS_TEXT_V4 =
    'I understand that this agreement limits Diamondback Coding LLC\'s liability to me and disclaims warranties, ' +
    'that I must defend and cover Diamondback Coding LLC for claims arising from my content, data, messages and business, ' +
    'that the down payment is non-refundable once work starts and each milestone is invoiced as it is accepted, ' +
    'and that I am waiving my right to a jury trial (or, where a jury waiver is not allowed, agreeing to have disputes decided by a judicial referee) ' +
    'and to bring or join a class action.';

const HOSTING_OPTIONS_V4 = {
    client: {
        label: 'Client provides hosting',
        sentence: 'You provide and pay for the hosting and the domain name, and give us the access we need to launch. Any problem with your hosting account or its performance is between you and your host.',
    },
    arranged: {
        label: 'We set up hosting, billed to client',
        sentence: 'We will set up hosting and the domain name for you in an account in your name, and you pay the provider directly. {{HOSTING_COST}}',
    },
    managed: {
        label: 'Hosting through a maintenance plan',
        sentence: 'Hosting and the domain name are provided through a Diamondback Coding maintenance plan, which is a separate subscription with its own agreement. The project price does not include hosting.',
    },
    included: {
        label: 'Hosting included in this price',
        sentence: 'Hosting is included in the price of this project for the first {{HOSTING_MONTHS}} months after launch. After that it continues only under a maintenance plan or an account in your name.',
    },
    none: {
        label: 'No hosting needed',
        sentence: 'This project does not involve hosting a website or application for you.',
    },
};

module.exports = { CLAUSES_V4, SERVICE_TERMS_V4, SERVICE_SCOPE_INTRO_V4, KEY_TERMS_TEXT_V4, HOSTING_OPTIONS_V4 };
