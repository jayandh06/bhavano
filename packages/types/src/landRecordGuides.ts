import type { BlogPost } from "./blogPosts";

/** Blog posts on reading government land records before buying land: Karnataka's RTC (Bhoomi), Madhya Pradesh's khasra and khatauni
 * (MP Bhulekh), and bhu naksha village maps in general. Appended to POSTS in blogPosts.ts. Published 2026-11-17. See
 * docs/plans/blog-backlink-content.md (land record guides) and docs/plans/semrush-snapshot-2026-11.md for why these were written.
 *
 * Same rules as the rest of the blog: the answer comes first, headings are the questions, no prices, fees, rates or percentages, no
 * invented author. Government portals rename menus and move pages, so the posts name only the portal's home address and describe the
 * steps in general terms; they never quote a fee or a deep link. They were written from general knowledge and public descriptions of the
 * portals and must be read by someone who has used each portal, and by a lawyer, before they are promoted. */

export const LAND_RECORD_GUIDES: BlogPost[] = [
  {
    slug: "karnataka-bhoomi-rtc-pahani-explained",
    title: "Karnataka RTC (Pahani) on Bhoomi: how to read it before you buy land",
    description:
      "What the RTC or Pahani shows for a Karnataka survey number, how to view it on the Bhoomi portal, and what it does and does not prove about ownership.",
    published: "2026-11-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Land rules differ by state and the Bhoomi portal changes its menus from time to time, so confirm the steps on the official site. Have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "What is an RTC or Pahani in Karnataka?" },
      {
        type: "p",
        text: "RTC stands for Record of Rights, Tenancy and Crops. It is the government's record for one survey number of land in Karnataka, and it is also called the Pahani. It shows who is recorded as holding the land, how much land the survey number covers, whether anyone is recorded as a tenant, and what is grown on it. It is mainly a record for agricultural land and village land, so it is the first paper to ask for when you are looking at a plot or farmland outside a city's municipal limits.",
      },
      { type: "h2", text: "How do I view an RTC online?" },
      {
        type: "ol",
        items: [
          "Open the state's Bhoomi land records portal. Its address is landrecords.karnataka.gov.in; type it in yourself instead of following a link from an ad or a message.",
          "Choose the option for viewing the RTC and the mutation register. The exact wording on the menu changes, so look for RTC.",
          "Select the district, taluk, hobli and village, then enter the survey number and the hissa number if the land has one.",
          "Pick the year you want. The current year shows the present record, and earlier years show how it has changed.",
          "Read the result, and save or print it. Viewing is usually available to anyone, but check the portal for the current rules and any fee for a certified copy.",
        ],
      },
      {
        type: "p",
        text: "Keep the survey number, the hissa number and the village name from the seller's sale deed or allotment papers in front of you. A wrong digit shows you a different piece of land, and the page will not warn you.",
      },
      { type: "h2", text: "What should I look for in the RTC?" },
      {
        type: "ul",
        items: [
          "Is the seller's name the one recorded as holder, and is it spelt the same as on their ID and sale deed? If several people are listed, all of them must agree to the sale.",
          "Does the extent in the RTC match the extent in the seller's documents?",
          "Is anyone recorded as a tenant or cultivator? A person recorded as a tenant may have rights that the seller cannot ignore.",
          "Are there entries for a loan, a court order or another burden on the land? Where the record carries such notes, ask the seller to explain each one in writing.",
          "Has the land been converted from agricultural use? If you plan to build a home, ask for the conversion order and check the layout approval too. See [buying a plot checklist](/blog/buying-a-plot-checklist).",
          "Do the earlier years show a sensible history, or does the holder's name change often?",
        ],
      },
      { type: "h2", text: "Does the RTC prove that the seller owns the land?" },
      {
        type: "p",
        text: "No. The RTC is a revenue record. It shows who is recorded as holder for the purposes of the land revenue system, and it helps you check what the seller tells you. It does not by itself prove title. Title comes from the chain of registered documents, which is why you also need the sale deed, the encumbrance certificate and a lawyer's opinion. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear) for the full list.",
      },
      { type: "h2", text: "What is the difference between the RTC and the khata?" },
      {
        type: "p",
        text: "The RTC is the record for rural and agricultural land, kept by the revenue department. The khata is the record kept by a city or town body for property inside its limits, and it is what you check for a flat or a house in a city. For a plot inside Bengaluru, see [A khata and B khata](/blog/a-khata-b-khata-bengaluru).",
      },
      { type: "h2", text: "What should I do after buying?" },
      {
        type: "p",
        text: "Registering the sale deed does not by itself change the revenue record. Apply for mutation so that your name appears as the holder, then view the RTC again to confirm the change has been made. See [property mutation after buying](/blog/property-mutation-after-buying-india).",
      },
      {
        type: "p",
        text: "To compare land and plots in your city, see the [plot listings](/plot), and use the [area unit converter](/tools/area-unit-converter) to compare sizes given in different units. Bhavano checks listings before they go live but does not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
  {
    slug: "mp-bhulekh-khasra-khatauni-explained",
    title: "MP Bhulekh: how to check a khasra and khatauni in Madhya Pradesh",
    description:
      "What khasra, khatauni (B-1) and nakal mean in Madhya Pradesh, how to look up a plot on the MP Bhulekh portal, and when you need a certified copy.",
    published: "2026-11-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Land rules differ by state and the MP Bhulekh portal changes its menus from time to time, so confirm the steps on the official site. Have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "What is MP Bhulekh?" },
      {
        type: "p",
        text: "MP Bhulekh is the Madhya Pradesh government's online portal for land records. Its address is mpbhulekh.gov.in. It lets you look up the records the revenue department keeps for a plot of land, such as the khasra and the khatauni, and see the village map. Type the address in yourself instead of following a link from an ad or a message.",
      },
      { type: "h2", text: "What do khasra, khatauni and nakal mean?" },
      {
        type: "ul",
        items: [
          "Khasra is the plot-level record. Each plot in a village has a khasra number, and the record shows its area, the kind of land and who is recorded as holding it.",
          "Khatauni, also called B-1, is the record of rights. It lists the holders and the plots they hold, so it shows everything recorded under one holder's name in a village.",
          "Nakal is a copy of a record. An online copy is a reference. A certified nakal from the tehsil office is the one you use for legal and official work.",
        ],
      },
      { type: "h2", text: "How do I look up a plot on MP Bhulekh?" },
      {
        type: "ol",
        items: [
          "Open the portal and choose the option for the khasra or khatauni record. The wording on the menu changes, so look for khasra.",
          "Select the district, tehsil and village.",
          "Search by khasra number, by khatauni number or by the holder's name, and complete the captcha.",
          "Open the result, and save or print it. For a current record, pick the latest year offered. Earlier years show how the record changed.",
          "If you want a certified copy, find out from the tehsil office or the state's online citizen services how to apply and what the current fee is. Do not rely on a figure quoted on a blog.",
        ],
      },
      {
        type: "p",
        text: "Take the district, tehsil, village and khasra number from the seller's own papers. A wrong digit shows a different plot, and the page will not warn you.",
      },
      { type: "h2", text: "What should I check in the record?" },
      {
        type: "ul",
        items: [
          "Is the seller's name recorded as the holder, spelt the same as on their ID and sale deed? If several holders are listed, all of them must agree to the sale.",
          "Does the area in the record match the area in the seller's documents and the area you see on the map?",
          "Is the land recorded as agricultural? If you plan to build, ask about the diversion or conversion order, and check the local approval for the layout. See [buying a plot checklist](/blog/buying-a-plot-checklist).",
          "Are there notes about a loan, a dispute or another burden? Ask the seller to explain each in writing.",
          "Does the history across the years look sensible?",
        ],
      },
      { type: "h2", text: "Does the khasra prove the seller owns the land?" },
      {
        type: "p",
        text: "No. These are revenue records. They help you check what the seller tells you and who is recorded as holding the land, but title comes from the chain of registered documents. Ask for the sale deed, get an encumbrance certificate and have a lawyer give an opinion. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear).",
      },
      { type: "h2", text: "What should I do after buying?" },
      {
        type: "p",
        text: "After the sale deed is registered, apply for mutation so that your name is entered as the holder, and look up the record again to confirm. See [property mutation after buying](/blog/property-mutation-after-buying-india). For registration and its costs, read [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained).",
      },
      {
        type: "p",
        text: "Compare land and plots on Bhavano in the [plot listings](/plot), and use the [area unit converter](/tools/area-unit-converter) for sizes given in different units. Bhavano checks listings before they go live but does not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
  {
    slug: "bhu-naksha-land-map-explained",
    title: "Bhu Naksha: how to view a village land map online and what it tells you",
    description:
      "What a bhu naksha is, how to find your state's official map portal, how to read a plot on it, and why a downloaded map is not a legal document.",
    published: "2026-11-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Land records and maps are run by each state, and portals change their addresses and menus from time to time. Confirm the steps on your state's official site and have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "What is a bhu naksha?" },
      {
        type: "p",
        text: "A bhu naksha, also written bhunaksha, is the government's map of the land in a village. It draws each plot with its boundary and its survey or khasra number, so you can see the shape of the plot, which plots are next to it and where the roads, streams and common land lie. It is a different record from the record of rights, which says who holds the land. Use the two together.",
      },
      { type: "h2", text: "Is there one national site for bhu naksha?" },
      {
        type: "p",
        text: "No. Maps are prepared and kept by each state, so each has its own portal, and some states call the map something else, such as the field measurement book or village map. Search for your state's name with bhu naksha or land map, and open only a site whose address ends in gov.in or nic.in. Many look-alike sites charge for what the government gives for free, so do not pay or enter personal details on a site you cannot confirm is official.",
      },
      { type: "h2", text: "How do I view a plot on the map?" },
      {
        type: "ol",
        items: [
          "Open your state's official land map portal, typing the address in yourself instead of following a link from an ad or a message.",
          "Choose the district, tehsil or taluka, and village. Some portals ask for a hobli, circle or other local unit as well.",
          "Enter the survey or khasra number from the seller's papers, or click on the map and zoom in.",
          "Select the plot. Most portals show its number and boundary, and some show the area and the holder's name in a side panel.",
          "Save or print the map. Viewing is generally free; if a site asks for payment, check it is the official portal.",
        ],
      },
      { type: "h2", text: "What should I check on the map?" },
      {
        type: "ul",
        items: [
          "Does the plot number match the number in the seller's sale deed and the record of rights?",
          "Does the shape and area on the map roughly match the documents and what you see on the ground?",
          "Which plots, roads or water bodies lie next to it? Does the plot have a recorded access road?",
          "If the plot is a part of a larger survey number, is the part being sold clearly identified, and has it been measured?",
          "Walk the boundary with the seller and the neighbours. Maps can lag behind sales, splits and encroachment.",
        ],
      },
      { type: "h2", text: "Is a downloaded map a legal document?" },
      {
        type: "p",
        text: "No. A map you print from the portal is for information. If you need a map for a registration, a loan or a court matter, ask the revenue office how to get a certified copy. Treat the online map as a way to check what the seller tells you, not as proof of ownership or of exact boundaries. For a licensed surveyor's measurement, hire one before you buy.",
      },
      { type: "h2", text: "What else should I check before buying a plot?" },
      {
        type: "p",
        text: "Check the record of rights for your state, the sale deed chain and the encumbrance certificate, and confirm that the layout is approved. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear) and [buying a plot checklist](/blog/buying-a-plot-checklist). For Karnataka, read [how to read the RTC on Bhoomi](/blog/karnataka-bhoomi-rtc-pahani-explained), and for Madhya Pradesh, [how to check a khasra and khatauni](/blog/mp-bhulekh-khasra-khatauni-explained).",
      },
      {
        type: "p",
        text: "Use the [area unit converter](/tools/area-unit-converter) to compare plot sizes given in different units, and browse [plot listings](/plot) on Bhavano. We check listings before they go live but do not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
  // ---- Second batch: UP, Maharashtra, Tamil Nadu, Telangana. NEEDS QUALIFIED REVIEW before promotion. ----
  // Written from general knowledge, no official pages were read. Items marked GUESS below are the least certain; someone who has used
  // each portal and a lawyer must confirm them (see docs/plans/blog-backlink-content.md, "Land record guides, second batch").
  {
    slug: "up-bhulekh-khatauni-khasra-explained",
    title: "UP Bhulekh: how to check a khatauni and khasra in Uttar Pradesh",
    description:
      "What khatauni, khasra and khata number mean in Uttar Pradesh, how to look up a plot on the UP Bhulekh portal, and what the record does not prove.",
    published: "2026-12-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Land rules differ by state and the UP Bhulekh portal changes its menus from time to time, so confirm the steps on the official site. Have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "What is UP Bhulekh?" },
      {
        type: "p",
        // GUESS: portal address upbhulekh.gov.in
        text: "UP Bhulekh is the Uttar Pradesh revenue department's online portal for land records. Its address is upbhulekh.gov.in. It lets you look up the record of rights for a plot, usually called the khatauni, and the plot record, the khasra. Type the address in yourself instead of following a link from an ad or a message.",
      },
      { type: "h2", text: "What do khatauni, khasra and khata number mean?" },
      {
        type: "ul",
        items: [
          "Khasra (or gata) number identifies one plot in a village, with its area and the kind of land.",
          "Khatauni is the record of rights. It lists the holders of a khata and the plots they hold.",
          "Khata number groups the plots held by one holder or one family in the village. A plot can sit under a shared khata with several names.",
          "An online copy is for reference. For legal or official work, ask the tehsil office how to get a certified copy.",
        ],
      },
      { type: "h2", text: "How do I look up a plot on UP Bhulekh?" },
      {
        type: "ol",
        items: [
          "Open the portal and choose the option for viewing the khatauni or the khasra record. Menu wording changes, so look for those names.",
          "Select the district, tehsil and village.",
          "Search by khasra or gata number, by khata number or by the holder's name, and complete the captcha.",
          "Read the result, and save or print it. If you need a certified copy, ask the tehsil office or the state's citizen services page how to apply and what the current fee is.",
        ],
      },
      {
        type: "p",
        text: "Take the district, tehsil, village and plot number from the seller's own papers. A wrong digit shows a different plot, and the page will not warn you.",
      },
      { type: "h2", text: "What should I check in the record?" },
      {
        type: "ul",
        items: [
          "Is the seller recorded as the holder, with the name spelt as on their ID and sale deed? If several names share the khata, all of them must agree to the sale.",
          "Does the area match the seller's documents?",
          "Is the land recorded as agricultural? If you plan to build, ask whether the land use has been changed and check the local approval. Rules on buying agricultural land differ by state and by buyer, so ask your lawyer. See [buying a plot checklist](/blog/buying-a-plot-checklist).",
          "Are there notes about a loan, a dispute or another burden? Ask the seller to explain each in writing.",
        ],
      },
      { type: "h2", text: "Does the khatauni prove the seller owns the land?" },
      {
        type: "p",
        text: "No. It is a revenue record. It helps you check what the seller says, but title comes from the chain of registered documents. Ask for the sale deed, get an encumbrance certificate and have a lawyer give an opinion. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear).",
      },
      { type: "h2", text: "What should I do after buying?" },
      {
        type: "p",
        text: "After registration, apply for mutation so your name is entered as the holder, then look the record up again. See [property mutation after buying](/blog/property-mutation-after-buying-india) and [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained).",
      },
      {
        type: "p",
        text: "Browse [plot listings](/plot) and use the [area unit converter](/tools/area-unit-converter) for sizes in different units. Bhavano checks listings before they go live but does not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
  {
    slug: "maharashtra-7-12-satbara-utara-explained",
    title: "Maharashtra 7/12 (Satbara) extract: how to read it before you buy land",
    description:
      "What the 7/12 extract and 8A show for Maharashtra land, how to view them on the Mahabhulekh portal, and what they do not prove about ownership.",
    published: "2026-12-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Land rules differ by state and the Maharashtra land records portal changes its menus from time to time, so confirm the steps on the official site. Have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "What is the 7/12 extract?" },
      {
        type: "p",
        text: "The 7/12 extract, also called the Satbara Utara, is the revenue record for a survey or gat number in Maharashtra. It combines two registers. One shows the land, its area and how it is used. The other shows who is recorded as the occupant or holder, along with entries for crop, loans and other rights. It is the first paper to ask for when you look at agricultural land.",
      },
      { type: "h2", text: "What are the 8A extract and the property card?" },
      {
        type: "ul",
        items: [
          "The 8A extract (khata utara) lists all the land a holder has in a village, so it shows what else is recorded under the seller's name.",
          "The property card is the record for land inside city survey limits. It is used for urban plots, in place of the 7/12.",
          "Mutation entries (ferfar) record changes of holder, such as after a sale or an inheritance. Ask to see the ones for the land you are buying.",
        ],
      },
      { type: "h2", text: "How do I view a 7/12 online?" },
      {
        type: "ol",
        items: [
          // GUESS: portal address bhulekh.mahabhumi.gov.in
          "Open the state's land records portal. Its address is bhulekh.mahabhumi.gov.in; type it in yourself instead of following a link from an ad or a message.",
          "Choose the option for the 7/12 extract. Menu wording changes, so look for 7/12 or Satbara.",
          "Select the division, district, taluka and village, then search by survey or gat number, or by the holder's name.",
          "Read the result. A copy shown on the portal is for information; a digitally signed copy that is accepted for official use may be available separately. Check on the portal or at the tehsil office what is available and what the current fee is.",
        ],
      },
      {
        type: "p",
        text: "Take the district, taluka, village and survey or gat number from the seller's papers. A wrong digit shows a different piece of land.",
      },
      { type: "h2", text: "What should I look for in the 7/12?" },
      {
        type: "ul",
        items: [
          "Is the seller recorded as the holder, with the name spelt as on their ID and sale deed? If several names appear, all of them must agree to the sale.",
          "Does the area match the seller's documents?",
          "Is the land recorded as agricultural or as non-agricultural? Converting land to non-agricultural use needs official permission, so ask for the order. Rules on who may buy agricultural land are also restricted, so ask your lawyer. See [buying a plot checklist](/blog/buying-a-plot-checklist).",
          "Are there entries for a bank loan, a court case or another right over the land? Ask the seller to explain each in writing.",
          "Do the earlier mutation entries show a sensible history?",
        ],
      },
      { type: "h2", text: "Does the 7/12 prove that the seller owns the land?" },
      {
        type: "p",
        text: "No. It is a revenue record. Title comes from the chain of registered documents, so also get the sale deed chain and an encumbrance certificate, and have a lawyer give an opinion. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear).",
      },
      { type: "h2", text: "What should I do after buying?" },
      {
        type: "p",
        text: "After the sale deed is registered, apply for the mutation entry so your name appears in the 7/12, then view it again to confirm. See [property mutation after buying](/blog/property-mutation-after-buying-india) and [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained).",
      },
      {
        type: "p",
        text: "Browse [plot listings](/plot) and use the [area unit converter](/tools/area-unit-converter). Bhavano checks listings before they go live but does not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
  {
    slug: "tamil-nadu-patta-chitta-fmb-explained",
    title: "Tamil Nadu patta and chitta: how to check land records before you buy",
    description:
      "What the patta, chitta, A-register extract and FMB sketch show for Tamil Nadu land, how to view them online, and what they do not prove about ownership.",
    published: "2026-12-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Land rules differ by state and the Tamil Nadu land records portal changes its menus from time to time, so confirm the steps on the official site. Have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "What are the patta and chitta?" },
      {
        type: "p",
        text: "The patta is the revenue record that names the person recorded as holding a piece of land, with the survey number and the area. The chitta is the extract of the village land register that shows the same land and its holder. In practice you ask for both: the patta shows who is recorded as holder, and the chitta lets you cross-check it against the village register.",
      },
      { type: "h2", text: "What are the A-register and the FMB?" },
      {
        type: "ul",
        items: [
          "The A-register extract is another village register entry that records the land's classification and holder. GUESS: confirm with a local official how it differs from the chitta today.",
          "The FMB (field measurement book) sketch is the map of the survey number, showing its shape, boundary and subdivisions. Check it against the land on the ground.",
          "In towns and cities, urban land records and a separate property record may apply instead. Ask the local office which one covers your plot.",
        ],
      },
      { type: "h2", text: "How do I view them online?" },
      {
        type: "ol",
        items: [
          // GUESS: portal address eservices.tn.gov.in
          "Open the state's e-services portal. Its address is eservices.tn.gov.in; type it in yourself instead of following a link from an ad or a message.",
          "Choose the option for the patta and chitta extract, or for the FMB sketch. Menu wording changes, so look for those names.",
          "Select the district, taluk and village, then enter the survey number and subdivision number.",
          "Read the result. Viewing is usually free, but check the portal for the current rules, and ask the taluk office how to get a certified copy for official use.",
        ],
      },
      {
        type: "p",
        text: "Take the district, taluk, village and survey and subdivision numbers from the seller's papers. A wrong digit shows a different piece of land.",
      },
      { type: "h2", text: "What should I look for?" },
      {
        type: "ul",
        items: [
          "Is the seller recorded as the patta holder, with the name spelt as on their ID and sale deed? If several names appear, all must agree to the sale.",
          "Do the survey and subdivision numbers and the area match the sale deed?",
          "Is the land classified as agricultural? If you plan to build, ask about the layout approval and any reclassification. See [buying a plot checklist](/blog/buying-a-plot-checklist).",
          "Does the FMB sketch match the shape and boundary on the ground? Walk it with the seller and neighbours.",
          "Are there notes about a loan, a dispute or another burden? Ask the seller to explain each in writing.",
        ],
      },
      { type: "h2", text: "Does the patta prove that the seller owns the land?" },
      {
        type: "p",
        text: "No. A patta is a revenue record of who is recorded as holder. Title comes from the chain of registered documents, so also get the sale deed chain and an encumbrance certificate, and have a lawyer give an opinion. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear).",
      },
      { type: "h2", text: "What should I do after buying?" },
      {
        type: "p",
        text: "After registration, apply for a patta transfer in your name and view the record again to confirm. See [property mutation after buying](/blog/property-mutation-after-buying-india) and [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained).",
      },
      {
        type: "p",
        text: "Browse [plot listings](/plot) and use the [area unit converter](/tools/area-unit-converter). Bhavano checks listings before they go live but does not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
  {
    slug: "telangana-dharani-pahani-passbook-explained",
    title: "Telangana land records: how to check a Pahani and pattadar passbook",
    description:
      "What the Pahani, ROR record and pattadar passbook show for Telangana land, how to find the official portal, and what they do not prove about ownership.",
    published: "2026-12-17",
    format: "Guide",
    readingMinutes: 6,
    body: [
      {
        type: "note",
        text: "General information, not legal advice. Telangana has changed its land records law and portal in recent years, so the names and steps below may be out of date. Confirm them on the official site and have a property lawyer check the documents before you pay a significant amount.",
      },
      { type: "h2", text: "Which portal does Telangana use for land records?" },
      {
        type: "p",
        // GUESS: Dharani was the portal; a newer law and portal (Bhu Bharati) may have replaced or renamed it. Verify before promoting.
        text: "For some years the state ran land records and registration-linked mutation on a portal called Dharani. The state has since passed a new land records law and moved to a renamed system. We have not confirmed the current portal address, so search for the Telangana revenue department's land records site, open only an address that ends in gov.in or telangana.gov.in, and ignore look-alike sites that charge for free information.",
      },
      { type: "h2", text: "What are the Pahani, ROR and passbook?" },
      {
        type: "ul",
        items: [
          "Pahani (also called Adangal) is the yearly record of who holds and who cultivates a survey number, and what is grown on it.",
          "ROR (record of rights) is the record of who is recorded as holder of the land.",
          "The pattadar passbook is the booklet issued to a landholder that shows the land recorded in their name. GUESS: confirm whether the passbook is still issued in the same form.",
        ],
      },
      { type: "h2", text: "How do I look up a record online?" },
      {
        type: "ol",
        items: [
          "Open the official land records portal, typing the address in yourself instead of following a link from an ad or a message.",
          "Choose the option for viewing land details or the Pahani. Menu wording changes, so look for those names.",
          "Select the district, mandal and village, then search by survey number or by the holder's name.",
          "Read the result and save or print it. Check on the portal or at the mandal revenue office what a certified copy needs.",
        ],
      },
      {
        type: "p",
        text: "Take the district, mandal, village and survey number from the seller's papers. A wrong digit shows a different piece of land.",
      },
      { type: "h2", text: "What should I look for?" },
      {
        type: "ul",
        items: [
          "Is the seller recorded as the holder, with the name spelt as on their ID and sale deed? If several names appear, all must agree to the sale.",
          "Do the survey number and area match the sale deed?",
          "Is anyone other than the holder recorded as cultivating the land? Ask the seller to explain.",
          "Is the land recorded as agricultural? If you plan to build, ask about conversion and layout approval. See [buying a plot checklist](/blog/buying-a-plot-checklist). Plots in a layout near Hyderabad may also depend on the layout's own approval, so ask your lawyer.",
          "Are there notes about a loan, a dispute or another burden, including any land marked as disputed or under review?",
        ],
      },
      { type: "h2", text: "Does the Pahani or passbook prove that the seller owns the land?" },
      {
        type: "p",
        text: "No. They are revenue records. Title comes from the chain of registered documents, so also get the sale deed chain and an encumbrance certificate, and have a lawyer give an opinion. Read [how to check if a property has a clear title](/blog/how-to-check-property-title-is-clear).",
      },
      { type: "h2", text: "What should I do after buying?" },
      {
        type: "p",
        text: "After registration, make sure the record is changed to your name and look it up again to confirm. See [property mutation after buying](/blog/property-mutation-after-buying-india) and [stamp duty and registration charges](/blog/stamp-duty-and-registration-charges-explained).",
      },
      {
        type: "p",
        text: "Browse [plot listings](/plot) and use the [area unit converter](/tools/area-unit-converter). Bhavano checks listings before they go live but does not inspect land or verify its papers; read [what we don't verify](/trust).",
      },
    ],
  },
];
