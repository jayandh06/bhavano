"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOPIC_GUIDES = void 0;
/** Blog posts on themes the earlier batches did not cover: GST on property, home insurance, tax on
 * rental income for owners, society and RWA rules, and co-living and student housing. Appended to
 * POSTS in blogPosts.ts. Published 2026-12-17. See docs/plans/blog-topics-batch-2026-12.md.
 *
 * Same rules as the rest of the blog: the answer comes first, headings are the questions, no prices,
 * rents, rates, thresholds or percentages, no invented author (byline is the Bhavano Editorial Team).
 * The GST, insurance and rental income tax posts touch tax and financial ground: each says so in a
 * note at the top, was written from general knowledge and must be read by a qualified person before
 * it is promoted. Where a rule differs by state or society, the post says so rather than guessing. */
exports.TOPIC_GUIDES = [
    {
        slug: "gst-on-property-india",
        title: "Does GST apply when you buy or rent a property in India?",
        description: "A plain-words guide to when GST can apply to property: under-construction homes, resale, rent and maintenance, and what to ask a builder or an owner.",
        published: "2026-12-17",
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "It depends on what you are buying and its stage. GST can apply to a home bought from a builder while it is still under construction, and generally does not apply to a resale of a finished home or to land. For rent, it depends on whether the property is residential or commercial and on who is renting. Always ask for the tax treatment in writing.",
            },
            {
                type: "note",
                text: "General information, not tax or legal advice. GST rules, rates and exemptions are changed by the GST Council and differ by case. Confirm with a chartered accountant or the official GST portal before you decide.",
            },
            { type: "h2", text: "Does GST apply to an under-construction flat?" },
            {
                type: "p",
                text: "Usually yes: a flat bought from a builder before the completion certificate is issued is treated as a supply of construction service, and GST can be charged on the payments you make. The rate depends on the kind of project and changes over time, so ask the builder which rate applies and what it is based on.",
            },
            { type: "h2", text: "Does GST apply to a ready-to-move or resale home?" },
            {
                type: "p",
                text: "Generally not. A home sold after the [completion certificate](/blog/occupancy-certificate-and-completion-certificate) is issued, and a resale between two individuals, is not usually charged GST. Stamp duty and registration still apply: see [stamp duty and registration charges explained](/blog/stamp-duty-and-registration-charges-explained). This is one reason buyers compare [ready-to-move and under-construction homes](/blog/ready-to-move-vs-under-construction).",
            },
            { type: "h2", text: "What about land and plots?" },
            {
                type: "p",
                text: "Sale of plain land is generally outside GST. If a developer sells a plot together with development work, the treatment can be different, so ask what exactly the price covers. See the [plot buying checklist](/blog/buying-a-plot-checklist).",
            },
            { type: "h2", text: "Is GST charged on rent?" },
            {
                type: "ul",
                items: [
                    "Rent for a home used as a residence by an individual is generally not charged GST.",
                    "Rent for commercial property, such as an office or shop, can attract GST if the owner is registered or crosses the registration limit.",
                    "Where a registered business rents a residential property, the rules can differ again.",
                    "Ask the owner whether GST is included or added on top, and put it in the [rent agreement](/blog/rental-agreement-questions).",
                ],
            },
            { type: "h2", text: "Is GST charged on society maintenance?" },
            {
                type: "p",
                text: "It can be, depending on the size of the charge and whether the society is registered. Check the maintenance bill and ask the society office. See [society maintenance charges explained](/blog/society-maintenance-charges-explained).",
            },
            { type: "h2", text: "What should I ask a builder about GST?" },
            {
                type: "ol",
                items: [
                    "Is GST charged on this project, and at what rate?",
                    "Is it included in the quoted price or added on top?",
                    "Is it charged on each payment or on the total?",
                    "Will I get a tax invoice for every payment?",
                    "What changes if the completion certificate comes before my last payment?",
                ],
            },
            {
                type: "p",
                text: "Compare total cost, not the headline price, with the [rent vs buy calculator](/tools/rent-vs-buy-calculator), and keep every invoice with your [property documents](/blog/property-approvals-documents-checklist).",
            },
        ],
    },
    {
        slug: "home-insurance-india-explained",
        title: "Home insurance in India: what it covers and what to check",
        description: "What home insurance usually covers, what it leaves out, how it differs for owners and tenants, and the questions to ask before you buy a policy.",
        published: "2026-12-17",
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Home insurance pays for loss or damage to your home or its contents from named causes, such as fire, flood or theft, up to the amount you insure. It is optional for most owners, but a lender may ask for a policy that covers the building when you take a home loan. Tenants can usually insure only their contents.",
            },
            {
                type: "note",
                text: "General information, not financial or insurance advice. Policies differ by insurer and change over time. Read the policy wording and ask the insurer or a licensed adviser before you buy.",
            },
            { type: "h2", text: "What does home insurance usually cover?" },
            {
                type: "ul",
                items: [
                    "The structure: walls, roof, fixtures, against named risks such as fire, storm, flood or earthquake, depending on the policy.",
                    "Contents: furniture, appliances, electronics and valuables, often with limits per item.",
                    "Theft and burglary, usually with conditions such as forced entry.",
                    "Some policies add rent for alternate housing while the home is being repaired.",
                ],
            },
            { type: "h2", text: "What does it usually leave out?" },
            {
                type: "ul",
                items: [
                    "Normal wear and tear, slow leaks and poor maintenance.",
                    "Losses the policy does not name, and causes it lists as exclusions.",
                    "Items above a per-item limit unless you list them separately.",
                    "Damage when the home was left unoccupied for longer than the policy allows.",
                ],
            },
            { type: "h2", text: "Do I need it if I am a tenant?" },
            {
                type: "p",
                text: "A tenant does not own the building, so the building cover is the owner's concern. A tenant can ask about a contents policy for their own belongings. Take photos of your things at [move-in](/blog/rented-flat-move-in-checklist) so a claim has proof.",
            },
            { type: "h2", text: "Does the society's policy cover my flat?" },
            {
                type: "p",
                text: "A society may insure common areas. That does not automatically cover the inside of your flat or your belongings. Ask the society office what its policy covers and what it excludes.",
            },
            { type: "h2", text: "Is it different for a home loan?" },
            {
                type: "p",
                text: "A lender may ask for the property to be insured, and a loan-linked life or home cover may be offered at the same time. You are generally free to compare, so ask whether the bundled option is required or optional. See the [home loan process and documents](/blog/home-loan-process-and-documents-india).",
            },
            { type: "h2", text: "What should I check before buying a policy?" },
            {
                type: "ol",
                items: [
                    "What sum insured does it set for the building, and how is it worked out?",
                    "Which causes are named, and which are excluded?",
                    "What deductible or excess applies to a claim?",
                    "What documents and photos will a claim need?",
                    "How and how fast do you report a loss, and what is the insurer's claim process?",
                ],
            },
            {
                type: "p",
                text: "Keep the policy with your [property papers](/blog/property-approvals-documents-checklist) and renew before it lapses.",
            },
        ],
    },
    {
        slug: "rental-income-tax-for-property-owners-india",
        title: "Tax on rental income in India: what property owners should know",
        description: "How rent you receive is generally taxed, what owners can usually deduct, and the records worth keeping. A plain-words guide, not tax advice.",
        published: "2026-12-17",
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Rent you receive from a property you own is generally income and has to be reported in your income tax return. The income is usually counted under 'income from house property', and the law allows certain deductions from it. The details depend on your tax regime and your situation, so confirm with a chartered accountant.",
            },
            {
                type: "note",
                text: "General information, not tax or legal advice. Tax rules, deductions and thresholds change with each Budget and differ between tax regimes. Confirm with a chartered accountant or the Income Tax Department before you file.",
            },
            { type: "h2", text: "How is rent from a house taxed?" },
            {
                type: "p",
                text: "In general, the annual rent is the starting point, and the municipal taxes you paid for the year can usually be reduced from it. A standard deduction is allowed on the result under current rules, and interest on a home loan taken for the property can also be claimed within limits. What you end up with is added to your other income and taxed at your slab rate.",
            },
            { type: "h2", text: "What can an owner usually deduct?" },
            {
                type: "ul",
                items: [
                    "Municipal or property tax you actually paid during the year.",
                    "A standard deduction on the net annual value, as the law allows.",
                    "Interest on a loan for buying, building or repairing the property, within the limits that apply.",
                ],
            },
            { type: "h2", text: "What if a property is vacant or self-occupied?" },
            {
                type: "p",
                text: "Special rules apply to a self-occupied home and to a vacant one, and they can change how much loss from house property you can set off. Ask your accountant to apply them to your case.",
            },
            { type: "h2", text: "Does my tenant deduct tax on the rent?" },
            {
                type: "p",
                text: "Sometimes. Depending on who the tenant is and how much rent is paid, the tenant may have to deduct tax at source before paying you. See [TDS on rent and property purchase](/blog/tds-on-rent-and-property-purchase-india). If tax was deducted, it appears in your tax statements and can be adjusted against your total tax.",
            },
            { type: "h2", text: "Is a security deposit income?" },
            {
                type: "p",
                text: "A refundable deposit is generally not rent. If part of it is kept as rent or as a charge, that part generally is. Write the terms in the agreement. See [security deposit for rent in India](/blog/security-deposit-for-rent-in-india).",
            },
            { type: "h2", text: "What records should I keep?" },
            {
                type: "ul",
                items: [
                    "The signed [rent agreement](/blog/rent-agreement-types-india) and any renewal.",
                    "Proof of each rent payment, ideally by bank transfer.",
                    "Property tax receipts and loan interest certificates.",
                    "Repair and maintenance bills, in case your accountant asks for them.",
                    "Any tax-deduction certificates from the tenant.",
                ],
            },
            {
                type: "p",
                text: "Setting the rent? Read [how to set the right rent](/blog/how-to-set-the-right-rent-for-your-property) and [how to calculate rental yield](/blog/how-to-calculate-rental-yield). When you sell, [capital gains tax](/blog/capital-gains-tax-on-property-explained) is a separate question.",
            },
        ],
    },
    {
        slug: "society-and-rwa-rules-for-residents-india",
        title: "Society and RWA rules: what owners and tenants should know",
        description: "What a housing society or RWA can and cannot ask of residents: bylaws, maintenance, pets, parking, renovation and tenant rules, and how to raise a complaint.",
        published: "2026-12-17",
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "A housing society or resident welfare association (RWA) runs shared parts of a complex under its bylaws and the state's housing law. Residents, owners and tenants alike, must follow those rules. The exact rules differ by state and by society, so ask for a copy of the bylaws and the latest rule notice before you buy or rent.",
            },
            {
                type: "note",
                text: "General information, not legal advice. Cooperative society and apartment ownership laws differ by state, and each society sets its own rules within them. Ask the society office or a local lawyer when a rule matters to a decision.",
            },
            { type: "h2", text: "What is the difference between a society and an RWA?" },
            {
                type: "p",
                text: "A cooperative housing society or apartment owners' association is a body set up under state law, where members are the owners. An RWA is a resident group that often looks after day-to-day matters such as security, gardens and events. In some complexes one body does both. Ask who collects maintenance and who decides on rules.",
            },
            { type: "h2", text: "What rules do societies commonly have?" },
            {
                type: "ul",
                items: [
                    "Maintenance payment dates and what happens on late payment. See [society maintenance charges explained](/blog/society-maintenance-charges-explained).",
                    "Visitor entry, delivery handling and parking for residents and guests.",
                    "Rules on pets, noise, festival use of common areas and quiet hours.",
                    "Approval and working hours for interior renovation, and where debris may go.",
                    "Move-in and move-out procedure, sometimes with a deposit for lift or common-area damage.",
                    "Rules for renting out a flat, such as informing the society and giving tenant details.",
                ],
            },
            { type: "h2", text: "What can a society ask of a tenant?" },
            {
                type: "p",
                text: "Many societies ask for the rent agreement, identity proof and police verification details when a tenant moves in. See [police verification and tenant documents](/blog/police-verification-and-tenant-documents-for-landlords). Ask whether any no-objection certificate (NOC) is needed before you sign, so you do not pay a token and then get refused.",
            },
            { type: "h2", text: "Can a society stop me from renting or selling?" },
            {
                type: "p",
                text: "A society may have a transfer or NOC procedure under its bylaws, and some charge a fee. Whether a particular rule is valid depends on the state's law and the bylaws, so ask for the rule in writing and take legal advice if you disagree with it.",
            },
            { type: "h2", text: "What can I check before I buy or rent?" },
            {
                type: "ol",
                items: [
                    "Ask for a copy of the bylaws and any recent circulars.",
                    "Ask whether there are pending dues on the flat or any dispute with the society.",
                    "Ask how maintenance is billed and what it covers.",
                    "Ask about parking, pet and guest rules that matter to you.",
                    "Ask if any major repair or special levy is planned.",
                ],
            },
            { type: "h2", text: "What if I have a complaint?" },
            {
                type: "p",
                text: "Raise it in writing with the managing committee first and keep a copy. If it is not resolved, the state's housing or cooperative authority or a consumer forum may be the next step, depending on the issue. Keep records of dates, bills and messages. See the [flat viewing checklist](/blog/flat-viewing-checklist) and [rented flat move-in checklist](/blog/rented-flat-move-in-checklist) for what to check at the start.",
            },
        ],
    },
    {
        slug: "co-living-and-student-housing-checklist-india",
        title: "Co-living and student housing in India: what to check before you move in",
        description: "How co-living spaces and student housing differ from a PG or a flat, and a checklist of the agreement, rules, safety and exit terms to check before you pay.",
        published: "2026-12-17",
        format: "Checklist",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Co-living and student housing give you a furnished bed or room in a shared home with services included, usually on a shorter, simpler agreement than a flat. Read the agreement and the house rules, ask what the monthly amount covers, and check safety, the deposit and the exit terms before you pay anything.",
            },
            { type: "h2", text: "How is co-living different from a PG?" },
            {
                type: "p",
                text: "The line is blurry and the names are used loosely. Co-living is often run by a company, with a printed agreement, an app for requests and shared lounges, while a PG is often run by an individual owner. Student housing may be a hostel run by a college or a private block aimed at students. Compare them in [PG vs co-living vs renting a flat](/blog/pg-vs-co-living-vs-renting-a-flat).",
            },
            { type: "h2", text: "What should be in the agreement?" },
            {
                type: "ul",
                items: [
                    "The names of the operator and owner, and the address of the property.",
                    "The room and bed you are getting, and what happens if they move you.",
                    "What the monthly amount includes: food, electricity, Wi-Fi, cleaning, laundry.",
                    "The deposit, when it is returned and what can be deducted.",
                    "The notice period and what happens if you leave early.",
                    "Any lock-in period and what it costs to break it.",
                ],
            },
            { type: "h2", text: "What rules should I ask about?" },
            {
                type: "ul",
                items: [
                    "Visitor, curfew and guest policy, which may differ for different residents.",
                    "Cooking, food timings and the kitchen, if any.",
                    "Noise, shared-room etiquette and quiet hours for study.",
                    "Rules on appliances in the room and on changing the room.",
                    "How complaints and maintenance requests are handled, and how fast.",
                ],
            },
            { type: "h2", text: "What safety checks matter?" },
            {
                type: "ul",
                items: [
                    "A working fire exit, extinguishers and clear stairs.",
                    "Secure doors and locks for your room and cupboard.",
                    "A manned entry or visitor log, and cameras in common areas only.",
                    "Clean drinking water, kitchen hygiene and clean bathrooms.",
                    "For women's housing, see the [women's PG checklist](/blog/womens-pg-checklist).",
                ],
            },
            { type: "h2", text: "What should students and parents ask?" },
            {
                type: "ol",
                items: [
                    "How far is it from the college or office and how do you get there at night?",
                    "Is the place registered with the college, if the college requires it?",
                    "Who is the contact for emergencies, and are they reachable at night?",
                    "What does the operator do if the course or placement ends early?",
                    "Can you speak to a current resident before you pay?",
                ],
            },
            { type: "h2", text: "What documents will I be asked for?" },
            {
                type: "p",
                text: "Expect identity proof, a photo, your college or employer letter and a guardian's contact. Keep copies of everything you submit and everything you sign. Never pay the full amount before you have seen the room and the agreement; see [verifying an owner before paying a token](/blog/verify-property-owner-before-paying-token).",
            },
            {
                type: "p",
                text: "Start your search in [PG listings](/pg), or read the [PG hunting checklist](/blog/pg-hunting-checklist) and [moving to a new city](/moving-to-a-new-city). Check the place yourself: Bhavano does not inspect properties, see [what we check](/trust).",
            },
        ],
    },
];
