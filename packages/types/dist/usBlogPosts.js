"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.US_POSTS = void 0;
exports.postsFor = postsFor;
exports.newestFirst = newestFirst;
/** The US website's blog. Same shape and rules as the India posts in blogPosts.ts: general advice in plain words, no prices or statistics,
 * no legal or financial advice, and a byline only for a real person. Two more for the US:
 *  - Fair Housing: never say who a home or neighborhood suits, and never describe people.
 *  - Claim nothing the US product does not do (it does not check or verify listings, see UsTrust.tsx).
 * Federal rules named here were checked against official or official-citing sources on 2026-12-01; the sources are listed in
 * docs/plans/us-blog.md. Re-check them when a post is revised. Written in US spelling. */
const blogPosts_1 = require("./blogPosts");
const PUBLISHED = "2026-12-01";
const FSBO_PUBLISHED = "2026-12-08";
const LANDLORD_PUBLISHED = "2026-12-08";
const NOT_ADVICE = "General information, not legal or financial advice. Rules differ by state and city, so check the ones where the property is.";
exports.US_POSTS = [
    {
        slug: "rental-listing-scams-how-to-spot-them",
        title: "Rental listing scams: how to spot them before you pay",
        description: "The warning signs of a fake rental listing, how to check who you are dealing with, and what to do if you have already sent money.",
        published: PUBLISHED,
        format: "Safety",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "A fake rental listing often looks like a good one. Scammers copy real photos and real addresses, put in their own contact details, and push you to pay before you can check.",
            },
            { type: "h2", text: "Warning signs" },
            {
                type: "ul",
                items: [
                    "You are asked to pay by wire transfer, gift card or cryptocurrency. Money sent these ways is very hard to get back.",
                    "You are asked for a deposit, application fee or first month's rent before you have seen the home or signed a lease.",
                    "The person says they are away and cannot show the home, but can mail you the keys after you pay.",
                    "The rent is far lower than similar homes nearby.",
                    "You are pressed to decide today because other people are waiting.",
                ],
            },
            { type: "h2", text: "Check before you pay" },
            {
                type: "ol",
                items: [
                    "See the home in person, or have someone you trust see it.",
                    "Search the address. The same home listed elsewhere with a different contact or rent is a reason to stop.",
                    "If a property manager is named, find the company's own website yourself and call the number published there.",
                    "Look up the owner in the county's property records and ask how the person you are talking to is connected to the owner.",
                    "Read the whole lease, with the names, address, rent, deposit and dates filled in, before you pay anything.",
                ],
            },
            { type: "h2", text: "If you have already paid" },
            {
                type: "ul",
                items: [
                    "Contact your bank, card issuer, payment app or transfer service at once and report the payment as fraud.",
                    "Report the scam to the Federal Trade Commission at ReportFraud.ftc.gov and to your state attorney general.",
                    "Tell the website where you found the ad. On Bhavano, use the [Contact us](/contact) page with a link to the listing.",
                ],
            },
            {
                type: "note",
                text: "Listings on Bhavano are posted by owners and agents or added from agents' public ads (these are labeled), and we do not verify them before they appear. Read [Trust & Safety](/trust) and confirm everything yourself.",
            },
        ],
    },
    {
        slug: "before-you-sign-a-lease",
        title: "Before you sign a lease: what to read and what to ask",
        description: "A plain checklist for renters: the money, the dates, the rules and the repairs to settle before you sign a residential lease.",
        published: PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "A lease decides what you pay, how long you stay and who fixes what. Read all of it before you sign, and ask for changes in writing while you can still walk away.",
            },
            { type: "h2", text: "The money" },
            {
                type: "ul",
                items: [
                    "Rent, the day it is due, how to pay it and what happens if it is late.",
                    "The security deposit: the amount, where it is held, what can be taken from it and when it is returned.",
                    "Fees: application, move-in, parking, pets, amenities and any monthly charge besides rent.",
                    "Utilities: which ones you pay and which are included.",
                ],
            },
            { type: "h2", text: "The dates and the rules" },
            {
                type: "ul",
                items: [
                    "Start and end dates, and whether the lease renews by itself.",
                    "How much notice each side must give, and what it costs to leave early.",
                    "Rules on guests, subletting, pets, smoking, noise and changes to the home.",
                    "Who handles repairs, how to request them and how the landlord may enter.",
                ],
            },
            { type: "h2", text: "On the day you move in" },
            {
                type: "ol",
                items: [
                    "Walk through every room with the landlord or manager and write down existing damage.",
                    "Take dated photos and videos, including appliances, floors, walls and windows.",
                    "Send a copy of your notes and photos to the landlord and keep your own.",
                    "Test smoke and carbon monoxide alarms, locks, faucets, outlets and heating or cooling.",
                ],
            },
            {
                type: "p",
                text: "Homes built before 1978 come with a federal lead paint disclosure for most rentals. See [lead paint disclosure for older homes](/blog/lead-paint-disclosure-pre-1978-homes).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "screening-tenants-fairly",
        title: "Screening tenants fairly: a landlord's checklist",
        description: "How to choose a tenant by the same written standards for everyone, stay within fair housing rules and handle background reports properly.",
        published: PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Good screening protects your property and treats every applicant the same way. Decide your standards before the first inquiry, write them down and apply them to everyone.",
            },
            { type: "h2", text: "Set standards that are about renting" },
            {
                type: "ul",
                items: [
                    "Income or other means to pay the rent, checked the same way for each applicant.",
                    "Rental history and references.",
                    "The number of occupants the home can legally hold.",
                    "Your policy on pets and smoking, remembering that assistance animals are treated differently from pets.",
                ],
            },
            { type: "h2", text: "Fair housing" },
            {
                type: "p",
                text: "The federal Fair Housing Act bars discrimination because of race, color, religion, sex, national origin, familial status or disability. Many states and cities protect more, such as age or source of income. This covers your ad too: describe the home and its terms, not the kind of person you want.",
            },
            { type: "h2", text: "Using background and credit reports" },
            {
                type: "ul",
                items: [
                    "Tell applicants you will check, and get any permission your state requires.",
                    "Use a screening company that follows the Fair Credit Reporting Act.",
                    "If a report plays any part in refusing someone, asking for a co-signer or charging a higher deposit or rent, give them an adverse action notice.",
                    "The notice names the company that supplied the report and explains the applicant's right to get a copy and dispute it. Put it in writing.",
                    "Keep applications and your decisions, and dispose of reports securely.",
                ],
            },
            {
                type: "p",
                text: "When your standards are written, [post your rental](/post) and state them in the ad.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "steps-to-buying-a-home",
        title: "The steps to buying a home, from budget to keys",
        description: "What happens, in order, when you buy a home with a mortgage: preapproval, the offer, inspection, appraisal, disclosures and closing.",
        published: PUBLISHED,
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Buying a home is a chain of steps with deadlines. Knowing the order helps you ask the right question at the right time.",
            },
            { type: "h2", text: "Before you shop" },
            {
                type: "ul",
                items: [
                    "Work out a monthly payment you can live with, including property tax, insurance, any homeowners association dues and repairs.",
                    "Check your credit reports and correct mistakes.",
                    "Save for the down payment, closing costs and a cushion for after you move.",
                    "Ask lenders for preapproval so sellers can see you are serious. It is not a final loan approval.",
                ],
            },
            { type: "h2", text: "From offer to closing" },
            {
                type: "ol",
                items: [
                    "Make an offer with the conditions you need, such as financing, inspection and appraisal.",
                    "Apply for the mortgage. After you submit an application, the lender sends a Loan Estimate within three business days. Compare estimates from more than one lender.",
                    "Have a home inspection and decide what to ask the seller to fix or credit.",
                    "The lender orders an appraisal, and a title search checks who owns the property and what claims exist against it.",
                    "Arrange homeowners insurance, and check whether you also need flood insurance.",
                    "Read your Closing Disclosure. You get it at least three business days before closing; compare it with your Loan Estimate and ask about any difference.",
                    "Do a final walk-through, sign, and get the keys.",
                ],
            },
            {
                type: "p",
                text: "Some loans, such as reverse mortgages and home equity lines of credit, use different forms. Before wiring closing money, confirm the instructions by calling a number you already know, because email fraud targets home closings.",
            },
            {
                type: "p",
                text: "Browse [homes for sale](/buy/house), [condos](/buy/condo) and [townhouses](/buy/townhouse).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "condo-townhouse-or-house",
        title: "Condo, townhouse or single-family house: how they differ",
        description: "What you own, what you maintain and what you share with a condo, a townhouse and a single-family house, and what to check for each.",
        published: PUBLISHED,
        format: "Comparison",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "The names describe different things. \"Condo\" is a form of ownership, \"townhouse\" is usually a building style, and a single-family house stands on its own. The deed and the community's documents tell you what you really get.",
            },
            { type: "h2", text: "Condo" },
            {
                type: "ul",
                items: [
                    "You usually own the inside of your unit and a share of the common areas.",
                    "An association looks after shared parts and charges dues, and can add special assessments.",
                    "Check the budget, reserve savings, recent meeting minutes, insurance and any rental limits.",
                ],
            },
            { type: "h2", text: "Townhouse" },
            {
                type: "ul",
                items: [
                    "Attached homes on several floors. Some are owned with the land beneath them, others as condos.",
                    "Ask who repairs the roof, siding, driveway and shared walls.",
                    "Look at the stairs, parking and sound between homes.",
                ],
            },
            { type: "h2", text: "Single-family house" },
            {
                type: "ul",
                items: [
                    "You usually own the building and its lot, and you arrange and pay for all upkeep.",
                    "Check the roof, heating and cooling, drainage, sewer or septic system and the lot lines.",
                    "A house can still belong to a homeowners association, so ask.",
                ],
            },
            {
                type: "p",
                text: "If there is an association, read [what to check in an HOA](/blog/what-to-check-in-an-hoa). Compare listings for [houses](/buy/house), [condos](/buy/condo) and [townhouses](/buy/townhouse).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "what-to-check-in-an-hoa",
        title: "What to check in an HOA before you buy",
        description: "The homeowners association documents to read before buying: rules, dues, reserves, special assessments, insurance and disputes.",
        published: PUBLISHED,
        format: "Checklist",
        readingMinutes: 3,
        body: [
            {
                type: "p",
                text: "A homeowners association can affect your monthly cost and what you may do with your home. Ask for its documents early, while your contract still lets you cancel.",
            },
            { type: "h2", text: "Documents to ask for" },
            {
                type: "ul",
                items: [
                    "The covenants, bylaws and current rules.",
                    "This year's budget, the latest financial statements and any reserve study.",
                    "Minutes from recent board and owner meetings.",
                    "The association's insurance summary.",
                    "A statement of any amount the seller owes.",
                ],
            },
            { type: "h2", text: "Questions worth asking" },
            {
                type: "ul",
                items: [
                    "What are the dues, what do they cover and how have they changed?",
                    "Are special assessments approved or being discussed, and for what?",
                    "Are large repairs, such as roofs, paving or structural work, funded?",
                    "Is the association involved in a lawsuit?",
                    "Are there limits on renting, pets, parking, work vehicles or exterior changes?",
                    "What happens if an owner does not pay or breaks a rule?",
                ],
            },
            {
                type: "p",
                text: "Add the dues to your monthly budget when you compare homes. See the [steps to buying a home](/blog/steps-to-buying-a-home).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "check-assigned-schools-before-you-move",
        title: "How to check a home's assigned schools before you move",
        description: "School assignment depends on the exact address and can change. How to confirm it with the district before you rent or buy.",
        published: PUBLISHED,
        format: "How-to",
        readingMinutes: 3,
        body: [
            {
                type: "p",
                text: "If assigned schools matter to you, confirm them for the exact address. A school nearby is not always the assigned one, and a listing can be out of date.",
            },
            { type: "h2", text: "How to confirm" },
            {
                type: "ol",
                items: [
                    "Find the school district for the address. The district, not the city or ZIP code, decides assignment.",
                    "Use the district's own address lookup or boundary map.",
                    "Call the district's enrollment office and ask which elementary, middle and high schools serve that address for the year you will enroll.",
                    "Ask about boundary changes under review, enrollment limits and any lottery or transfer program.",
                    "Ask which documents prove residence, and by when you need them.",
                ],
            },
            { type: "h2", text: "On Bhavano" },
            {
                type: "p",
                text: "Some listings show schools stated by the person who posted the home. Bhavano does not verify them. Treat them as a starting point and confirm with the district before you sign.",
            },
            { type: "note", text: "Boundaries and enrollment rules change. The school district is the authority on assignment." },
        ],
    },
    {
        slug: "lead-paint-disclosure-pre-1978-homes",
        title: "Lead paint disclosure for homes built before 1978",
        description: "What federal rules ask of sellers and landlords of most older homes, and what buyers and renters should ask for before signing.",
        published: PUBLISHED,
        format: "Explainer",
        readingMinutes: 3,
        body: [
            {
                type: "p",
                text: "Lead-based paint may be present in homes built before 1978. A federal rule requires sellers and landlords of most such housing to share what they know before you commit.",
            },
            { type: "h2", text: "What sellers and landlords must do" },
            {
                type: "ul",
                items: [
                    "Disclose any known lead-based paint and lead hazards in the home.",
                    "Give you any reports or records they have about them.",
                    "Provide the EPA pamphlet \"Protect Your Family From Lead In Your Home\".",
                    "Include the lead warning and signed disclosures with the contract or lease, and keep a copy for three years.",
                ],
            },
            { type: "h2", text: "What buyers and renters can do" },
            {
                type: "ul",
                items: [
                    "Buyers get a period, usually 10 days, to have a lead inspection or risk assessment. Both sides can agree to change it in writing, and a buyer can waive it.",
                    "The 10-day period is for sales. A renter can still ask for time to inspect before signing.",
                    "Ask about past repairs, renovation and paint that is peeling or chipping.",
                ],
            },
            {
                type: "p",
                text: "The rule does not require the seller or landlord to test for lead or to remove it, and some sales and rentals are exempt. The EPA and HUD websites have the current text and forms. States may ask for more.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "buying-land-what-to-check",
        title: "Buying land: what to check before you make an offer",
        description: "Zoning, access, utilities, survey, flood risk and title: the checks to make before buying a lot or acreage you plan to build on.",
        published: PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Two parcels that look alike can allow very different things. Confirm what you can do with the land before you pay for it.",
            },
            { type: "h2", text: "Can you use it as you plan?" },
            {
                type: "ul",
                items: [
                    "Ask the county or city planning office about zoning, setbacks, minimum lot size and permits.",
                    "Read deed restrictions and any homeowners association rules.",
                    "Confirm legal access from a public road, in writing, and who maintains it.",
                ],
            },
            { type: "h2", text: "Can you build on it?" },
            {
                type: "ul",
                items: [
                    "Order a survey to confirm boundaries, easements and encroachments.",
                    "Ask what it takes to get water, sewer or septic, power and internet to the site.",
                    "Where there is no sewer, ask about soil testing for a septic system and rules for a well.",
                    "Look up the address on the FEMA Flood Map Service Center, and ask about wetlands, slopes and fire risk.",
                ],
            },
            { type: "h2", text: "Is the title clear?" },
            {
                type: "ul",
                items: [
                    "Get a title search and consider title insurance.",
                    "Check for unpaid taxes, liens, and mineral or water rights held by someone else.",
                    "Make your offer depend on these checks, with enough time to complete them.",
                ],
            },
            {
                type: "p",
                text: "Standard homeowners insurance generally does not cover flood damage, so price flood insurance early if you plan to build. Browse [land listings](/plot).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "buying-a-manufactured-home",
        title: "Buying a manufactured home: labels, land and financing",
        description: "What to check on a manufactured home: the HUD certification label, the data plate, who owns the land, the title and how it can be financed.",
        published: PUBLISHED,
        format: "Guide",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "A manufactured home is built in a factory to a federal standard and moved to its site. The home, the land under it and the paperwork can be separate matters.",
            },
            { type: "h2", text: "Check the home" },
            {
                type: "ul",
                items: [
                    "The federal HUD construction standards apply to homes built on or after June 15, 1976.",
                    "Each transportable section of such a home should carry a metal HUD certification label on the outside.",
                    "Look for the data plate inside, often near the electrical panel or in a cabinet or closet. If a label or plate is missing, ask how records can be obtained.",
                    "Have an inspector check the foundation, anchoring, roof, floors, plumbing and wiring.",
                    "Ask whether the home has been moved or altered since it was first installed.",
                ],
            },
            { type: "h2", text: "Check the land and the title" },
            {
                type: "ul",
                items: [
                    "Find out whether you are buying the land too, or renting a lot in a community.",
                    "For a rented lot, read the lease, rent increase terms, community rules and what happens if the community is sold or closes.",
                    "Ask whether the home is titled like a vehicle or recorded as real estate, and get proof that any loan on it will be paid off.",
                ],
            },
            { type: "h2", text: "Financing" },
            {
                type: "p",
                text: "A home on a rented lot is often financed differently from a house with land, with different terms and disclosures. Ask lenders early which kind of loan they offer for this exact home.",
            },
            {
                type: "p",
                text: "Browse [manufactured homes](/buy/manufactured).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "write-a-fair-and-clear-home-listing",
        title: "How to write a home listing that is clear and fair",
        description: "What to put in a sale or rental listing, which photos help, and the wording to avoid under fair housing rules.",
        published: PUBLISHED,
        format: "How-to",
        readingMinutes: 3,
        body: [
            {
                type: "p",
                text: "A useful listing answers the questions a reader would otherwise have to ask. Describe the property accurately and leave out any description of who should live there.",
            },
            { type: "h2", text: "Include" },
            {
                type: "ul",
                items: [
                    "Property type, bedrooms, bathrooms, size and the floor or number of stories.",
                    "The price or rent, deposit, fees, dues and which utilities are included.",
                    "Parking, laundry, heating and cooling, outdoor space and amenities, saying which are private and which are shared.",
                    "The date it is available, and for rentals the lease length.",
                    "Known defects and the disclosures your state requires.",
                ],
            },
            { type: "h2", text: "Photos" },
            {
                type: "ul",
                items: [
                    "Take them in daylight, with every main room, the outside and the parking.",
                    "Show the home as it is now. Do not use photos you do not have the right to use.",
                ],
            },
            { type: "h2", text: "Fair housing wording" },
            {
                type: "p",
                text: "Do not state a preference or limit based on race, color, religion, sex, national origin, familial status, disability or another protected characteristic. Describe features, such as a step-free entrance or a fenced yard, rather than the people you imagine using them.",
            },
            {
                type: "p",
                text: "When it is ready, [post your property](/post). Landlords can also read [screening tenants fairly](/blog/screening-tenants-fairly).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "renting-a-room-or-sharing-a-home",
        title: "Renting a room or sharing a home: agree on these first",
        description: "How to rent a room safely: who the landlord is, what the written agreement should say and the house rules to settle before moving in.",
        published: PUBLISHED,
        format: "Checklist",
        readingMinutes: 3,
        body: [
            {
                type: "p",
                text: "Sharing a home can work well when everyone knows the terms. Settle them in writing before money changes hands.",
            },
            { type: "h2", text: "Who are you renting from?" },
            {
                type: "ul",
                items: [
                    "Ask whether the person is the owner or a tenant subletting a room.",
                    "If it is a sublet, ask to see that the lease or the owner allows it.",
                    "See the room and the shared spaces before paying.",
                ],
            },
            { type: "h2", text: "Put in writing" },
            {
                type: "ul",
                items: [
                    "Rent, deposit, due date and how utilities are split.",
                    "How long the arrangement lasts and the notice to end it.",
                    "Which spaces are private and which are shared, including parking and storage.",
                    "Guests, quiet hours, cleaning, pets and smoking.",
                    "How the deposit is returned and how disagreements will be handled.",
                ],
            },
            {
                type: "p",
                text: "Browse [rooms for rent](/room), and read [how to spot rental scams](/blog/rental-listing-scams-how-to-spot-them) before you send money.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    // Selling by owner (for sale by owner, FSBO), added 2026-12-08. Sources for the federal points (lead paint, Form 1099-S,
    // FIRPTA, the 2024 buyer-agent changes) are in docs/plans/us-blog.md.
    {
        slug: "how-to-sell-a-house-without-a-realtor",
        title: "How to sell a house without a realtor: a step-by-step guide",
        description: "The steps of selling your own home, from setting a price and listing it to showings, offers and closing, and where to get professional help.",
        published: FSBO_PUBLISHED,
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Selling a home without a listing agent, often called for sale by owner, means you do the agent's work yourself: pricing, marketing, showing the home, negotiating and seeing the sale through to closing. Many owners do it well. The key is to know each step in advance and to bring in professionals for the parts that carry legal risk.",
            },
            { type: "h2", text: "1. Get ready" },
            {
                type: "ul",
                items: [
                    "Ask your lender for a payoff statement so you know what you owe on the mortgage and any home equity loan.",
                    "Gather the documents you will need: the deed, recent tax bills, HOA papers, permits and records of repairs. See [the paperwork checklist](/blog/paperwork-to-sell-a-house-without-a-realtor).",
                    "Decide who will handle the contract and closing: a title or escrow company, a real estate attorney, or both. Some states expect an attorney at closing.",
                ],
            },
            { type: "h2", text: "2. Set the price" },
            {
                type: "p",
                text: "Look at homes like yours that sold recently nearby, not only at asking prices. A licensed appraiser can give you an independent opinion of value before you list. See [how to price your home](/blog/how-to-price-a-house-for-sale-by-owner).",
            },
            { type: "h2", text: "3. Prepare and list the home" },
            {
                type: "ul",
                items: [
                    "Clean, declutter and fix small problems a buyer would notice on a first visit.",
                    "Take bright, honest photos of every main room, the outside and the parking.",
                    "Write a clear listing with the facts buyers ask about first, and [post it](/post). See [how to write a clear and fair listing](/blog/write-a-fair-and-clear-home-listing).",
                    "Fill in your state's seller disclosure form, and the federal lead paint disclosure if the home was built before 1978.",
                ],
            },
            { type: "h2", text: "4. Show the home" },
            {
                type: "p",
                text: "Answer inquiries quickly, ask for a name and contact before a visit, and keep a simple log of who came and when. See [showings and open houses](/blog/showing-your-home-when-selling-by-owner).",
            },
            { type: "h2", text: "5. Review offers and sign a contract" },
            {
                type: "p",
                text: "Compare offers on more than price: financing, earnest money, contingencies and the closing date matter just as much. Put every offer, counteroffer and acceptance in writing, and have a real estate attorney draft or review the purchase contract. See [how to review offers](/blog/reviewing-offers-when-selling-by-owner).",
            },
            { type: "h2", text: "6. Get to closing" },
            {
                type: "p",
                text: "Once the contract is signed, the buyer's inspection, appraisal and loan approval run on the dates the contract sets. The title or escrow company or attorney searches the title, prepares the deed and settlement statement, pays off your mortgage and sends you the rest. See [closing a sale without an agent](/blog/closing-a-house-sale-without-a-realtor).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "best-way-to-sell-a-house-by-owner",
        title: "What is the best way to sell a house by owner?",
        description: "The ways to sell your own home, from listing it yourself to a flat-fee MLS listing or paying for help by the hour, and how to choose.",
        published: FSBO_PUBLISHED,
        format: "Guide",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "There is no single best way to sell by owner. The right choice depends on how much time you have, how quickly you need to sell and how comfortable you are negotiating. Most owners mix and match from the options below.",
            },
            { type: "h2", text: "List it yourself" },
            {
                type: "p",
                text: "You post the listing, answer buyers, run showings and negotiate, then hand the signed contract to a title company or attorney to close. You keep the most control and pay the least in fees, and you put in the most time.",
            },
            { type: "h2", text: "A flat-fee MLS listing" },
            {
                type: "p",
                text: "A licensed broker puts your home on the local multiple listing service for a set fee, so it reaches the agents and home search sites that draw from it. You still handle showings and negotiation. Read what the fee covers, how long the listing runs and how you can cancel it.",
            },
            { type: "h2", text: "Pay for help by the task" },
            {
                type: "ul",
                items: [
                    "A real estate attorney to draft or review the contract and, in some states, to handle the closing.",
                    "A licensed appraiser for an independent price.",
                    "A pre-listing inspection, so you can fix problems or disclose them up front.",
                    "A photographer for the listing photos.",
                ],
            },
            { type: "h2", text: "Sell to a cash buyer or investor" },
            {
                type: "p",
                text: "Some companies buy homes as they are and close quickly. It can suit a home that needs a lot of work or a seller who needs speed, but offers are often lower than an open-market sale. Get more than one offer, read the contract closely and check the buyer's proof of funds.",
            },
            { type: "h2", text: "What works best for most sellers" },
            {
                type: "ol",
                items: [
                    "Price from recent nearby sales, not from what you hope to get.",
                    "Make the listing complete, with good photos and the disclosures ready.",
                    "Reach as many buyers as you can: online listings, a yard sign and, if you like, a flat-fee MLS listing.",
                    "Respond quickly and be flexible about showing times.",
                    "Have an attorney or title company lined up before the first offer arrives.",
                ],
            },
            {
                type: "p",
                text: "Ready to start? Read [how to sell a house without a realtor](/blog/how-to-sell-a-house-without-a-realtor) for the full process, then [post your home](/post).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "paperwork-to-sell-a-house-without-a-realtor",
        title: "What paperwork do I need to sell my house without a realtor?",
        description: "A checklist of the documents an owner selling without an agent gathers before listing, signs with the buyer, and receives at closing.",
        published: FSBO_PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Without an agent, it is up to you to have the paperwork ready. Requirements vary by state, county and city, so use this list as a starting point and confirm it with your title company or a real estate attorney.",
            },
            { type: "h2", text: "Before you list" },
            {
                type: "ul",
                items: [
                    "Your deed, or a copy from the county recorder, to confirm exactly whose names are on the title.",
                    "A mortgage payoff statement from each lender with a loan on the home.",
                    "Recent property tax bills and, if you have one, your homeowners insurance policy.",
                    "HOA documents: rules, budget, recent minutes and any notice of special assessments. See [what to check in an HOA](/blog/what-to-check-in-an-hoa).",
                    "Permits and final inspections for additions, remodels, roofs and systems, plus repair receipts and warranties.",
                    "Utility bills, so buyers can see typical running costs.",
                    "A survey or plat map, if you have one.",
                ],
            },
            { type: "h2", text: "Disclosures" },
            {
                type: "ul",
                items: [
                    "Your state's seller disclosure form, where one is required. See [seller disclosures](/blog/seller-disclosures-what-to-tell-buyers).",
                    "The federal lead-based paint disclosure and pamphlet for most homes built before 1978. See [lead paint disclosure](/blog/lead-paint-disclosure-pre-1978-homes).",
                    "Any other state or local disclosures, such as flood zone, natural hazards or a septic system.",
                ],
            },
            { type: "h2", text: "With the buyer" },
            {
                type: "ul",
                items: [
                    "The purchase agreement, drafted or reviewed by a real estate attorney or using your state's standard form.",
                    "Any counteroffers and addenda, signed by both sides.",
                    "The earnest money receipt from the escrow holder.",
                    "The buyer's pre-approval letter or proof of funds.",
                    "Inspection and repair agreements, if you negotiate repairs.",
                ],
            },
            { type: "h2", text: "At closing" },
            {
                type: "ul",
                items: [
                    "The deed transferring the home to the buyer, prepared by the title company or attorney.",
                    "The settlement statement, or Closing Disclosure if the buyer has a mortgage, showing every charge and credit.",
                    "Affidavits the title company asks for, such as about liens or recent work on the home.",
                    "Forms for tax reporting. The closing agent usually reports the sale to the IRS on Form 1099-S. Ask a tax professional about any tax on the sale.",
                    "Keys, codes, garage openers and manuals for the buyer.",
                ],
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "how-to-price-a-house-for-sale-by-owner",
        title: "How to price your house when you sell it yourself",
        description: "How owners selling without an agent can set a realistic asking price from recent sales, an appraisal and the home's condition.",
        published: FSBO_PUBLISHED,
        format: "How-to",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Price is the decision that matters most when you sell. Priced too high, a home sits and buyers start wondering what is wrong with it. Priced too low, you give away money. The aim is a price buyers can see is fair when they compare.",
            },
            { type: "h2", text: "Start with recent sales nearby" },
            {
                type: "ul",
                items: [
                    "Look for homes that sold in the last few months, as close to yours as possible.",
                    "Match the type, size, bedrooms, bathrooms, lot, age and condition as closely as you can.",
                    "Use sale prices, not asking prices. County records and many home search sites show what homes actually sold for.",
                    "Note how long each home took to sell. Homes that sat for a long time were probably priced too high.",
                ],
            },
            { type: "h2", text: "Adjust for differences" },
            {
                type: "p",
                text: "No two homes are the same. Adjust up or down for a newer roof, an updated kitchen, an extra bathroom, a garage, a busier street or work the home still needs. Be honest: buyers and their lenders will make the same comparisons.",
            },
            { type: "h2", text: "Get an independent opinion" },
            {
                type: "ul",
                items: [
                    "A licensed appraiser can value the home before you list. A buyer's lender will order its own appraisal, so a pre-listing one also warns you of a gap early.",
                    "Online estimates are a rough starting point only. They cannot see the inside of your home.",
                    "Some agents will give a market analysis without asking you to sign with them. Treat it as one more opinion.",
                ],
            },
            { type: "h2", text: "Watch the response" },
            {
                type: "p",
                text: "The first few weeks tell you a lot. Plenty of inquiries and visits but no offers often points to price. Very few inquiries can mean the price or the listing itself needs work. Decide in advance when you will review the price.",
            },
            {
                type: "p",
                text: "Next: [get the home ready to sell](/blog/get-your-house-ready-to-sell-by-owner).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "seller-disclosures-what-to-tell-buyers",
        title: "Seller disclosures: what to tell buyers when you sell your home",
        description: "What a seller disclosure is, what it usually covers, the federal lead paint rule for older homes, and how to fill one in honestly.",
        published: FSBO_PUBLISHED,
        format: "Explainer",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "A seller disclosure tells the buyer what you know about the home's condition and history. Most states require one, often on a standard form, and the rules are the same whether or not you use an agent. When you sell by owner, it is your job to know your state's form and deliver it on time.",
            },
            { type: "h2", text: "What forms usually cover" },
            {
                type: "ul",
                items: [
                    "The roof, foundation, plumbing, electrical, heating and cooling.",
                    "Water damage, leaks, flooding, mold and drainage problems.",
                    "Pests and termite treatment.",
                    "Additions or remodeling, and whether permits were pulled.",
                    "Boundary disputes, easements, HOA rules and pending assessments.",
                    "Environmental items such as radon, asbestos, underground tanks or a septic system.",
                ],
            },
            { type: "h2", text: "Homes built before 1978" },
            {
                type: "p",
                text: "Federal law requires sellers of most housing built before 1978 to disclose known lead-based paint, share any reports, give the buyer the EPA pamphlet and offer a chance for a lead inspection. See [lead paint disclosure for older homes](/blog/lead-paint-disclosure-pre-1978-homes).",
            },
            { type: "h2", text: "How to fill it in" },
            {
                type: "ol",
                items: [
                    "Find the form your state uses and the deadline for giving it to the buyer.",
                    "Answer each question from what you actually know. If you do not know, say so rather than guess.",
                    "Attach repair receipts and inspection reports where they help explain an answer.",
                    "Update the buyer in writing if something changes before closing.",
                    "Keep a signed copy with the date the buyer received it.",
                ],
            },
            {
                type: "p",
                text: "Hiding a known defect can let a buyer cancel the sale or sue after closing, even in states with lighter disclosure rules. When in doubt, disclose, and ask a real estate attorney about anything you are unsure of.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "showing-your-home-when-selling-by-owner",
        title: "Showing your home and holding an open house when you sell by owner",
        description: "How to schedule showings, run an open house, answer buyers' questions and keep yourself and your belongings safe.",
        published: FSBO_PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "When you sell by owner, you are the one who opens the door. A little planning makes showings easier for buyers and safer for you.",
            },
            { type: "h2", text: "Before anyone visits" },
            {
                type: "ul",
                items: [
                    "Ask for the visitor's full name and phone number, and whether they have a loan pre-approval or plan to pay cash.",
                    "Offer set showing windows, and keep a log of who is coming and when.",
                    "Put away valuables, medications, mail, keys, documents and anything with personal information.",
                    "Plan for pets to be out of the home or secured.",
                ],
            },
            { type: "h2", text: "During a showing" },
            {
                type: "ul",
                items: [
                    "Have another adult with you, especially for a first visit or an open house.",
                    "Keep your phone charged and with you, and tell someone else when the showing is.",
                    "Walk through with visitors rather than letting people wander alone.",
                    "Have a sheet ready with the key facts, the disclosures and how to make an offer.",
                    "Answer questions about the home honestly. Do not describe who the neighborhood or home suits, and do not ask visitors about their family, religion, origin or other personal traits.",
                ],
            },
            { type: "h2", text: "Open houses" },
            {
                type: "ul",
                items: [
                    "Use a sign-in sheet with names and phone numbers.",
                    "Lock rooms you are not showing and check every room before you leave.",
                    "Check that all doors and windows are locked after the last visitor.",
                ],
            },
            { type: "h2", text: "Fair housing" },
            {
                type: "p",
                text: "Federal fair housing rules on advertising and statements apply to owners selling their own homes too. Treat every inquiry the same way and give every buyer the same information. See [how to write a clear and fair listing](/blog/write-a-fair-and-clear-home-listing).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "reviewing-offers-when-selling-by-owner",
        title: "How to review offers when you sell your house by owner",
        description: "What to look at in a buyer's offer besides the price: financing, earnest money, contingencies, dates and what to ask before you accept.",
        published: FSBO_PUBLISHED,
        format: "How-to",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "The highest offer is not always the best one. An offer that is likely to close on time, with few conditions, can be worth more to you than a higher one that falls apart a few weeks later.",
            },
            { type: "h2", text: "What to compare" },
            {
                type: "ul",
                items: [
                    "Price, and any credits the buyer asks you to pay toward their closing costs.",
                    "Financing: cash, or the type of loan, and a pre-approval letter from a lender you can call to confirm it.",
                    "Earnest money: how much, who holds it, and when the buyer can get it back.",
                    "Contingencies: inspection, appraisal, financing, and the sale of the buyer's current home, each with its deadline.",
                    "The closing date and when the buyer takes possession.",
                    "What stays with the home, such as appliances, window treatments and fixtures.",
                ],
            },
            { type: "h2", text: "Check the buyer" },
            {
                type: "ul",
                items: [
                    "For a loan, call the lender on the pre-approval letter, finding the number yourself, to confirm it is real.",
                    "For cash, ask for proof of funds from a bank or brokerage.",
                    "Send earnest money only to a title or escrow company or attorney, never to a person.",
                ],
            },
            { type: "h2", text: "Responding" },
            {
                type: "ol",
                items: [
                    "Answer every offer in writing: accept, counter or decline.",
                    "In a counteroffer, change only what you need to and give a clear deadline.",
                    "Do not accept by phone or text. An agreement is made when the written contract is signed by both sides.",
                    "Have a real estate attorney read the final contract before you sign it.",
                    "You can ask to keep a second buyer as a backup offer in case the first sale falls through.",
                ],
            },
            {
                type: "p",
                text: "If the buyer has an agent, read [working with buyers' agents](/blog/working-with-buyers-agents-when-selling-by-owner). Once you have a signed contract, see [closing a sale without an agent](/blog/closing-a-house-sale-without-a-realtor).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "closing-a-house-sale-without-a-realtor",
        title: "Closing a house sale without a realtor: what happens and who does it",
        description: "What happens between a signed contract and handing over the keys, who handles the closing, and how to protect the money on the day.",
        published: FSBO_PUBLISHED,
        format: "Guide",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Closing is the day the home legally changes hands. Without a listing agent, a title company, an escrow company or a real estate attorney does most of the work, and in some states an attorney is expected to run the closing. Choose yours before you accept an offer.",
            },
            { type: "h2", text: "From contract to closing" },
            {
                type: "ol",
                items: [
                    "Send the signed contract to your closing agent, and confirm the buyer's earnest money has been deposited with them.",
                    "The closing agent searches the title for liens, unpaid taxes, judgments or ownership problems, and arranges title insurance.",
                    "The buyer's inspection takes place. You may be asked for repairs or a credit; agree any change in writing.",
                    "If the buyer has a loan, the lender orders an appraisal and finishes underwriting.",
                    "The closing agent gets payoff figures for your mortgage and prepares the deed and the settlement statement.",
                    "The buyer does a final walk-through, usually shortly before closing.",
                ],
            },
            { type: "h2", text: "On closing day" },
            {
                type: "ul",
                items: [
                    "Bring a government photo ID, and any documents your closing agent asks for.",
                    "Read the settlement statement before you sign. Check the price, credits, prorated taxes and HOA dues, and the payoff amounts.",
                    "Sign the deed and the other closing papers, usually in front of a notary.",
                    "Hand over keys, codes, garage openers and manuals as the contract says.",
                ],
            },
            { type: "h2", text: "Protect the money" },
            {
                type: "p",
                text: "Criminals send fake emails that look like they come from a title company, asking for a change of bank details. Confirm any payment instructions by calling the closing agent at a number you found yourself, never one in the email, and give your own bank details only that way.",
            },
            { type: "h2", text: "After closing" },
            {
                type: "ul",
                items: [
                    "Keep copies of the settlement statement and the deed.",
                    "Cancel your homeowners insurance and utilities from the closing date, not before.",
                    "Ask a tax professional how to report the sale. The closing agent usually reports it to the IRS on Form 1099-S, and different rules apply when a seller is a foreign person.",
                ],
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "get-your-house-ready-to-sell-by-owner",
        title: "How to get your house ready to sell by owner",
        description: "The repairs, cleaning and photos that help a home sell, and which jobs are worth doing before you list it yourself.",
        published: FSBO_PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Buyers decide a lot from the photos and the first few minutes inside. You do not need a remodel. Clean, repaired and uncluttered goes a long way.",
            },
            { type: "h2", text: "Fix the small things" },
            {
                type: "ul",
                items: [
                    "Leaky faucets, running toilets, sticking doors, loose handles and burnt-out bulbs.",
                    "Cracked tiles, torn screens, damaged trim and holes in walls.",
                    "Fresh paint in neutral colors where walls are marked or bright.",
                    "Have the heating and cooling serviced, and keep the receipt to show buyers.",
                ],
            },
            { type: "h2", text: "Consider a pre-listing inspection" },
            {
                type: "p",
                text: "An inspection before you list shows you what the buyer's inspector is likely to find. You can fix problems, get repair quotes or price them in, and disclose them up front so there are fewer surprises after you accept an offer. Remember that what you learn must go on your disclosure. See [seller disclosures](/blog/seller-disclosures-what-to-tell-buyers).",
            },
            { type: "h2", text: "Clean and declutter" },
            {
                type: "ul",
                items: [
                    "Deep clean every room, including windows, carpets, the oven and the bathrooms.",
                    "Clear counters, closets and the garage. Buyers open cupboards.",
                    "Take down most family photos and personal items so buyers can picture the space.",
                    "Tidy the outside: mow, trim, clear the gutters and make the entrance welcoming.",
                ],
            },
            { type: "h2", text: "Photos" },
            {
                type: "ul",
                items: [
                    "Shoot in daylight with lights on and blinds open, holding the camera level.",
                    "Include every main room, the outside from the street, the yard and the parking.",
                    "Show the home as it is. Do not edit out defects or use photos from another season that misleads.",
                ],
            },
            {
                type: "p",
                text: "When the home is ready, write the listing using [how to write a clear and fair listing](/blog/write-a-fair-and-clear-home-listing) and [post it](/post).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "working-with-buyers-agents-when-selling-by-owner",
        title: "Selling by owner: working with buyers who have an agent",
        description: "How buyer's agents fit into a sale by owner, how their pay is agreed, and what to put in writing before you agree to anything.",
        published: FSBO_PUBLISHED,
        format: "Explainer",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Selling without a listing agent does not mean every buyer will come without one. Many buyers work with an agent, and you should expect calls from agents on behalf of their clients.",
            },
            { type: "h2", text: "Who the buyer's agent works for" },
            {
                type: "p",
                text: "A buyer's agent represents the buyer, not you. Their job is to get their client the best terms. Be polite and give them the same information you give any buyer, but negotiate as you would with the buyer directly.",
            },
            { type: "h2", text: "How their pay is agreed" },
            {
                type: "ul",
                items: [
                    "Since August 2024, agents who use a multiple listing service that adopted the new rules must have a written agreement with the buyer before touring a home, stating how much the agent will be paid.",
                    "Offers to pay a buyer's agent can no longer be shown on those MLS listings, but a seller may still agree to pay part or all of it, or nothing, by negotiating it directly.",
                    "Agent pay is negotiable and not set by law.",
                ],
            },
            { type: "h2", text: "If an agent asks you to pay them" },
            {
                type: "ol",
                items: [
                    "Decide in advance whether you are willing to contribute, and how much, before the first call.",
                    "Ask what the buyer's own agreement already provides, so pay is not counted twice.",
                    "Consider offering a credit to the buyer toward closing costs instead, written into the offer.",
                    "Put any agreement in writing, signed before the showing or as part of the purchase contract, and have your attorney review it.",
                    "Do not sign a listing agreement or exclusive contract with an agent unless that is what you intend.",
                ],
            },
            {
                type: "p",
                text: "For the rest of the process, see [how to review offers](/blog/reviewing-offers-when-selling-by-owner) and [how to sell a house without a realtor](/blog/how-to-sell-a-house-without-a-realtor).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    // For landlords, added 2026-12-08. Sources for the federal points (fair housing, reasonable accommodations, lead paint,
    // IRS Publication 527) are in docs/plans/us-blog.md.
    {
        slug: "how-to-rent-out-your-house-first-time-landlord",
        title: "How to rent out your house: a guide for first-time landlords",
        description: "The steps to renting out a home for the first time: rules to check, getting the home ready, finding a tenant, the lease and running the rental.",
        published: LANDLORD_PUBLISHED,
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Renting out a home makes you a landlord, with legal duties that start before the first tenant moves in. Work through these steps in order and you will avoid most of the problems new landlords run into.",
            },
            { type: "h2", text: "1. Check what is allowed" },
            {
                type: "ul",
                items: [
                    "Your mortgage: some loans require you to live in the home or to tell the lender before renting it out.",
                    "Your HOA or condo rules, which may limit rentals, lease lengths or the number of rented units.",
                    "Your city or county: some require a rental license, registration or inspection before you rent.",
                    "Your insurance: a homeowners policy usually does not cover a home rented to others. See [insurance, records and taxes](/blog/landlord-insurance-records-and-taxes).",
                ],
            },
            { type: "h2", text: "2. Get the home ready" },
            {
                type: "ul",
                items: [
                    "Make it safe: working smoke and carbon monoxide alarms, locks on doors and windows, and safe heating, wiring and plumbing.",
                    "Fix what a tenant would otherwise report in their first week.",
                    "For a home built before 1978, prepare the federal lead paint disclosure. See [lead paint disclosure](/blog/lead-paint-disclosure-pre-1978-homes).",
                ],
            },
            { type: "h2", text: "3. Set the rent and advertise" },
            {
                type: "p",
                text: "Compare similar rentals nearby to set a fair rent, see [how to set the rent](/blog/how-to-set-the-rent-for-a-rental-property), then write an accurate listing and [post it](/post). Keep the wording about the home, not about who should live there. See [how to write a clear and fair listing](/blog/write-a-fair-and-clear-home-listing).",
            },
            { type: "h2", text: "4. Choose a tenant" },
            {
                type: "p",
                text: "Write down your screening standards before the first inquiry and apply them to everyone. See [screening tenants fairly](/blog/screening-tenants-fairly).",
            },
            { type: "h2", text: "5. Sign the lease and hand over the keys" },
            {
                type: "ul",
                items: [
                    "Use a written lease that follows your state's rules. See [what to put in a residential lease](/blog/what-to-put-in-a-residential-lease).",
                    "Collect the deposit and first rent as your state allows. See [security deposits](/blog/security-deposits-a-landlords-guide).",
                    "Walk through the home together and record its condition. See [move-in and move-out inspections](/blog/move-in-and-move-out-inspections-for-landlords).",
                ],
            },
            { type: "h2", text: "6. Run the rental" },
            {
                type: "p",
                text: "Answer repair requests promptly, give notice before you enter, collect rent the same way every month and keep records of everything. If you cannot do this yourself, a licensed property manager can, for a fee; read their contract and how you can end it.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "how-to-set-the-rent-for-a-rental-property",
        title: "How to set the rent for your rental property",
        description: "How landlords can set a fair, competitive rent from nearby rentals, the home's features and the costs of owning it, and when to review it.",
        published: LANDLORD_PUBLISHED,
        format: "How-to",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "The right rent fills the home quickly with a tenant who can afford it. Too high and the home sits empty, which costs you more than a slightly lower rent would. Too low and you lose income for the whole lease.",
            },
            { type: "h2", text: "Compare similar rentals" },
            {
                type: "ul",
                items: [
                    "Look at homes for rent nearby with the same type, bedrooms, bathrooms and size.",
                    "Compare features: parking, laundry, outdoor space, heating and cooling, and condition.",
                    "Note which utilities and services each rent includes, so you compare like with like.",
                    "Watch how long listings stay up. A home still listed after several weeks is probably priced too high.",
                ],
            },
            { type: "h2", text: "Know your costs" },
            {
                type: "ul",
                items: [
                    "Mortgage, property tax, insurance and HOA dues.",
                    "Repairs and maintenance, and money set aside for big items like a roof or water heater.",
                    "Utilities you pay, lawn care, snow removal and any management fees.",
                    "Weeks with no tenant between leases.",
                ],
            },
            {
                type: "p",
                text: "Your costs do not decide what renters will pay, but they tell you whether renting out the home makes sense at the rent the market supports.",
            },
            { type: "h2", text: "Check the rules" },
            {
                type: "ul",
                items: [
                    "Some cities and states limit how much or how often rent can be raised. Check before you set or raise it.",
                    "If you accept housing vouchers, the housing agency reviews the rent for that unit.",
                    "Charge the same rent and fees to every applicant for the same home.",
                ],
            },
            { type: "h2", text: "Review it" },
            {
                type: "p",
                text: "If inquiries are slow after the first couple of weeks, look again at the price and the listing. Before each renewal, compare rents again and give the notice of any increase that your lease and state law require.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "what-to-put-in-a-residential-lease",
        title: "What to put in a residential lease: a landlord's checklist",
        description: "The terms a landlord's lease should cover, from rent and deposit to repairs, entry, pets and ending the lease, and what to leave out.",
        published: LANDLORD_PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "A clear lease prevents most disputes. Many states publish rules on what a lease must include and what it may not, and some cities add their own. Start from a form written for your state, or have a local attorney prepare one, then check it covers the items below.",
            },
            { type: "h2", text: "The basics" },
            {
                type: "ul",
                items: [
                    "The names of the landlord and every adult tenant, and the address and unit.",
                    "Start and end dates, or month-to-month terms, and what happens when the lease ends.",
                    "Who may live in the home, and your rules on guests.",
                ],
            },
            { type: "h2", text: "Money" },
            {
                type: "ul",
                items: [
                    "Rent, the due date, how to pay and where.",
                    "Late fees and returned-payment fees, only as your state allows.",
                    "The security deposit, where it is held and how it will be returned.",
                    "Which utilities and services the tenant pays and which you pay.",
                ],
            },
            { type: "h2", text: "Living in the home" },
            {
                type: "ul",
                items: [
                    "How to request repairs, and who handles which kinds of maintenance, such as lawn care, filters and snow.",
                    "How much notice you give before entering, and for what reasons.",
                    "Pets, smoking, noise, parking, subletting and changes to the home.",
                    "Required disclosures, such as lead paint for homes built before 1978, and any your state or city adds.",
                ],
            },
            { type: "h2", text: "Ending the lease" },
            {
                type: "ul",
                items: [
                    "The notice each side must give, and whether the lease renews automatically.",
                    "What it costs to leave early, within what your state permits.",
                    "Move-out condition and cleaning expectations.",
                ],
            },
            { type: "h2", text: "Leave out" },
            {
                type: "p",
                text: "Clauses your state does not allow, such as waiving the tenant's right to repairs or to a court hearing, usually cannot be enforced and can count against you. Treat all tenants the same way, and give each a signed copy.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "security-deposits-a-landlords-guide",
        title: "Security deposits: a landlord's guide to collecting and returning them",
        description: "How landlords should take, hold, use and return a security deposit, and how to itemize deductions so that disputes are less likely.",
        published: LANDLORD_PUBLISHED,
        format: "Guide",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Security deposits cause more landlord and tenant disputes than almost anything else. Most states set rules on how much you may take, where you hold it, how fast you return it and what you may deduct, and the penalties for getting it wrong can be more than the deposit itself.",
            },
            { type: "h2", text: "Taking the deposit" },
            {
                type: "ul",
                items: [
                    "Check your state's limit on the amount, and whether pet deposits or last month's rent count toward it.",
                    "Charge the same deposit to every tenant for the same home under the same standards.",
                    "Give a written receipt, and the notice of where the deposit is held if your state requires one.",
                    "Some states require a separate account or interest paid to the tenant. Check yours.",
                ],
            },
            { type: "h2", text: "What you can usually deduct" },
            {
                type: "ul",
                items: [
                    "Unpaid rent and other charges due under the lease.",
                    "Damage beyond normal wear and tear, such as holes in walls, broken fixtures or pet damage.",
                    "Cleaning to return the home to its move-in condition, where your state allows it.",
                ],
            },
            {
                type: "p",
                text: "Normal wear and tear, such as faded paint, light scuffs or carpet worn by ordinary use, generally cannot be charged to the tenant.",
            },
            { type: "h2", text: "Returning it" },
            {
                type: "ol",
                items: [
                    "Inspect the home soon after the tenant leaves, against your move-in record. See [move-in and move-out inspections](/blog/move-in-and-move-out-inspections-for-landlords).",
                    "Ask the tenant for a forwarding address in writing.",
                    "Return the deposit, or send an itemized list of deductions with receipts or estimates and the balance, within your state's deadline.",
                    "Keep copies of everything you send and the proof it was sent.",
                ],
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "move-in-and-move-out-inspections-for-landlords",
        title: "Move-in and move-out inspections: how landlords should record condition",
        description: "How to document a rental's condition at move-in and move-out with a checklist and photos, so that deposit decisions are fair and clear.",
        published: LANDLORD_PUBLISHED,
        format: "Checklist",
        readingMinutes: 3,
        body: [
            {
                type: "p",
                text: "A good record of the home's condition on the day a tenant moves in is the best protection for both of you when they move out. Some states require a written move-in checklist; even where they do not, it is worth doing every time.",
            },
            { type: "h2", text: "At move-in" },
            {
                type: "ol",
                items: [
                    "Walk through every room with the tenant, using a written checklist.",
                    "Note the condition of walls, floors, ceilings, windows, doors, appliances, fixtures, cabinets and outdoor areas.",
                    "Take dated photos and videos, including close-ups of any existing damage.",
                    "Test smoke and carbon monoxide alarms, locks, faucets, toilets, outlets, heating and cooling.",
                    "Both sign the checklist, and give the tenant a copy and the photos.",
                ],
            },
            { type: "h2", text: "During the tenancy" },
            {
                type: "p",
                text: "Keep records of repair requests and the work done. If you inspect during the tenancy, give the notice your lease and state law require and record what you find the same way.",
            },
            { type: "h2", text: "At move-out" },
            {
                type: "ol",
                items: [
                    "Invite the tenant to walk through with you, if your state does not already require a pre-move-out inspection.",
                    "Use the same checklist and take photos from the same angles.",
                    "Compare each item with the move-in record and separate damage from normal wear and tear.",
                    "Use the result for the deposit return. See [security deposits](/blog/security-deposits-a-landlords-guide).",
                ],
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "landlord-repairs-and-tenant-repair-requests",
        title: "Repairs and tenant requests: a landlord's responsibilities",
        description: "What landlords usually must repair, how to handle repair requests and emergencies, and the notice to give before entering a rented home.",
        published: LANDLORD_PUBLISHED,
        format: "Guide",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "In most states, landlords must keep a rented home safe and fit to live in, whatever the lease says. Responding to repairs quickly also keeps good tenants and stops small problems from becoming expensive ones.",
            },
            { type: "h2", text: "What landlords usually must keep working" },
            {
                type: "ul",
                items: [
                    "The roof, walls, floors and structure, kept weathertight.",
                    "Heat, hot and cold running water, plumbing and electrical systems.",
                    "Smoke and carbon monoxide alarms, as your state and city require.",
                    "Locks on doors and windows, and safe stairs and railings.",
                    "Freedom from pests and hazards such as mold or lead paint, as local law defines them.",
                ],
            },
            { type: "h2", text: "Handling requests" },
            {
                type: "ol",
                items: [
                    "Give tenants one clear way to report problems, and a separate number for emergencies.",
                    "Acknowledge each request and say when it will be looked at.",
                    "Deal with emergencies, such as no heat in winter, a major leak, a gas smell or no water, at once.",
                    "Use licensed contractors where the work requires it, and keep invoices.",
                    "Record what was reported, when, and what was done.",
                ],
            },
            { type: "h2", text: "Entering the home" },
            {
                type: "p",
                text: "Tenants have a right to privacy. Most states require reasonable notice before a landlord enters for repairs, inspections or showings, except in an emergency. Follow your state's rules and the notice terms in your lease.",
            },
            { type: "h2", text: "Never retaliate" },
            {
                type: "p",
                text: "Raising the rent, cutting services or ending a tenancy because a tenant asked for repairs or complained to a housing inspector is against the law in most states.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "assistance-animals-and-reasonable-accommodation-requests",
        title: "Assistance animals and accommodation requests: what landlords should know",
        description: "How a landlord should handle a tenant's request for a disability-related accommodation, including an animal in a no-pets home.",
        published: LANDLORD_PUBLISHED,
        format: "Explainer",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "The federal Fair Housing Act requires most housing providers to make reasonable accommodations in rules and policies when a person with a disability needs them to use and enjoy the home. A common example is allowing an animal that assists a tenant with a disability in a building that does not allow pets.",
            },
            { type: "h2", text: "Federal guidance has changed" },
            {
                type: "p",
                text: "HUD withdrew its earlier guidance documents on assistance animals in 2025 and 2026. The Fair Housing Act itself has not changed, and many states have their own laws on assistance animals, some stricter than the federal rules. Check the current federal and state rules, or ask an attorney, before deciding a request.",
            },
            { type: "h2", text: "Handling a request" },
            {
                type: "ol",
                items: [
                    "Accept requests made in any form, spoken or written, by the tenant or someone acting for them.",
                    "Respond promptly. A long delay can itself be treated as a denial.",
                    "If the disability or the need is not obvious, you may generally ask for reliable information about the need, but not for a diagnosis or medical records.",
                    "Consider each request on its own facts.",
                    "Keep the information you receive confidential, and keep a record of the request and your decision.",
                ],
            },
            { type: "h2", text: "When a request can be refused" },
            {
                type: "p",
                text: "A request may be refused when it would impose an undue burden or fundamentally change your operations, or when a specific animal poses a direct threat or would cause serious damage, judged from its actual behavior rather than fears about its breed or type. Offer to talk about alternatives before saying no.",
            },
            {
                type: "p",
                text: "Accommodation requests are part of fair housing. See [screening tenants fairly](/blog/screening-tenants-fairly).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "collecting-rent-and-handling-late-payments",
        title: "Collecting rent and handling late payments",
        description: "How landlords can set up rent collection, keep records, apply late fees fairly and what to do, and not do, when rent is late.",
        published: LANDLORD_PUBLISHED,
        format: "How-to",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Clear, consistent rent collection makes late rent less likely and easier to deal with when it happens. Set the process out in the lease and run it the same way for every tenant.",
            },
            { type: "h2", text: "Set up collection" },
            {
                type: "ul",
                items: [
                    "State the due date, the accepted ways to pay and any grace period in the lease.",
                    "Offer an electronic option so payments arrive on time and leave a record.",
                    "Give receipts for every payment, and always for cash. Some states require them.",
                    "Keep a ledger for each tenant showing every charge and payment.",
                ],
            },
            { type: "h2", text: "When rent is late" },
            {
                type: "ol",
                items: [
                    "Contact the tenant early and politely. Often there is a simple reason.",
                    "Charge a late fee only if the lease provides for it and only as your state allows.",
                    "If the tenant is having trouble, consider a written payment plan.",
                    "If rent stays unpaid, give the written notice your state requires before any further step.",
                ],
            },
            { type: "h2", text: "What not to do" },
            {
                type: "ul",
                items: [
                    "Do not change the locks, remove the tenant's belongings, or shut off utilities to force payment or a move-out. This is illegal in most states.",
                    "Do not threaten or harass the tenant, or tell others about their debt.",
                    "Do not treat some tenants differently from others in how you enforce the rules.",
                ],
            },
            {
                type: "p",
                text: "Removing a tenant who does not pay requires a court process. See [renewing or ending a tenancy](/blog/renewing-or-ending-a-tenancy).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "renewing-or-ending-a-tenancy",
        title: "Renewing or ending a tenancy: notices, move-outs and evictions",
        description: "How landlords renew a lease, give notice to end a tenancy, handle a move-out, and why an eviction must go through the courts.",
        published: LANDLORD_PUBLISHED,
        format: "Guide",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Every tenancy ends at some point. The rules on notice and eviction are set by state and sometimes city law, and getting them wrong can delay the outcome or lead to penalties.",
            },
            { type: "h2", text: "Renewing" },
            {
                type: "ul",
                items: [
                    "Check whether your lease renews automatically, converts to month-to-month, or simply ends.",
                    "Offer the renewal and any new terms in writing, well before the end date.",
                    "Give the notice of any rent increase that your lease and state law require.",
                ],
            },
            { type: "h2", text: "Ending a tenancy" },
            {
                type: "ul",
                items: [
                    "Give written notice in the form, delivery method and time your state requires. The period often depends on the kind of tenancy.",
                    "Some cities and states allow a landlord to end a tenancy only for reasons listed in the law. Check before you give notice.",
                    "Never end a tenancy, or refuse to renew, for a discriminatory or retaliatory reason.",
                ],
            },
            { type: "h2", text: "The move-out" },
            {
                type: "ol",
                items: [
                    "Confirm the move-out date and ask for a forwarding address.",
                    "Do the move-out inspection and compare with your move-in record. See [move-in and move-out inspections](/blog/move-in-and-move-out-inspections-for-landlords).",
                    "Return the deposit or itemized deductions on time. See [security deposits](/blog/security-deposits-a-landlords-guide).",
                    "Follow your state's rules for anything the tenant leaves behind.",
                ],
            },
            { type: "h2", text: "Evictions" },
            {
                type: "p",
                text: "If a tenant will not leave or pay, only a court can order an eviction, and only a law enforcement officer carries it out. Locking a tenant out, removing their belongings or cutting off utilities is illegal in most states. Many landlords hire an attorney for an eviction, and local mediation programs can sometimes settle the matter sooner.",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
    {
        slug: "landlord-insurance-records-and-taxes",
        title: "Landlord insurance, records and taxes: the basics",
        description: "The insurance a rental home needs, the records a landlord should keep, and where to start with taxes on rental income.",
        published: LANDLORD_PUBLISHED,
        format: "Checklist",
        readingMinutes: 4,
        body: [
            {
                type: "p",
                text: "Running a rental is a small business. The right insurance protects you from large losses, and good records make taxes, disputes and selling the home much easier.",
            },
            { type: "h2", text: "Insurance" },
            {
                type: "ul",
                items: [
                    "A landlord or dwelling policy, since a standard homeowners policy usually does not cover a home rented to others.",
                    "Liability cover for injuries on the property, and loss-of-rent cover if the home becomes unlivable after a covered loss.",
                    "Flood or earthquake cover where the area needs it; standard policies usually exclude them.",
                    "Consider requiring tenants to carry renters insurance for their own belongings and liability, if your state allows it.",
                ],
            },
            { type: "h2", text: "Records to keep" },
            {
                type: "ul",
                items: [
                    "Leases, applications, screening decisions and the standards you applied.",
                    "Rent ledgers, receipts, deposit records and deposit returns.",
                    "Move-in and move-out checklists and photos.",
                    "Repair requests, invoices and contractor details.",
                    "Notices sent to tenants and proof of delivery.",
                    "Purchase records and the cost of improvements to the home.",
                ],
            },
            { type: "h2", text: "Taxes" },
            {
                type: "p",
                text: "Rental income is generally taxable, and many costs of running the rental, such as repairs, insurance, property tax and management fees, can usually be deducted. The cost of the building itself is usually recovered through depreciation over several years. IRS Publication 527 explains the federal rules; a tax professional can apply them to your situation, including state and local taxes.",
            },
            {
                type: "p",
                text: "New to renting out a home? Start with [how to rent out your house](/blog/how-to-rent-out-your-house-first-time-landlord).",
            },
            { type: "note", text: NOT_ADVICE },
        ],
    },
];
/** The articles a market's website and apps carry. India's are in blogPosts.ts, the US's above; neither market shows the other's. */
function postsFor(marketId) {
    return marketId === "us" ? exports.US_POSTS : blogPosts_1.POSTS;
}
/** Newest first; posts of one day keep the order they are written in. */
function newestFirst(posts) {
    return [...posts].sort((a, b) => b.published.localeCompare(a.published));
}
