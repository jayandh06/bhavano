"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CITY_AND_DEAL_GUIDES = void 0;
/** Eighth batch of blog posts, published 2026-12-17: area guides for Mumbai, Delhi NCR, Kolkata and Ahmedabad (the cities the earlier
 * "how to choose an area" posts did not cover), plus four posts for moments in a rental or purchase that had no guide: negotiating rent,
 * vacating a rented flat, a first-time buyer's sequence, and joint home loans and co-ownership. Appended to POSTS in blogPosts.ts.
 * See docs/plans/blog-backlink-content.md, eighth batch.
 *
 * Same rules as the rest of the blog: the answer comes first, headings are the questions, no prices, rents, rates or percentages, no
 * invented author. The area guides name well-known neighbourhoods by commute and housing type only. The joint-loan post touches
 * financial and legal ground, says so in a note at the top, was written from general knowledge and must be read by a qualified person
 * before it is promoted. */
exports.CITY_AND_DEAL_GUIDES = [
    {
        slug: "how-to-choose-an-area-to-live-in-mumbai",
        title: "How to choose an area to live in Mumbai: by train line, monsoon and commute",
        description: "How to pick where to rent or buy in Mumbai: the main train lines and business districts, the suburbs near each, and what to check on flooding, water and society rules.",
        published: "2026-12-17",
        format: "City guide",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "In Mumbai, choose the area by the train or metro line that reaches your work, then by the walk to the station. Travel time depends far more on the line you live on than on the distance on a map, so settle the line first and the neighbourhood second.",
            },
            { type: "h2", text: "Which suburbs sit on which line?" },
            {
                type: "ul",
                items: [
                    "Western line: Andheri, Goregaon, Malad, Kandivali and Borivali run north from the island city, with the airport and many offices around Andheri.",
                    "Central line: Kurla, Ghatkopar, Mulund and Thane, with Powai and the Vikhroli business belt reached by road from the stations.",
                    "Harbour line and Navi Mumbai: Vashi, Nerul, Belapur and Kharghar across the creek, with Panvel further out, and its own offices, markets and metro links.",
                    "Island city: Lower Parel, Dadar, Worli and the south, close to many offices, with older buildings and smaller homes.",
                    "Metro corridors: new lines are opening in stages, so check whether a station is open yet, not just planned, before you rely on it.",
                ],
            },
            { type: "h2", text: "What should I check before choosing?" },
            {
                type: "ol",
                items: [
                    "The real peak-hour journey. Travel it once at the time you would commute, including the walk or auto to the station.",
                    "Monsoon history. Ask residents which roads and ground floors flood, and where the nearest station stays usable in heavy rain.",
                    "Water supply and the building's tank and pump arrangements.",
                    "The society's rules: pets, bachelors, visitors and who may rent, which differ from one society to the next.",
                    "Who maintains the building, and whether it is old enough that repairs or redevelopment may be coming.",
                ],
            },
            { type: "h2", text: "How big is the home I am being shown?" },
            {
                type: "p",
                text: "Homes in Mumbai are sold and rented by area, and the figure quoted is often not the space you can use. Ask whether it is carpet area or built-up area, and read [carpet, built-up and super built-up area](/blog/carpet-built-up-super-built-up-area). The [area unit converter](/tools/area-unit-converter) helps you compare listings quoted in different units.",
            },
            { type: "h2", text: "If I am buying, what else matters?" },
            {
                type: "p",
                text: "Old buildings and redevelopment projects need extra care: check the society's records, the title and what the builder has registered. Read [RERA explained](/blog/rera-explained-for-home-buyers), the [documents checklist](/blog/property-approvals-documents-checklist) and [how to check a property's title](/blog/how-to-check-property-title-is-clear).",
            },
            { type: "h2", text: "How do I shortlist on Bhavano?" },
            {
                type: "p",
                text: "Open [Mumbai](/mumbai), pick a category and an area and compare listings. Use [apartments for rent](/rent-lease/apartment) for a flat, [PG listings](/pg) for a room and [apartments for sale](/buy/apartment) to buy. Then use the [flat viewing checklist](/blog/flat-viewing-checklist) on each visit. New to the city? Read [moving to a new city](/moving-to-a-new-city).",
            },
        ],
    },
    {
        slug: "how-to-choose-an-area-to-live-in-delhi-ncr",
        title: "How to choose an area to live in Delhi NCR: Delhi, Gurugram, Noida and beyond",
        description: "Where people live across Delhi NCR relative to work hubs and the metro, how rules differ between Delhi, Haryana and Uttar Pradesh, and how to shortlist homes and PGs.",
        published: "2026-12-17",
        format: "City guide",
        readingMinutes: 6,
        body: [
            {
                type: "p",
                text: "In Delhi NCR, choose the city within the region first, then the area. Delhi, Gurugram, Noida, Greater Noida, Ghaziabad and Faridabad are separate cities under different state rules, and the daily journey between them can be long, so living near your work or a metro station matters more than the name of the area.",
            },
            { type: "h2", text: "Which areas are near which work hub?" },
            {
                type: "ul",
                items: [
                    "Gurugram: Cyber City, Golf Course Road, Sohna Road and the newer sectors, with offices, malls and many gated societies.",
                    "Noida: the sector grid, with large office clusters, the Noida Expressway and a metro line to Delhi.",
                    "Greater Noida and the Noida Extension: newer, larger projects, often further from the metro, so check how you will travel.",
                    "Ghaziabad: Indirapuram and Vaishali, with metro access and many apartment societies.",
                    "Delhi: South Delhi, the west and east, and student areas near the universities, with a wider mix of older houses, builder floors and flats.",
                    "Faridabad and the south-east edge: connected by metro and road, with a mix of housing.",
                ],
            },
            { type: "h2", text: "What should I check?" },
            {
                type: "ol",
                items: [
                    "The last stretch of the journey. A metro station nearby helps only if you can reach it easily on both ends of your trip.",
                    "Power backup and water supply, which vary a lot between societies and sectors.",
                    "The home type: a builder floor, a flat in a gated society or an independent house, which differ in cost, maintenance and privacy.",
                    "The society's maintenance arrangements and rules. See [society maintenance charges explained](/blog/society-maintenance-charges-explained).",
                    "Safety around the building at night, and how you would get home late.",
                ],
            },
            { type: "h2", text: "Do the rules change between Delhi, Haryana and Uttar Pradesh?" },
            {
                type: "p",
                text: "Yes. Stamp duty, registration, land records and the real estate regulator are set by each state, so the process for a property in Gurugram is not the same as in Noida or Delhi. Read [the property registration process](/blog/property-registration-process-india) and [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained), and confirm the local rules with the registration office or a lawyer.",
            },
            { type: "h2", text: "How do I shortlist on Bhavano?" },
            {
                type: "p",
                text: "Open [Delhi NCR](/delhi-ncr), pick a category and an area and compare listings, or look at [PG listings](/pg) for a room. Use [apartments for rent](/rent-lease/apartment) for a flat and [apartments for sale](/buy/apartment) to buy. Walk through the [flat viewing checklist](/blog/flat-viewing-checklist) before you pay anything, and read [how to verify an owner](/blog/verify-property-owner-before-paying-token).",
            },
        ],
    },
    {
        slug: "how-to-choose-an-area-to-live-in-kolkata",
        title: "How to choose an area to live in Kolkata: by metro line, age of building and monsoon",
        description: "How to pick where to rent or buy in Kolkata: the main work districts, neighbourhoods near each, and what to check on old buildings, drainage and transport.",
        published: "2026-12-17",
        format: "City guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "In Kolkata, choose the area by your work district and the metro or bus link to it, then check the age and condition of the building. The city mixes very old buildings with new apartment complexes, so the building matters as much as the neighbourhood.",
            },
            { type: "h2", text: "Which areas are near which work district?" },
            {
                type: "ul",
                items: [
                    "Salt Lake and Sector V: a planned township with the main IT and office cluster, with housing around it.",
                    "New Town and Rajarhat: newer, planned areas with apartment complexes, offices and wide roads.",
                    "Park Street, Ballygunge, Alipore and Bhowanipore: central and south-central neighbourhoods with older buildings and good services.",
                    "Jadavpur, Garia, Behala and the south: connected by the metro and suburban rail, with a wide mix of homes and PGs, and students near the universities.",
                    "Howrah and the west bank: close to the main railway station, with older housing and wholesale markets.",
                    "Dum Dum, Baguiati and the north-east: metro and airport access, with a mix of housing.",
                ],
            },
            { type: "h2", text: "What should I check?" },
            {
                type: "ol",
                items: [
                    "The metro or bus stop at both ends of your journey, and how the route copes at peak hour.",
                    "Drainage and waterlogging in the rains, particularly for ground floors and basements.",
                    "The age of the building and its structural condition: cracks, damp, old wiring and the state of the staircase.",
                    "Whether the lift, water tank and generator work, and who maintains them.",
                    "Who owns the flat and whether the papers are in order. See [how to verify an owner](/blog/verify-property-owner-before-paying-token).",
                ],
            },
            { type: "h2", text: "If I am buying, what else matters?" },
            {
                type: "p",
                text: "In older buildings, check the title chain, any existing tenants and the society's papers before paying. Read [how to check a property's title](/blog/how-to-check-property-title-is-clear), the [documents checklist](/blog/property-approvals-documents-checklist) and [property mutation after buying](/blog/property-mutation-after-buying-india). Rules differ by state, so confirm the local process.",
            },
            { type: "h2", text: "How do I shortlist on Bhavano?" },
            {
                type: "p",
                text: "Open [Kolkata](/kolkata), pick a category and an area and compare listings. Use [PG listings](/pg) for a room, [apartments for rent](/rent-lease/apartment) for a flat and [apartments for sale](/buy/apartment) to buy. Use the [flat viewing checklist](/blog/flat-viewing-checklist) on each visit, and read [moving to a new city](/moving-to-a-new-city) if you are new.",
            },
        ],
    },
    {
        slug: "how-to-choose-an-area-to-live-in-ahmedabad",
        title: "How to choose an area to live in Ahmedabad: by corridor, BRTS and the river",
        description: "How to pick where to rent or buy in Ahmedabad: the west-side corridors, the older east, and what to check on transport, water and the society before you commit.",
        published: "2026-12-17",
        format: "City guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "In Ahmedabad, the Sabarmati river splits the city into a newer west and an older east, so start by deciding which side suits your work and budget. Then choose a corridor along the main roads, and check how you will travel, since rapid-transit and bus routes do not reach every area yet.",
            },
            { type: "h2", text: "Which areas are near which corridor?" },
            {
                type: "ul",
                items: [
                    "SG Highway, Bodakdev, Thaltej and Prahlad Nagar: the western business and retail belt, with many apartment societies and offices.",
                    "Satellite, Vastrapur and Bopal: west and south-west residential areas popular with families and students.",
                    "Navrangpura, CG Road and Ellisbridge: established central areas with a mix of older and newer buildings, close to colleges and shops.",
                    "Gota, Chandkheda and Ranip: the north-west, with newer apartments and houses.",
                    "Maninagar, Naroda and the east: older, dense areas with markets and industrial estates nearby.",
                    "Gandhinagar and GIFT City: reached by road and rail, with offices and newer housing.",
                ],
            },
            { type: "h2", text: "What should I check?" },
            {
                type: "ol",
                items: [
                    "The route to work at peak hour, and whether a bus rapid transit stop or metro station is within walking distance.",
                    "The approvals of the society or scheme, especially in newer areas on the city's edge.",
                    "Water supply, parking and power backup in the building.",
                    "The society's rules on visitors, pets and who may rent, which vary from one society to another.",
                    "How the area feels in the evening, and how close it is to a market and a clinic.",
                ],
            },
            { type: "h2", text: "If I am buying, what else matters?" },
            {
                type: "p",
                text: "Check the project's RERA registration, the approvals and the title before you pay. In newer areas on the edge of the city, confirm the land is approved for housing. Read [RERA explained](/blog/rera-explained-for-home-buyers), [the documents checklist](/blog/property-approvals-documents-checklist) and [buying a plot checklist](/blog/buying-a-plot-checklist) if you are looking at land. Rules differ by state, so confirm the local process.",
            },
            { type: "h2", text: "How do I shortlist on Bhavano?" },
            {
                type: "p",
                text: "Open [Ahmedabad](/ahmedabad), pick a category and an area and compare listings. Use [PG listings](/pg) for a room, [apartments for rent](/rent-lease/apartment) for a flat and [apartments for sale](/buy/apartment) to buy. Use the [flat viewing checklist](/blog/flat-viewing-checklist) on each visit.",
            },
        ],
    },
    {
        slug: "how-to-negotiate-rent-with-a-landlord",
        title: "How to negotiate rent with a landlord, and what else is worth asking for",
        description: "How to negotiate rent politely and effectively: when to ask, how to make your case, and the other terms, from deposit to repairs, that can matter more than the rent.",
        published: "2026-12-17",
        format: "Guide",
        readingMinutes: 5,
        body: [
            {
                type: "p",
                text: "Negotiate after you have seen the home and decided you want it, ask politely and give a reason. Rent is only one of several terms you can discuss: the deposit, the repairs, the notice period and how much the rent rises each year can matter as much over the length of your stay.",
            },
            { type: "h2", text: "When is the best time to negotiate?" },
            {
                type: "p",
                text: "Once you have visited, liked the home and are ready to say yes. Landlords respond better to a serious tenant who can move in soon than to an early message that only asks for a lower price. A home that has been listed for a while, or a tenant who offers a longer stay, gives you a stronger case.",
            },
            { type: "h2", text: "How do I make my case?" },
            {
                type: "ol",
                items: [
                    "Find out what similar homes in the same building or street are asking. Browse [apartments for rent](/rent-lease/apartment) or [houses for rent](/rent-lease/house) in the area, and use the [rent affordability calculator](/tools/rent-affordability-calculator) to know your own limit first.",
                    "Be ready to say why: a longer stay, a smaller household, paying on time, or small repairs the home needs.",
                    "Ask once, clearly and politely, and then wait. A landlord who feels pushed may simply move on to the next person.",
                    "Decide before you ask what you will do if the answer is no: accept, ask for something else, or walk away.",
                ],
            },
            { type: "h2", text: "What else can I ask for besides a lower rent?" },
            {
                type: "ul",
                items: [
                    "A smaller deposit, or a clear schedule for returning it. See [how a security deposit works](/blog/security-deposit-for-rent-in-india).",
                    "Repairs or painting before you move in, written into the agreement.",
                    "A limit on how much and how often the rent can rise, and a fair notice period.",
                    "Who pays for maintenance, water and any society charges.",
                    "Included extras such as a parking space, furniture or an appliance.",
                ],
            },
            { type: "h2", text: "What should I get in writing?" },
            {
                type: "p",
                text: "Anything you agree on should be in the rental agreement, not just said. Read [rental agreement questions](/blog/rental-agreement-questions) and [rent agreement types](/blog/rent-agreement-types-india), and check that the agreed rent, deposit, notice period and increase are written exactly as discussed before you sign or pay.",
            },
            { type: "h2", text: "Are there things I should not do?" },
            {
                type: "p",
                text: "Do not pay a token or advance before you have seen the home and the owner's papers. Read [how to verify an owner](/blog/verify-property-owner-before-paying-token). If you are the owner, [how to set the right rent](/blog/how-to-set-the-right-rent-for-your-property) explains the other side of this conversation. To look without a broker, read [how to rent a house without a broker](/blog/rent-a-house-without-a-broker-india).",
            },
        ],
    },
    {
        slug: "how-to-vacate-a-rented-flat-and-get-your-deposit-back",
        title: "How to vacate a rented flat and get your deposit back",
        description: "A step-by-step guide to leaving a rented home: giving notice, clearing bills, a handover walk-through with photos, and what to do if the deposit is not returned.",
        published: "2026-12-17",
        format: "Checklist",
        readingMinutes: 6,
        body: [
            {
                type: "note",
                text: "General information, not legal advice. Your rental agreement and your state's rules decide what applies. If the deposit becomes a dispute, read the agreement again and consider asking a lawyer.",
            },
            {
                type: "p",
                text: "To leave a rented home cleanly, give notice in writing as your agreement says, clear every bill, hand over the home with a walk-through and photographs, and get a written note of what is returned and when. The deposit is most often disputed over damage and unpaid dues, and photographs and receipts are your best protection.",
            },
            { type: "h2", text: "How do I give notice?" },
            {
                type: "ul",
                items: [
                    "Check the notice period and the lock-in in your agreement, and count from the day your notice is received.",
                    "Send the notice in writing, by email or message the landlord will accept, and keep a copy. A written message with a date is proof.",
                    "Ask the landlord to confirm in writing the date you will hand over and when the deposit will be returned.",
                    "Tell the landlord early if you want a new tenant to see the home, so that visits do not clash with your move.",
                ],
            },
            { type: "h2", text: "What should I do before the handover?" },
            {
                type: "ol",
                items: [
                    "Compare the home with the photos and notes you took when you moved in. See the [move-in checklist](/blog/rented-flat-move-in-checklist).",
                    "Repair what you broke and clean the home, including the kitchen, bathrooms, fans and cupboards. Normal wear is not usually your cost, but damage is.",
                    "Pay the last rent and any maintenance, and settle electricity, water, gas and internet bills up to your last day. Get the final readings and receipts.",
                    "Return all keys, remotes, access cards and parking tags, and cancel any services in your name.",
                    "Take dated photographs or a video of every room, the meters and the fittings.",
                ],
            },
            { type: "h2", text: "What happens at the handover?" },
            {
                type: "p",
                text: "Walk through the home with the landlord or their representative, room by room, and agree what condition it is in. Ask for a short signed note or a message saying the home was handed over, the date, and the amount to be returned. Do not hand over the keys until you have this.",
            },
            { type: "h2", text: "When should the deposit come back, and what if it does not?" },
            {
                type: "p",
                text: "Your agreement says when, and landlords commonly return it within a fixed time after handover, less proper deductions. Ask in writing for an itemised list of anything deducted. If it is not returned, send a polite written reminder quoting the agreement, then a formal notice, and consider a lawyer or the rent authority in your state if that fails. Read [how a security deposit works](/blog/security-deposit-for-rent-in-india) for what is usual and what to put in writing.",
            },
            { type: "h2", text: "What else should I update after I move?" },
            {
                type: "ul",
                items: [
                    "Your address with your bank, employer, insurer and any government records.",
                    "Postal redirection, if you have one.",
                    "Subscriptions and deliveries that still go to the old address.",
                ],
            },
            {
                type: "p",
                text: "Moving to another city? Read [moving to a new city](/moving-to-a-new-city), and browse [apartments for rent](/rent-lease/apartment) or [PG listings](/pg) for the new place. If you rented out your own home, [how to find reliable tenants](/blog/how-to-find-reliable-tenants) and [police verification and tenant documents](/blog/police-verification-and-tenant-documents-for-landlords) cover the landlord's side.",
            },
        ],
    },
    {
        slug: "first-time-home-buyer-checklist-india",
        title: "First-time home buyer checklist for India: from budget to possession",
        description: "The steps a first-time buyer in India follows, in order: budget, loan, area, property checks, agreement, registration and possession, with a link to each detailed guide.",
        published: "2026-12-17",
        format: "Checklist",
        readingMinutes: 7,
        body: [
            {
                type: "note",
                text: "General information, not legal or financial advice. Rules, taxes and charges differ by state and change over time, so confirm each step with the lender, the registration office or a qualified professional.",
            },
            {
                type: "p",
                text: "A first home purchase follows ten steps: decide what you can afford, check your loan eligibility, choose an area, shortlist properties, check the property's papers, negotiate, sign the agreement, complete the loan and registration, take possession, and then update the records in your name. This page walks through them in order and links to the detailed guide for each.",
            },
            { type: "h2", text: "What should I do first?" },
            {
                type: "ol",
                items: [
                    "Set a budget that includes the down payment and the costs on top of the price, not just the price. Use the [down payment calculator](/tools/down-payment-calculator) and read [how much down payment you need](/blog/down-payment-for-a-home-loan).",
                    "Check what you can borrow and what the EMI would be with the [home loan eligibility calculator](/tools/home-loan-eligibility-calculator) and the [EMI calculator](/tools/emi-calculator). Decide how much of your income you are comfortable committing.",
                    "Ask yourself whether buying is right now. See [rent or buy: questions to ask](/blog/rent-or-buy-questions) and the [rent vs buy calculator](/tools/rent-vs-buy-calculator).",
                ],
            },
            { type: "h2", text: "How do I choose the area and the type of home?" },
            {
                type: "ul",
                items: [
                    "Pick the area by commute, schools, safety and growth. We have guides for [Bengaluru](/blog/how-to-choose-an-area-to-live-in-bengaluru), [Hyderabad](/blog/how-to-choose-an-area-to-live-in-hyderabad), [Chennai](/blog/how-to-choose-an-area-to-live-in-chennai), [Pune](/blog/how-to-choose-an-area-to-live-in-pune), [Mumbai](/blog/how-to-choose-an-area-to-live-in-mumbai), [Delhi NCR](/blog/how-to-choose-an-area-to-live-in-delhi-ncr), [Kolkata](/blog/how-to-choose-an-area-to-live-in-kolkata) and [Ahmedabad](/blog/how-to-choose-an-area-to-live-in-ahmedabad).",
                    "Decide between a ready home and one under construction: [ready to move vs under construction](/blog/ready-to-move-vs-under-construction).",
                    "Decide between a flat, a villa or a house: [villa or apartment](/blog/villa-or-apartment-which-to-choose).",
                    "Understand how the area is measured: [carpet, built-up and super built-up area](/blog/carpet-built-up-super-built-up-area).",
                ],
            },
            { type: "h2", text: "What papers should I check before paying?" },
            {
                type: "p",
                text: "Check the title, the approvals and the owner or builder's identity before you pay a token or sign anything. Read [how to check that a property's title is clear](/blog/how-to-check-property-title-is-clear), the [documents checklist](/blog/property-approvals-documents-checklist), [RERA explained](/blog/rera-explained-for-home-buyers) and [how to verify an owner before paying a token](/blog/verify-property-owner-before-paying-token). For a plot, use the [plot buying checklist](/blog/buying-a-plot-checklist).",
            },
            { type: "h2", text: "How do the loan, agreement and registration fit together?" },
            {
                type: "ol",
                items: [
                    "Apply for the loan with your documents. See [the home loan process and documents](/blog/home-loan-process-and-documents-india).",
                    "Sign the sale agreement once the lender and the property's papers are in order, and pay the agreed amounts.",
                    "Pay stamp duty and register the sale. See [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained) and [the property registration process](/blog/property-registration-process-india).",
                    "Check the monthly costs of the society too: [society maintenance charges explained](/blog/society-maintenance-charges-explained).",
                ],
            },
            { type: "h2", text: "What happens at possession and after?" },
            {
                type: "p",
                text: "Inspect the home before you accept it, using the [possession and snagging checklist](/blog/new-flat-possession-snagging-checklist) for a flat or the [villa and house handover checklist](/blog/villa-and-house-handover-checklist). Afterwards, update the records in your name: [property mutation after buying](/blog/property-mutation-after-buying-india).",
            },
            { type: "h2", text: "Where do I start looking?" },
            {
                type: "p",
                text: "Browse [apartments for sale](/buy/apartment), [houses](/buy/house), [villas](/buy/villa) and [plots](/plot) on Bhavano, and use the [flat viewing checklist](/blog/flat-viewing-checklist) on every visit. See what Bhavano does and does not check on our [trust page](/trust).",
            },
        ],
    },
    {
        slug: "joint-home-loan-and-co-ownership-explained",
        title: "Joint home loan and co-ownership: who goes on the loan and who goes on the title",
        description: "How joint home loans and shared ownership work in India: the difference between co-applicant and co-owner, why the title matters, and what to agree in writing first.",
        published: "2026-12-17",
        format: "Explainer",
        readingMinutes: 6,
        body: [
            {
                type: "note",
                text: "General information, not legal, tax or financial advice. Lenders' rules, stamp duty concessions and tax treatment differ by state and change over time. Ask the lender, a lawyer and a chartered accountant before you decide who goes on the loan and the title.",
            },
            {
                type: "p",
                text: "Being on the loan and being on the title are two different things. A co-applicant shares responsibility for repaying the loan, while a co-owner is named in the property's papers and shares ownership. They are often the same people, but they do not have to be, and getting them wrong causes the most disputes later.",
            },
            { type: "h2", text: "What is a joint home loan?" },
            {
                type: "p",
                text: "A home loan taken by two or more people, with each being responsible for the full repayment. Lenders often add a co-applicant, such as a spouse or a parent, to combine incomes and raise the amount they will lend. Many lenders expect a co-applicant to also be a co-owner of the property, so ask the lender about its own rule. See [the home loan process](/blog/home-loan-process-and-documents-india) and the [eligibility calculator](/tools/home-loan-eligibility-calculator).",
            },
            { type: "h2", text: "What is the difference between a co-applicant and a co-owner?" },
            {
                type: "ul",
                items: [
                    "A co-applicant is a borrower: the lender can ask any of the applicants to pay, and each one's credit record is affected by how the loan is repaid.",
                    "A co-owner is named in the sale deed and the property records, and shares ownership of the property.",
                    "A person can be one without the other, so check what is written in both the loan papers and the sale deed.",
                ],
            },
            { type: "h2", text: "Why does the name on the title matter?" },
            {
                type: "p",
                text: "The title decides who owns the property, who must sign to sell it and who inherits a share. If a person pays part of the price but is not named on the sale deed, they may have difficulty proving a claim later. Read [how to check a property's title](/blog/how-to-check-property-title-is-clear) and [property registration step by step](/blog/property-registration-process-india) so you know which papers carry the names.",
            },
            { type: "h2", text: "What should co-owners agree in writing?" },
            {
                type: "ol",
                items: [
                    "Who pays what share of the down payment and the EMIs, and how this is recorded.",
                    "Each person's share of ownership, and whether it is equal.",
                    "What happens if one person cannot pay, wants to sell or wants to leave.",
                    "Who handles the maintenance, the property tax and the day-to-day decisions.",
                    "What happens if the relationship between the co-owners changes.",
                ],
            },
            {
                type: "p",
                text: "Put it in a written agreement drafted or checked by a lawyer, not just in conversation, and keep records of who paid what.",
            },
            { type: "h2", text: "What about tax and stamp duty?" },
            {
                type: "p",
                text: "Some states offer a concession on stamp duty when a woman is a buyer or co-owner, and a co-owner who also repays the loan may be able to claim certain tax benefits for their share. Both depend on the state and the current rules, so confirm with the registration office and a chartered accountant. Read [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained) and, if you later sell, [capital gains tax on property](/blog/capital-gains-tax-on-property-explained).",
            },
            {
                type: "p",
                text: "Buying with family? Start with the [first-time home buyer checklist](/blog/first-time-home-buyer-checklist-india), and browse [apartments for sale](/buy/apartment) on Bhavano.",
            },
        ],
    },
];
