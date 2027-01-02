"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OWNERSHIP_GUIDES = void 0;
/** Blog posts on owning, buying resale and ending a rental: loan prepayment and balance transfer, property
 * tax, joint ownership, encumbrance certificates, agreement to sell vs sale deed, resale flats, selling with a
 * loan running, and notice period and lock-in. Appended to POSTS in blogPosts.ts. Published 2027-01-02.
 * See docs/plans/blog-topics-batch-2027-01.md for what was checked and what still needs a qualified reader.
 *
 * Same rules as the rest of the blog: the answer comes first, headings are the questions, no prices, rents,
 * rates, thresholds or percentages, no invented author (byline is the Bhavano Editorial Team). Where a rule
 * differs by state, city or lender, the post says so rather than guessing. */
exports.OWNERSHIP_GUIDES = [
    {
        slug: "encumbrance-certificate-explained-india",
        title: "Encumbrance certificate (EC) in India: how to get one and how to read it",
        description: "What an encumbrance certificate shows, what it misses, how to apply for one, and how to read each entry before you buy a flat, house or plot.",
        published: "2027-01-02",
        format: "Guide",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "An encumbrance certificate, or EC, lists the transactions registered against a property during the period you ask for: sales, gifts, registered mortgages, releases and similar. Buyers and banks use it to see who has dealt with the property and whether a registered loan is still open. It covers registered records only, so a clean EC is a good sign, not proof that the title is clear.",
            },
            {
                type: "note",
                text: "General information, not legal advice. The name of the document, the form numbers and the way to apply differ by state. Have a property lawyer read the EC along with the title papers.",
            },
            { type: "h2", text: "How do I get an encumbrance certificate?" },
            {
                type: "ol",
                items: [
                    "Find the sub-registrar's office that covers the property. It is named on the earlier sale deed.",
                    "Collect the property details exactly as the deed gives them: survey or door number, extent, boundaries, and the earlier document number and year.",
                    "Apply on your state registration department's website if it offers the service, or at the sub-registrar's office.",
                    "Choose the search period. Ask your lawyer or bank how many years they want, and go back further rather than less.",
                    "Pay the fee, then download or collect the certificate. If you need it for a loan or a sale, ask for the signed copy, not only the on-screen view.",
                ],
            },
            { type: "h2", text: "What is a nil encumbrance certificate?" },
            {
                type: "p",
                text: "It means no registered transaction was found for that property in that period. In states such as Karnataka and Tamil Nadu, Form 15 is the version that lists entries and Form 16 is the nil version. Nil applies only to the years searched: a mortgage registered before the start date will not appear, even if it was never closed.",
            },
            { type: "h2", text: "How do I read the entries?" },
            {
                type: "ul",
                items: [
                    "Property description: does it match the sale deed, including the number, extent and boundaries?",
                    "Nature of document: sale, gift, partition, mortgage, release, lease or agreement.",
                    "Parties: who gave and who received. Each seller should be the buyer, or the heir, in an earlier entry.",
                    "Date and document number: use these to ask for a certified copy of any deed you have not seen.",
                    "Mortgages: every mortgage should have a later release. If there is none, ask the seller for the lender's closure letter and have the release registered.",
                ],
            },
            { type: "h2", text: "What does an EC not show?" },
            {
                type: "ul",
                items: [
                    "Unregistered agreements and family arrangements.",
                    "Some loans taken by depositing the title deeds with a lender, where the state does not require that to be registered.",
                    "Most court cases, and claims by heirs who have not registered anything.",
                    "Unpaid property tax, electricity, water or society dues.",
                    "Whether the building follows its approved plan.",
                ],
            },
            {
                type: "p",
                text: "That is why seeing the original title deeds matters. If the seller can only show copies, ask where the originals are and why. A full check is described in [how to check that a property title is clear](/blog/how-to-check-property-title-is-clear).",
            },
            { type: "h2", text: "What if the EC has a mistake or a missing entry?" },
            {
                type: "p",
                text: "First check that the search used the right property details, because an old survey number or a different spelling can hide entries. If the record itself is wrong, the owner should ask the sub-registrar's office how to correct it. Settle this before you pay more than a small token.",
            },
            { type: "h2", text: "When should I ask for it?" },
            {
                type: "p",
                text: "Ask before you sign the [agreement to sell](/blog/agreement-to-sell-vs-sale-deed-india), and take a fresh one just before registration so that nothing new has been registered in between. Once you have bought and the sale is recorded, take another and check that your own purchase appears. Keep it with your [property documents](/blog/property-approvals-documents-checklist).",
            },
        ],
    },
    {
        slug: "agreement-to-sell-vs-sale-deed-india",
        title: "Agreement to sell vs sale deed: what each one does when you buy property",
        description: "An agreement to sell is a promise; a registered sale deed transfers ownership. What each should contain, when you sign them, and the mistakes to avoid.",
        published: "2027-01-02",
        format: "Explainer",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "An agreement to sell is a promise to transfer a property later, on agreed terms. A sale deed is the document that transfers it. You become the owner when the sale deed is signed, stamped and registered, not when you sign the agreement, pay the money or get the keys.",
            },
            {
                type: "note",
                text: "General information, not legal advice. Stamp duty, registration rules and standard clauses differ by state. Ask a property lawyer to draft or read both documents before you sign.",
            },
            { type: "h2", text: "What is the difference in practice?" },
            {
                type: "ul",
                items: [
                    "Timing: the agreement comes first, often with the advance. The sale deed comes at the end, with the balance payment.",
                    "Effect: the agreement lets you hold the other side to the deal. The registered sale deed makes you the owner.",
                    "If something goes wrong: under an agreement you may have to ask a court to enforce the promise or return your money. After a registered sale deed, ownership has already passed.",
                    "Content: the agreement is about conditions and dates. The deed is about the transfer itself.",
                ],
            },
            { type: "h2", text: "Can I skip the sale deed if I have possession or a power of attorney?" },
            {
                type: "p",
                text: "No. The Supreme Court has said repeatedly that an agreement to sell, a general power of attorney or a will does not by itself transfer ownership of property in a sale. If a seller offers only these papers, or says registration can wait, treat it as a serious warning. A power of attorney can let someone sign on the owner's behalf, but the sale still needs a registered deed.",
            },
            { type: "h2", text: "What should an agreement to sell contain?" },
            {
                type: "ul",
                items: [
                    "Full names and identity details of every owner and every buyer.",
                    "The exact property: number, area, floor, boundaries, parking and share of land, matching the title deed.",
                    "The total price, the advance paid, how it was paid, and the dates for the rest.",
                    "The date by which the sale deed will be registered.",
                    "The seller's statement that the title is clear, with any loan named and a plan to close it.",
                    "Who pays stamp duty, society transfer charges and dues up to the handover date.",
                    "What happens if either side backs out, and what happens if your home loan is refused.",
                    "What stays in the property: fittings, appliances, furniture.",
                ],
            },
            { type: "h2", text: "Does an agreement to sell have to be registered?" },
            {
                type: "p",
                text: "It depends on the state and on the deal, for example whether possession is handed over under the agreement. For a flat in a RERA project, a builder cannot take more than a limited advance without a registered agreement for sale. Registering costs something, but it puts your claim on public record, so ask your lawyer even where it looks optional. See [RERA explained](/blog/rera-explained-for-home-buyers).",
            },
            { type: "h2", text: "What should I check in the sale deed?" },
            {
                type: "ol",
                items: [
                    "Every name is spelled as it is on the identity documents.",
                    "The property description matches the earlier deed and the [encumbrance certificate](/blog/encumbrance-certificate-explained-india).",
                    "The price and the payment details are true and complete.",
                    "All owners are signing, or someone holding a valid registered authority is.",
                    "The seller confirms that the property is free of loans, disputes and dues.",
                    "The list of original documents handed to you is attached.",
                ],
            },
            { type: "h2", text: "What comes after the sale deed?" },
            {
                type: "p",
                text: "Collect the registered original, then apply for [mutation](/blog/property-mutation-after-buying-india) so that the local records carry your name. The full sequence, including the visit to the sub-registrar, is in [property registration step by step](/blog/property-registration-process-india). For the cost side, read about [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained).",
            },
        ],
    },
    {
        slug: "resale-flat-buying-checklist-india",
        title: "Buying a resale flat in India: the checks to make before you pay",
        description: "A resale flat checklist: the seller's papers, society dues and transfer rules, the building's condition, existing loans, and the order to do it all in.",
        published: "2027-01-02",
        format: "Checklist",
        readingMinutes: 7,
        body: [
            {
                type: "p",
                text: "With a resale flat you can see exactly what you are buying, but you also take on its history. Check four things before you pay anything large: that the seller owns it and can sell it, that no loan or dues come with it, that the society will accept the transfer, and that the building is in a condition you can live with.",
            },
            { type: "h2", text: "Which papers should the seller show?" },
            {
                type: "ul",
                items: [
                    "The registered sale deed in the seller's name, and the earlier deeds back to the builder.",
                    "An [encumbrance certificate](/blog/encumbrance-certificate-explained-india) for as far back as your lawyer asks.",
                    "The approved plan and the [occupancy certificate](/blog/occupancy-certificate-and-completion-certificate) for the building.",
                    "The latest property tax receipt and the municipal record in the seller's name.",
                    "The share certificate or membership papers, where the society issues them.",
                    "Identity proof for every owner. If one of them has died, ask for the papers that show who inherited the share.",
                ],
            },
            { type: "h2", text: "What should I ask the society?" },
            {
                type: "ul",
                items: [
                    "Are there unpaid maintenance charges, or a dispute with this flat?",
                    "What does the society need for a transfer: a form, a no-objection letter, a fee?",
                    "Is a large repair, repaint or lift replacement planned, and will owners be asked to pay extra?",
                    "Is the parking space part of this flat's papers, or only allotted by the society?",
                    "Is redevelopment being discussed?",
                    "Are there rules on pets, tenants or interior work that affect you?",
                ],
            },
            {
                type: "p",
                text: "Get the dues position in writing. See [society and RWA rules](/blog/society-and-rwa-rules-for-residents-india) and [what maintenance charges cover](/blog/society-maintenance-charges-explained).",
            },
            { type: "h2", text: "What should I look at in the flat?" },
            {
                type: "ul",
                items: [
                    "Damp patches, fresh paint in one spot, and stains on the ceiling below another bathroom.",
                    "Cracks, loose tiles, and doors or windows that no longer close.",
                    "Water pressure and supply hours, and the age of the pipes and wiring.",
                    "Balconies that have been closed in or walls that have been moved. Ask for the permission.",
                    "Lifts, stairs, terrace, water tank and generator, because you will share the cost of them.",
                    "Noise, light and parking at the time of day you will be at home.",
                ],
            },
            {
                type: "p",
                text: "Go twice, at different times, and take the [flat viewing checklist](/blog/flat-viewing-checklist) with you.",
            },
            { type: "h2", text: "How do I judge the price of an older flat?" },
            {
                type: "p",
                text: "Compare it with recent sales in the same building first, then nearby. Compare [carpet area](/blog/carpet-built-up-super-built-up-area), not the larger advertised figure. Then add what you will spend: repairs, transfer charges, stamp duty and registration. A cheaper flat that needs new plumbing and wiring may not be cheaper.",
            },
            { type: "h2", text: "Can I get a home loan for a resale flat?" },
            {
                type: "p",
                text: "Usually yes, but the lender will do its own legal and technical check, and the age of the building can affect how much it lends and for how long. Speak to the lender before you sign, and write into the agreement what happens to your advance if the loan is refused. See [the home loan process](/blog/home-loan-process-and-documents-india).",
            },
            { type: "h2", text: "In what order should I do all this?" },
            {
                type: "ol",
                items: [
                    "View the flat and talk to a neighbour and the society office.",
                    "[Verify the owner](/blog/verify-property-owner-before-paying-token) before you pay a token.",
                    "Give copies of the papers to your lawyer and your lender.",
                    "Sign an [agreement to sell](/blog/agreement-to-sell-vs-sale-deed-india) with dates and conditions.",
                    "Have any existing loan closed and the original papers released.",
                    "Ask about [tax to be deducted on the purchase](/blog/tds-on-rent-and-property-purchase-india), which is the buyer's job.",
                    "Register the sale deed, take the keys, and transfer the society, tax and utility records.",
                ],
            },
            {
                type: "p",
                text: "You can look through [flats for sale](/buy/apartment) on Bhavano and message the person who posted the ad to ask for these papers before you visit.",
            },
        ],
    },
    {
        slug: "sell-a-flat-with-a-home-loan-india",
        title: "Can you sell a flat or house that still has a home loan on it?",
        description: "Yes, if the loan is closed as part of the sale. How the foreclosure letter, the buyer's payment and the release of papers fit together, step by step.",
        published: "2027-01-02",
        format: "Guide",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "Yes. You can sell a home with a running loan, but the loan has to be closed as part of the sale, because the lender holds your original papers and has a claim on the property. In most sales the buyer's money, or the buyer's bank, pays off your loan first and you receive the rest.",
            },
            {
                type: "note",
                text: "General information, not legal or financial advice. Each lender has its own process and timing. Ask yours for the steps in writing before you accept an advance.",
            },
            { type: "h2", text: "What should I ask my lender first?" },
            {
                type: "ul",
                items: [
                    "A statement of the amount needed to close the loan, often called a foreclosure letter, and the date it is valid until.",
                    "A list of the original documents it holds.",
                    "Whether any charge applies for closing early. See [prepayment and balance transfer](/blog/home-loan-prepayment-and-balance-transfer-india).",
                    "How long it takes to return the papers and where you collect them.",
                    "How it handles a sale where the buyer is also taking a loan.",
                ],
            },
            { type: "h2", text: "What are the usual ways to do it?" },
            {
                type: "ol",
                items: [
                    "You close the loan yourself before the sale, from savings, and sell with the papers in hand. This is the simplest for a buyer to trust.",
                    "The buyer pays an advance that goes straight to your loan account. The papers are released, and the balance is paid at registration.",
                    "The buyer's bank pays your bank directly, collects the papers from it, and pays you what is left.",
                ],
            },
            { type: "h2", text: "How do I reassure a buyer?" },
            {
                type: "p",
                text: "Say in your ad or your first call that there is a loan. Buyers will find it in the papers anyway, and hearing it late makes them doubt everything else. Show the closure statement, offer a meeting or call with the lender, and write into the [agreement to sell](/blog/agreement-to-sell-vs-sale-deed-india) that the buyer's payment goes to the loan account and what happens if the papers are delayed.",
            },
            { type: "h2", text: "What must I collect after the loan is closed?" },
            {
                type: "ul",
                items: [
                    "All the original title papers, checked against the lender's list.",
                    "A no-dues or closure letter.",
                    "Removal of the lender's charge from any registry, and a registered release where the mortgage was registered.",
                    "A fresh [encumbrance certificate](/blog/encumbrance-certificate-explained-india), so that the buyer can see that the mortgage is closed.",
                    "An updated credit report later, to confirm that the loan shows as closed.",
                ],
            },
            {
                type: "p",
                text: "The Reserve Bank of India requires lenders to release property papers and remove their charge within a set period after full repayment, and to compensate borrowers for delays that are the lender's fault. Ask for the expected date when you make the final payment.",
            },
            { type: "h2", text: "I am the buyer. What should I watch for?" },
            {
                type: "ul",
                items: [
                    "Pay the loan account directly, not the seller, for the part that closes the loan.",
                    "Get the closure figure from the lender, not only from the seller.",
                    "Ask whether the same property secures any other loan, such as a top-up.",
                    "Do not register the sale or pay the balance until the papers are released, or until your bank has a written arrangement to collect them.",
                ],
            },
            { type: "h2", text: "Does selling early affect my tax?" },
            {
                type: "p",
                text: "It can. Selling soon after buying may change how your gain is taxed and may undo some deductions you claimed on the loan. Read [capital gains tax on property](/blog/capital-gains-tax-on-property-explained) and ask a chartered accountant before you fix a date. When you are ready, here is [how to sell your property online](/blog/how-to-sell-your-house-or-flat-online), and you can [post your ad on Bhavano](/post).",
            },
        ],
    },
    {
        slug: "home-loan-prepayment-and-balance-transfer-india",
        title: "Home loan prepayment or balance transfer: which one helps you more?",
        description: "How prepaying a home loan and moving it to another lender work, when each makes sense, what they can cost, and the questions to ask your bank.",
        published: "2027-01-02",
        format: "Guide",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "Prepayment means paying extra to reduce what you owe. A balance transfer means moving the loan to another lender for better terms. Prepay if you have spare money after keeping an emergency fund. Consider a transfer if your rate is clearly higher than what new borrowers get and your lender will not reduce it. Both help most early in the loan, when a larger part of each EMI is interest.",
            },
            {
                type: "note",
                text: "General information, not financial advice. Rates, fees and rules change and differ by lender. Get the figures in writing and compare them for your own loan.",
            },
            { type: "h2", text: "Should I reduce the EMI or the tenure after a part payment?" },
            {
                type: "ul",
                items: [
                    "Shorter tenure, same EMI: you usually save more interest in total, because the loan ends sooner.",
                    "Lower EMI, same tenure: your monthly budget gets easier, but you save less interest.",
                    "Tell the lender which one you want in writing, then check the new schedule. Do not assume.",
                ],
            },
            {
                type: "p",
                text: "You can try both with the [EMI calculator](/tools/emi-calculator). If the terms are new to you, start with [how a home loan EMI works](/blog/home-loan-emi-explained).",
            },
            { type: "h2", text: "Is there a penalty for prepaying a home loan?" },
            {
                type: "p",
                text: "Under Reserve Bank of India rules, lenders it regulates cannot charge individuals for prepaying a floating-rate loan taken for a non-business purpose, which covers a typical home loan. A fixed-rate loan can carry a charge. If your loan is part fixed and part floating, what matters is usually which phase you are in when you pay. Check your sanction letter and ask the lender.",
            },
            { type: "h2", text: "When is it better not to prepay?" },
            {
                type: "ul",
                items: [
                    "You would have no emergency money left afterwards.",
                    "You have costlier debt, such as a credit card balance or a personal loan. Clear that first.",
                    "You need the money soon for something you would otherwise borrow for.",
                    "You claim tax deductions on the loan and have not checked how a lower balance changes them. Ask an accountant.",
                ],
            },
            { type: "h2", text: "How does a balance transfer work?" },
            {
                type: "ol",
                items: [
                    "Ask your present lender for a lower rate first. Many will change it for a fee, which is less work than moving.",
                    "Get offers from other lenders and compare the total cost, not only the rate.",
                    "Ask your present lender for a closure statement, a list of the documents it holds and your repayment record.",
                    "Apply to the new lender, which checks your income, credit record and property papers again.",
                    "The new lender pays off the old one, collects the papers and starts a new schedule.",
                    "Confirm that the old loan is closed and that the old lender's charge has been removed.",
                ],
            },
            { type: "h2", text: "What does a transfer cost?" },
            {
                type: "ul",
                items: [
                    "A processing fee at the new lender, and legal and valuation charges.",
                    "Stamp duty or registration on the new mortgage, depending on the state.",
                    "Insurance that you may be asked to buy again. Ask whether it is optional.",
                    "A longer tenure, if the new loan resets it. A lower EMI over more years can cost more in total.",
                ],
            },
            { type: "h2", text: "What should I ask before I decide?" },
            {
                type: "ol",
                items: [
                    "How much interest is left on my present schedule, and how much on the new one?",
                    "What are all the one-time costs, and how many months will it take to recover them?",
                    "Is the new rate floating, what is it linked to, and how often does it change?",
                    "Is the offered rate only for the first few years?",
                    "Am I likely to sell or close the loan before I recover the costs?",
                ],
            },
            {
                type: "p",
                text: "If you plan to sell soon, a transfer rarely pays back its costs. Read [selling a home with a loan on it](/blog/sell-a-flat-with-a-home-loan-india) instead.",
            },
        ],
    },
    {
        slug: "joint-ownership-and-co-borrowers-india",
        title: "Buying a home jointly in India: co-owner, co-borrower and what each means",
        description: "A co-owner owns a share; a co-borrower owes the loan. How joint buying works for couples, siblings and parents, and what to put in writing first.",
        published: "2027-01-02",
        format: "Explainer",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "A co-owner is named on the sale deed and owns a share of the property. A co-borrower is named on the loan and is responsible for repaying it. They are not the same thing: you can owe the whole loan and own nothing, or own a share and owe nothing. Decide both on purpose, before the deed and the loan are signed.",
            },
            {
                type: "note",
                text: "General information, not legal, tax or financial advice. Inheritance depends on personal law and on any will, and lenders have their own rules. Ask a lawyer and a chartered accountant about your case.",
            },
            { type: "h2", text: "Why do people buy jointly?" },
            {
                type: "ul",
                items: [
                    "Two incomes can support a larger loan than one. Check yours with the [loan eligibility calculator](/tools/home-loan-eligibility-calculator).",
                    "Both people's contribution is on record.",
                    "Each co-owner who is also repaying the loan may be able to claim tax benefits for their part, if the tax rules they use allow it.",
                    "Some states and lenders offer better terms when a woman is an owner. Ask what applies where you are buying.",
                ],
            },
            { type: "h2", text: "How should we decide the shares?" },
            {
                type: "p",
                text: "The simplest way is to match the shares to what each person pays, and to state them in the sale deed. If the deed is silent, people may later argue about whether the shares were equal. Keep proof of each payment, and pay from your own account.",
            },
            { type: "h2", text: "What happens to a share when a co-owner dies?" },
            {
                type: "p",
                text: "Do not assume that it goes to the other owner. In most cases in India a person's share passes under their will or, without one, to their legal heirs. A couple buying together should each make a will. A nominee in the society's records is generally someone the society can deal with, and is not automatically the owner of the share.",
            },
            { type: "h2", text: "What does a co-borrower take on?" },
            {
                type: "ul",
                items: [
                    "The lender can ask either borrower for the full EMI, not only half.",
                    "A missed payment can hurt the credit record of both.",
                    "The loan counts against each person when they apply for another one.",
                    "Separation or a family dispute does not change the loan. The lender has to agree to release anyone.",
                ],
            },
            { type: "h2", text: "Can one co-owner sell without the other?" },
            {
                type: "p",
                text: "A co-owner can generally deal only with their own share. To sell the whole property, every owner has to sign the sale deed or give someone a valid authority to sign. In practice few buyers or banks will take a part share, so agree on an exit before you buy. If you are the buyer, make sure that every name on the title deed is also on your [agreement to sell](/blog/agreement-to-sell-vs-sale-deed-india).",
            },
            { type: "h2", text: "What should we write down before buying?" },
            {
                type: "ol",
                items: [
                    "Who pays the down payment, and how much of it.",
                    "Who pays the EMI, the maintenance and the repairs, and from which account.",
                    "Each person's share in the property.",
                    "Who will live there, or how the rent will be split.",
                    "What happens if one person wants to leave, loses their income or wants to sell.",
                    "How the price will be fixed if one buys out the other.",
                ],
            },
            {
                type: "p",
                text: "Siblings and friends need this note even more than couples do. Then follow the usual steps: [the home loan process](/blog/home-loan-process-and-documents-india), [title checks](/blog/how-to-check-property-title-is-clear) and [registration](/blog/property-registration-process-india).",
            },
        ],
    },
    {
        slug: "property-tax-india-explained",
        title: "Property tax in India: who pays it, how it is worked out and how to pay",
        description: "Property tax is a yearly local tax on homes, shops and some land. Who pays it, what decides the amount, and what to check when you buy, sell or rent.",
        published: "2027-01-02",
        format: "Explainer",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Property tax is a regular tax that the owner of a building, and in some places of land, pays to the local body: the municipal corporation, municipality or panchayat. Each local body sets its own method, rates, due dates and rebates, so two similar homes in different cities can have very different bills. It is separate from income tax on rent and from stamp duty.",
            },
            {
                type: "note",
                text: "General information, not tax advice. Check the amount, due date and any rebate on your own local body's website or at its office.",
            },
            { type: "h2", text: "How is property tax worked out?" },
            {
                type: "p",
                text: "Most cities use one of three ideas: the rent the property could fetch in a year, its value according to official rates, or its area multiplied by a rate for the locality. These details then change the amount:",
            },
            {
                type: "ul",
                items: [
                    "The locality or zone.",
                    "The built-up area and the number of floors.",
                    "The use: living in it, renting it out, or running a shop or office.",
                    "The type and age of the building.",
                    "Any exemption or rebate the local body gives.",
                ],
            },
            { type: "h2", text: "Who pays, the owner or the tenant?" },
            {
                type: "p",
                text: "The owner is normally responsible to the local body. A rent agreement can say that the tenant bears the cost, which is more common for shops and offices. If the agreement says nothing, ask before you sign. See [questions to ask about a rental agreement](/blog/rental-agreement-questions).",
            },
            { type: "h2", text: "How do I pay it?" },
            {
                type: "ol",
                items: [
                    "Find the property's assessment or identification number on an old receipt, or ask the local office.",
                    "Open the local body's official website and look up the property with that number.",
                    "Check the owner's name, area and use before you pay. Mistakes here carry on from year to year.",
                    "Pay online or at the office, and save the receipt.",
                    "If the details are wrong, apply for a correction and keep the acknowledgement.",
                ],
            },
            { type: "h2", text: "What if it is not paid?" },
            {
                type: "p",
                text: "Interest or penalties are usually added, and the local body can take steps to recover the money from the property. Old dues also slow down a sale, because a buyer and their bank will ask for receipts.",
            },
            { type: "h2", text: "Does a property tax receipt prove ownership?" },
            {
                type: "p",
                text: "No. It shows who is recorded as paying the tax. It supports the other papers but does not replace a registered sale deed and a clear chain of title. See [how to check a title](/blog/how-to-check-property-title-is-clear).",
            },
            { type: "h2", text: "What should I do when I buy or sell?" },
            {
                type: "ul",
                items: [
                    "Buyer: ask for recent receipts and check on the official website that nothing is due.",
                    "Buyer: after registration, apply for [mutation](/blog/property-mutation-after-buying-india) so that the bill comes in your name.",
                    "Seller: clear the dues up to the handover date and give copies of the receipts.",
                    "Both: write in the agreement who pays for the part of the year around the sale.",
                ],
            },
            {
                type: "p",
                text: "If you rent the property out, tax you have paid to the local body can matter for your income tax too. Read [tax on rental income](/blog/rental-income-tax-for-property-owners-india) and keep every receipt.",
            },
        ],
    },
    {
        slug: "notice-period-and-lock-in-rent-agreement-india",
        title: "Notice period and lock-in: how to leave a rented home without losing your deposit",
        description: "What notice period and lock-in mean in an Indian rent agreement, what happens if you leave early, and how tenants and owners can end a tenancy cleanly.",
        published: "2027-01-02",
        format: "Guide",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "The notice period is how far ahead you must say that you are leaving. The lock-in is a minimum time during which one or both sides agreed not to end the tenancy. To leave cleanly, read both clauses, give notice in writing, keep paying rent until your last day, and do a joint inspection before you return the keys.",
            },
            {
                type: "note",
                text: "General information, not legal advice. Your signed agreement and your state's rent law decide what applies. Get advice if there is a dispute or a large sum involved.",
            },
            { type: "h2", text: "Can I leave during the lock-in period?" },
            {
                type: "p",
                text: "You can move out, but the agreement may make you pay for it, for example some or all of the rent for the rest of the lock-in. Whether the full amount can be recovered depends on the wording and on the facts. Talk to the owner early: many will agree to a smaller amount, or to none, if you help to find a replacement tenant. Put whatever you agree in writing.",
            },
            { type: "h2", text: "Does the lock-in bind the owner too?" },
            {
                type: "p",
                text: "Only if the agreement says so. Some clauses bind the tenant alone. Before you sign, ask for the lock-in and the notice period to apply equally to both sides. See [questions to ask before you sign](/blog/rental-agreement-questions).",
            },
            { type: "h2", text: "How do I give notice properly?" },
            {
                type: "ol",
                items: [
                    "Check the agreement for the length of notice and how it must be sent.",
                    "Write a short message with the date, the address and your last day.",
                    "Send it by email or a messaging app as well as by any method the agreement names, and ask for a reply.",
                    "Keep the reply. A phone call alone is hard to prove later.",
                    "Agree on times when the owner can show the home to others.",
                ],
            },
            { type: "h2", text: "Can I use the deposit as my last month's rent?" },
            {
                type: "p",
                text: "Only if the owner agrees. The deposit is there to cover damage and unpaid bills, so stopping the rent without asking often starts the dispute you wanted to avoid. If you are worried about getting it back, suggest in writing that part of it be set against the rent. Read [how security deposits work](/blog/security-deposit-for-rent-in-india).",
            },
            { type: "h2", text: "What should I do before I hand over the keys?" },
            {
                type: "ul",
                items: [
                    "Pay the electricity, water, gas, internet and society bills up to your last day, and keep the receipts.",
                    "Take dated photos and meter readings, and compare them with your [move-in record](/blog/rented-flat-move-in-checklist).",
                    "Repair what you damaged. Normal wear from living there is different from damage.",
                    "Walk through the home with the owner and write down any deduction and the reason for it.",
                    "Agree on the date and method for returning the deposit.",
                    "Return every key and card, and get a message that confirms it.",
                    "Change your address with your bank, your employer and delivery services.",
                ],
            },
            { type: "h2", text: "I am the owner. How do I end a tenancy fairly?" },
            {
                type: "ul",
                items: [
                    "Give the notice that the agreement requires, in writing, with a clear last date.",
                    "Do not cut the water or power or change the locks. That can put you on the wrong side of the law even if the tenant owes rent.",
                    "Inspect together, show bills for any deduction, and return the rest when you said you would.",
                    "If the tenant will not leave, speak to a lawyer about the process in your state.",
                    "Put the next ad up during the notice period so that the home is not empty for long. Here is [how to find a reliable tenant](/blog/how-to-find-reliable-tenants).",
                ],
            },
            { type: "h2", text: "How can I avoid this next time?" },
            {
                type: "p",
                text: "Ask for a short lock-in or none, equal notice on both sides, and a written date for returning the deposit. The type of agreement matters too: see [11-month, leave and license, or lease](/blog/rent-agreement-types-india). When you start looking again, browse [flats for rent](/rent-lease/apartment), or [post your home for rent](/post) if you are the owner.",
            },
        ],
    },
];
