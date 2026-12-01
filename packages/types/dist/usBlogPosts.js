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
                text: "Listings on Bhavano are posted by owners and agents, and we do not verify them before they appear. Read [Trust & Safety](/trust) and confirm everything yourself.",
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
];
/** The articles a market's website and apps carry. India's are in blogPosts.ts, the US's above; neither market shows the other's. */
function postsFor(marketId) {
    return marketId === "us" ? exports.US_POSTS : blogPosts_1.POSTS;
}
/** Newest first; posts of one day keep the order they are written in. */
function newestFirst(posts) {
    return [...posts].sort((a, b) => b.published.localeCompare(a.published));
}
