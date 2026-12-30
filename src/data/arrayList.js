export const clientGenders = [
    "",
    "Female",
    "Male",
    "Trans Female (MTF or Male to Female)",
    "Trans Male (FTM or Female to Male)",
    "Gender Non-Conforming",
    "Client doesn’t know", 
    "Client refused",
    "Data not collected"
];
export const authClientAuthCheckInfo = [
    {value: "Diagnosis/Diagnostic information", label: "Diagnosis/Diagnostic information"},
    {value: "Initial evaluation/history", label: "Initial evaluation/history"},
    {value: "Treatment Plan/Updates", label: "Treatment Plan/Updates"},
    {value: "Psychiatric Notes/reports", label: "Psychiatric Notes/reports"},
    {value: "HIV Test Status/Program Information", label: "HIV Test Status/Program Information"},
    {value: "Transfer/Termination Summary", label: "Transfer/Termination Summary"},
    {value: "Progress Reports", label: "Progress Reports"},
    {value: "Pertinent Discharge Summary", label: "Pertinent Discharge Summary"},
    {value: "Psychotherapy Notes", label: "Psychotherapy Notes"},
];



export const clientPronounsList = [
    "",
    "She/her/hers",
    "He/him/his",
    "They/them/theirs",
    "Ze/zir/zirs",
    "Ey/em/eirs",
    "Client doesn’t know",
    "Client refused",
];

// Legacy (pre-FY2024) ethnicity list, no longer shown on intake. Kept so old values in
// Clients.clientEthnicity still make sense; see hmisRaceEthnicityList below.
export const clientEthnicityList = [
    "",
    "Hispanic/Latino",
    "Non-Hispanic/Non-Latino",
    "Client doesn’t know",
    "Client refused",
];

export const clientVeteranStatus = [
    "",
    "Protected Veteran",
    "I am a veteran, but I am not a protected veteran",
    "I am not a veteran",
    "Client doesn’t know",
];

export const clientCitizenStatus = [
    "",
    "US Citizen",
    "Legal Resident",
    "None of the above"
];
export const clientSleepPlace = [
    "",
    "Shelters",
    "Transitional Housing",
    "Safe Haven",
    "Couch Surfing*",
    "Outdoors*",
    "Cars*",
    "Other*",
    "Client doesn’t know*",
    "Client refused*"
];
export const highestEdu = [
    "","High School Graduate", "GED or Equivalent", "Some College",  "Associate's Degree", "Bachelor's Degree", "Master's Degree", "Professional Degree", "Doctoral Degree"
];

export const clientAllergies = [
    {
        label: "", value: ""
    }
]
export const PatientProfileList = [
    {
        patientProfileTitle: "Client Orientation Information Sheet", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Client Rights", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Consent for Treatment", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Housing for Health Supportive Housing Pre-Screen Form", patientProfileDate: ""
    },
    {
        patientProfileTitle: "DHS Authorization for Use and Disclosure of Health and Social Service Information", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Notice of Privacy Practices and Acknowledgment Receipt", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Uses and Releases of Protected Health Information", patientProfileDate: ""
    },
    {
        patientProfileTitle: "House Rules", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Advance Healthcare Directive", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Client Grievances Policies and Procedures (HHH)", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Interim Housing Program (IHP) Provider Grievance Policies and Procedures", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Interim Housing Program (IHP) Shelter Agreement", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Mail Consent", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Termination Policy", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Authorization for Use and/or Disclosure of Health Information", patientProfileDate: ""
    },
    {
        patientProfileTitle: "Authorization for Release and Publication of Photographs, Art Work and/or Personal Information", patientProfileDate: ""
    }

];

export const ppcList = [
    {
        ppcListTitle: "Client Orientation Sheet", ppcListDate: ""
    },
    {
        ppcListTitle: "Patient Rights", ppcListDate: ""
    },
    {
        ppcListTitle: "Consent for Treatment", ppcListDate: ""
    },
    {
        ppcListTitle: "Housing for Health Supportive Housing Pre-Screen Form", ppcListDate: ""
    },
    {
        ppcListTitle: "DHS Authorization for Use and Disclosure of Protected Health Information", ppcListDate: ""
    },
    {
        ppcListTitle: "Homeless Management Information System (HMIS) Client Consent Information Release Authorization", ppcListDate: ""
    },
    {
        ppcListTitle: "Uses and Releases of Protected Health Information (PHI)", ppcListDate: ""
    },
    {
        ppcListTitle: "House Rules", ppcListDate: ""
    },
    {
        ppcListTitle: "Termination Policy", ppcListDate: ""
    },
    {
        ppcListTitle: "Advance Directive Confirmation Form, Information / Brochure", ppcListDate: ""
    },
    {
        ppcListTitle: "Grievance Policy & Procedure & Acknowledgement", ppcListDate: ""
    },
    {
        ppcListTitle: "Interim Housing Shelter Agreement", ppcListDate: ""
    },
    {
        ppcListTitle: "Mail Consent Form", ppcListDate: ""
    }
];

export const section4List = [
    {
        section4Title: "Notes", section4Date: ""
    },
    {
        section4Title: "Care Plan", section4Date: ""
    }
];

export const section5List = [
    {
        section5Title: "Medical Face Sheet", section5Date: ""
    },
    {
        section5Title: "Nursing Screening", section5Date: ""
    },
    // {
    //     section5Title: "Medical Orders", section5Date: ""
    // },
    {
        section5Title: "Nursing Assessment", section5Date: ""
    },
    {
        section5Title: "Nursing Notes", section5Date: ""
    },
    {
        section5Title: "Nursing IDT", section5Date: ""
    },
    {
        section5Title: "Provider IDT", section5Date: ""
    },
    // {
    //     section5Title: "Appointment Schedules", section5Date: ""
    // },
    // {
    //     section5Title: "Monthly Medication Records", section5Date: ""
    // },
    // {
    //     section5Title: "Individual Controlled Drug Administration Records", section5Date: ""
    // },
    // {
    //     section5Title: "Prescriptions & Prescription Refill Documents", section5Date: ""
    // },
    // {
    //     section5Title: "Hospital Discharge Summaries", section5Date: ""
    // }

];

export const crList = [
    "All clients have rights that include, but are not limited to the following:",
    "The Right:",
    "To treatment",
    "To refuse treatment",
    "To communicate",
    "To read personal treatment decisions",
    "To be free to restraints and seclusion",
    "To be informed of the provisions of the law regarding complaints confidentiality,including but not limited to, the address and telephone number of the Complaintreceiving Unit of the department (Head of Program)",
    "Other Rights: an individual with mental illness restrains all Personal civil rights, benefits, and privileges guaranteed by law which include, but are not limited to:",
    "To be treated with dignity and respect",
    "To be protected from abuse",
    "To privacy",
    "To be considered legally competent unless there has been a court decision ofincompetence",
    "To have all privileges of citizenship including the right to be represented by anattorney during civil commitment proceedings",
    "To vote; make contracts; make a will; hold and transfer property; marry; have adriver’s license; and manage one’s own affairs.",
    "The right to religious liberty",
    "The right to be treated with cultural sensitivity",
    "The right to self-determination in identifying and setting goals",
    "The right to present complaints and grievance",
    "The right to have an advocate present during appeals and grievance processes",
    "The right to have all records and disclosures maintained according to the written standardsand rules regarding confidentiality and privacy",
    "The right to review their records and external disclosures of any personal participant information, as governed by the written program standards and rules regarding confidentiality and privacy",
    "The right to review their records and external disclosures of any personal participant information, as governed by the written program standards and rules regarding confidentiality and privacy",
    "The right to be clearly informed, in understandable and applicable language, about thepurpose of the services being delivered",
    "The right to leave and return to the facility at reasonable hours in accordance with the program rules and standards, unless coordinated by site management",
    "The right to stay in facility 24 hours per day, except during required facility maintenance or non-operational hours per funder contract. i. Temporary/seasonal Interim Housingprograms (i.e. Winter Shelter) that are funded for 14-hour operations shall allow participants access to program facility 24 hours per day during periods of inclement weather, as directed by the funder",
    "Patient shall not be denied any of the above-mentioned rights on the basis of religion, ethnicity,gender, sexual preference, marital status, or physical disability. I have read, understand, and received a copy of the client's rights:"
];

export const clientReleaseList = [
    {id: "Photographs", value: "Photographs"},
    {id: "Video Recording", value: "Video Recording"},
    {id: "Artwork", value: "Artwork"},
    {id: "Stories", value: "Stories"},
    {id: "Personal Information", value: "Personal Information"},
    {id: "Writings", value: "Writings"},
    
];

export const clientReleasePurposeList = [
    {id: "Newsletter", value: "Newsletter"},
    {id: "Website", value: "Website"},
    {id: "General Fundraising", value: "General Fundraising"},
    {id: "Awards Ceremony", value: "Awards Ceremony"},
    {id: "Chart", value: "Chart"},
    {id: "Public Relations", value: "Public Relations"},
    {id: "All of These", value: "All of These"},
];

export const clientReleasePHTList = [
    {id: "Diagnosis/Diagnostic information", value: "Diagnosis/Diagnostic information"},
    {id: "Transfer/Termination Summary", value: "Transfer/Termination Summary"},
    {id: "Initial Evaluation/History", value: "Initial Evaluation/History"}, 
    {id: "Progress Reports", value: "Progress Reports"},
    {id: "Treatment Plan/Updates", value: "Treatment Plan/Updates"}, 
    {id: "Pertinent Discharge Summary", value: "Pertinent Discharge Summary"},
    {id: "Psychiatric Notes/Reports", value: "Psychiatric Notes/Reports"}, 
    {id: "Psychotherapy Notes", value: "Psychotherapy Notes"},
    {id: "HIV Test Status/Program Information", value: "HIV Test Status/Program Information"}, 
    {id: "Other", value: "Other"},
];

// {id: "", value: ""},

export const acpList = [
    { acpListTitle: "Bio Social Assessment", acpListDate: ""},
    { acpListTitle: "Mental Health Assessment", acpListDate: ""},
    // { acpListTitle: "Care and Coordination Plan (72 Hours of Arrival)", acpListDate: ""},
    // { acpListTitle: "Archived Mental Health Documentation", acpListDate: ""}
];

export const finList = [
    {id: "Cal Works:", value: "", var:"clientCalWorks"},
    {id: "Employment:", value: "", var:"clientEmployment"},
    {id: "Food Stamps:", value: "", var:"clientFoodStamps"},
    {id: "Widow Benefits:", value: "", var:"clientWidowBen"},
    {id: "Child Support:", value: "", var:"clientCS"},
    {id: "General Relief:", value: "", var:"clientGenRelief"},
    {id: "SSI:", value: "", var:"clientSSI"},
    {id: "SSDI:", value: "", var:"clientSSDI"},
    {id: "TANF:", value: "", var:"clientTANF"},
    {id: "Workers Comp:", value: "", var:"clientWorkComp"},
    {id: "Unemployment:", value: "", var:"clientUnEmp"},
    {id: "Veterans Benefits:", value: "", var:"clientVetBen"},
    {id: "State Disability:", value: "", var:"clientStDis"},
    {id: "Inheritance:", value: "", var:"clientInherit"},
    {id: "Other Income", value: "", var:"clientOtherInc"},
];

export const encTypeList = [
    {id: "Summary", value: "Summary"},
    {id: "1 on 1", value: "1 on 1"},
    {id: "Group", value: "Group"},
    {id: "Collaborative", value: "Collaborative"},
    {id: "Consult", value: "Consult"},
    {id: "Crisis", value: "Crisis"},
    {id: "Intervention", value: "Intervention"},
];

export const hhhSiteList = [ 
    // {id: "41st", value: "41st"},
    {id: "97th", value: "97th"},
    {id: "104th", value: "104th"},
    {id: "238th", value: "238th"},
    {id: "Downey", value: "Downey"},
    {id: "Heritage House", value: "Heritage House"},
    {id: "Northridge", value: "Northridge"},
    {id: "Pacific", value: "Pacific"},
    // {id: "South Harmony", value: "South Harmony"},
    {id: "Casa Amore", value: "Casa Amore"},
    {id: "Eubanks", value: "Eubanks"},
    {id: "Heart Haven", value: "Heart Haven"},
    {id: "Hope Haven", value: "Hope Haven"},
    {id: "Faith Haven", value: "Faith Haven"}
];

export const section4List2 = [
    { section4Title: 'Initial Assessment', section4Date: '' },
    { section4Title: 'Bio-Social Assessment', section4Date: '' },
    { section4Title: 'Mental Health Assessment', section4Date: '' },
    { section4Title: 'Re-Assessment', section4Date: '' },
    { section4Title: 'Employment Screening', section4Date: '' },
    { section4Title: 'Housing Application', section4Date: '' },
    { section4Title: 'Benefits Application', section4Date: '' },
    { section4Title: 'Section 3 Archive', section4Date: '' }
];

// Programs a client can be in (the same agencies as the Section 1 Referrals tab).
// Keep in step with PROGRAMS in backend/utils/clientStatus.js.
export const programList = [
    {value: "LAHSA", label: "LAHSA"},
    {value: "ODR", label: "ODR"},
    {value: "DHS", label: "DHS"},
    {value: "DMH", label: "DMH"}
];

export const hhhSiteList2 = [
    // {value: "41st", label: "41st"},
    {value: "97th", label: "97th"},
    {value: "104th", label: "104th"},
    {value: "238th", label: "238th"},
    {value: "Downey", label: "Downey"},
    {value: "Heritage House", label: "Heritage House"},
    {value: "Northridge", label: "Northridge"},
    {value: "Pacific", label: "Pacific"},
    // {value: "South Harmony", label: "South Harmony"},
    {value: "Casa Amore", label: "Casa Amore"},
    {value: "Eubanks", label: "Eubanks"},
    {value: "Heart Haven", label: "Heart Haven"},
    {value: "Hope Haven", label: "Hope Haven"},
    {value: "Faith Haven", label: "Faith Haven"}

    // { v: '41st', label: '41st Street' },
    // { value: '97th', label: '97th Street' },
    // { value: '104th', label: '104th' },
    // { value: '238th', label: '238th' },
    // { value: 'Pacific', label: 'Pacific Avenue' },
    // { value: 'Heritage House', label: 'Heritage House' },
    // { value: 'Heart Haven', label: 'Heart Haven' },
    // { value: 'Hope Haven', label: 'Hope Haven' },
    // { value: 'Eubanks', label: 'Eubanks' },
    // { value: 'Casa Amore', label: 'Casa Amore' },
    // { value: '', label: '' },
    // { value: '', label: '' },
    // { value: 'Northridge', label: 'Northridge' },
    // { value: 'Downtown', label: 'Downtown Office' },
    // { value: 'Mobile', label: 'Mobile Unit' },
    // { value: 'Community', label: 'Community Location' }
];

export const cmNoteType = [
    { value: 'Summary', label: 'Summary' },
    { value: 'Individual', label: 'Individual' },
    { value: 'Intake', label: 'Intake' },
    { value: 'Discharge', label: 'Discharge' },
    { value: 'Crisis', label: 'Crisis' },
    { value: 'Case Conference', label: 'Case Conference' },
    { value: 'MHA', label: 'MHA' },
    { value: 'Care Plan', label: 'Care Plan' },
    { value: 'Group', label: 'Group' },
    // { value: '', label: '' },
];


export const srcSiteList = ["", "Arlington-LA","Arroyo","East LA","Lakeview Terrace","Long Beach 4th", "Motel 6","Percy","Torrance-Cabrillo"];

export const allergyList = [ 
    // No Allergies Option
    { id: 'No Known Allergies', value: 'No Known Allergies' },
    { id: 'NKDA', value: 'NKDA (No Known Drug Allergies)' },
    
    // Common Drug Allergies
    { id: 'Penicillin', value: 'Penicillin' },
    { id: 'Amoxicillin', value: 'Amoxicillin' },
    { id: 'Ampicillin', value: 'Ampicillin' },
    { id: 'Sulfa Drugs', value: 'Sulfa Drugs (Sulfonamides)' },
    { id: 'Cephalosporins', value: 'Cephalosporins' },
    { id: 'Tetracycline', value: 'Tetracycline' },
    { id: 'Erythromycin', value: 'Erythromycin' },
    { id: 'Ciprofloxacin', value: 'Ciprofloxacin (Cipro)' },
    { id: 'Aspirin', value: 'Aspirin' },
    { id: 'Ibuprofen', value: 'Ibuprofen (NSAIDs)' },
    { id: 'Codeine', value: 'Codeine' },
    { id: 'Morphine', value: 'Morphine' },
    { id: 'Oxycodone', value: 'Oxycodone' },
    { id: 'Hydrocodone', value: 'Hydrocodone' },
    { id: 'Tramadol', value: 'Tramadol' },
    { id: 'Vancomycin', value: 'Vancomycin' },
    { id: 'Contrast Dye', value: 'Contrast Dye (Iodine)' },
    { id: 'Anesthesia', value: 'Anesthesia (Local or General)' },
    { id: 'Anticonvulsants', value: 'Anticonvulsants' },
    { id: 'Insulin', value: 'Insulin' },
    { id: 'Statins', value: 'Statins (Cholesterol Medications)' },
    
    // Food Allergies
    { id: 'Peanuts', value: 'Peanuts' },
    { id: 'Tree Nuts', value: 'Tree Nuts (Almonds, Walnuts, etc.)' },
    { id: 'Milk/Dairy', value: 'Milk/Dairy Products' },
    { id: 'Eggs', value: 'Eggs' },
    { id: 'Wheat/Gluten', value: 'Wheat/Gluten' },
    { id: 'Soy', value: 'Soy Products' },
    { id: 'Fish', value: 'Fish' },
    { id: 'Shellfish', value: 'Shellfish (Shrimp, Crab, Lobster)' },
    { id: 'Sesame', value: 'Sesame' },
    { id: 'Sulfites', value: 'Sulfites' },
    { id: 'Food Dyes', value: 'Food Dyes/Additives' },
    
    // Environmental/Other Allergies
    { id: 'Latex', value: 'Latex' },
    { id: 'Adhesive Tape', value: 'Adhesive/Tape' },
    { id: 'Bee Stings', value: 'Bee Stings/Venom' },
    { id: 'Wasp Stings', value: 'Wasp Stings' },
    { id: 'Fire Ants', value: 'Fire Ants' },
    { id: 'Pollen', value: 'Pollen (Seasonal)' },
    { id: 'Dust Mites', value: 'Dust Mites' },
    { id: 'Mold', value: 'Mold/Mildew' },
    { id: 'Pet Dander - Cats', value: 'Pet Dander (Cats)' },
    { id: 'Pet Dander - Dogs', value: 'Pet Dander (Dogs)' },
    { id: 'Perfumes/Fragrances', value: 'Perfumes/Fragrances' },
    { id: 'Smoke', value: 'Smoke/Tobacco' },
    
    // Other/Miscellaneous
    { id: 'Other Drug Allergy', value: 'Other Drug Allergy (Specify in Notes)' },
    { id: 'Other Food Allergy', value: 'Other Food Allergy (Specify in Notes)' },
    { id: 'Other Environmental', value: 'Other Environmental (Specify in Notes)' }
];

// export const allergyList = [ 
//     {value: "No Allergies", label: "No Allergies"},
//     {value: "Drug Allergy", label: "Drug Allergy"},
//     {value: "Food Allergy", label: "Food Allergy"},
//     {value: "Insect Allergy", label: "Insect Allergy"},
//     {value: "Latex Allergy", label: "Latex Allergy"},
//     {value: "Mold Allergy", label: "Mold Allergy"},
//     {value: "Pet Allergy", label: "Pet Allergy"},
//     {value: "Pollen Allergy", label: "Pollen Allergy"}
// ];

export const locList = [
    { value: 'Alert/ Awake', label: 'Alert/ Awake' },
    { value: 'Lethargic', label: 'Lethargic' },
    { value: 'Comatose', label: 'Comatose' }
];

export const orientedToList = [
    { value: 'Person', label: 'Person' },
    { value: 'Place', label: 'Place' },
    { value: 'Time', label: 'Time' },
    { value: 'Situation', label: 'Situation' },
];

export const tList = [
    { value: 'Oral', label: 'Oral' },
    { value: 'Axillary', label: 'Axillary' },
    { value: 'Tympanic', label: 'Tympanic' },
    { value: 'Rectal', label: 'Rectal' },
];

export const pList = [
    { value: 'Regular', label: 'Regular' },
    { value: 'Irregular', label: 'Irregular' },
    { value: 'Bounding', label: 'Bounding' },
    { value: 'Weak', label: 'Weak' },
];

export const rList = [
    { value: 'Regular', label: 'Regular' },
    { value: 'Irregular pattern', label: 'Irregular pattern' },
];

export const orientedToRoomList = [
    { value: 'Unable to orient', label: 'Unable to orient' },
    { value: 'Facility & Staff', label: 'Facility & Staff' },
    { value: 'Room/Call light', label: 'Room/Call light' },
    { value: 'Meal-times/Menu', label: 'Meal-times/Menu' },
    { value: 'Activity Schedule', label: 'Activity Schedule' }
];
export const tubList = [
    { value: '', label: '' },
    { value: '', label: '' },
];
export const allergiesList = [
    { value: 'Drug Allergy', label: 'Drug Allergy' },
    { value: 'Food Allergy', label: 'Food Allergy' },
    { value: 'Insect Allergy', label: 'Insect Allergy' },
    { value: 'Latex Allergy', label: 'Latex Allergy' },
    { value: 'Mold Allergy', label: 'Mold Allergy' },
    { value: 'Pet Allergy', label: 'Pet Allergy' },
    { value: 'Pollen Allergy', label: 'Pollen Allergy' }
];

/*export const locList = [
    { value: '', label: '' },
    { value: '', label: '' },
];*/


export const behContractList = [
    { behContractListTitle: "First Offense", behContractListPun: "Written Reprimand"},
    { behContractListTitle: "Second Offense", behContractListPun: "3 Day Block Out"},
    { behContractListTitle: "Third Offense", behContractListPun: "7 Day Block Out"},
    { behContractListTitle: "Fourth Offense", behContractListPun: "3 Days Out of Facility – In Shelter Downtown LA"},
    { behContractListTitle: "Fifth Offense", behContractListPun: "CEO determines if patient should be moved in order to enhance their chances at growth and being housed"}
];

export const section1List = [
    {s1ListTitle: "Client Profile Face Sheet (Annual)", s1ListDate: ""},
    {s1ListTitle: "Photocopy of Picture ID", s1ListDate: ""},
    {s1ListTitle: "Photocopy of Social Security Card (if US Citizen)", s1ListDate: ""},
    {s1ListTitle: "Photocopy of Medical Insurance Card", s1ListDate: ""},
    {s1ListTitle: "DHS Medi-Cal Whole Person Care LA Program", s1ListDate: ""},
    {s1ListTitle: "Verification of Income", s1ListDate: ""},
    {s1ListTitle: "TB Clearance", s1ListDate: ""},
    {s1ListTitle: "DHS Exit Form", s1ListDate: ""}
    ];

export const gadList = [
    "",
    "Not At All",
    "Several Days",
    "Over Half the Days",
    "Nearly Every Day"
];

export const gadDifList = [ "", "Not Difficult at All","Somewhat Difficult","Very Difficult","Extremely Difficult",
];


export const gadQuestList = [
    "Feeling nervous, anxious, or on edge",
    "Not being able to stop or control worrying",
    "Worrying too much about different things",
    "Trouble relaxing","Being so restless that it’s hard to sit still",
    "Becoming easily annoyed or irritable",
    "Feeling afraid as if something awful might happen"
];
export const lbList =
    [
        ['Name', 'History of Homelessness and Housing', 'Financial & Employment Information'],
        ['Date of Birth', 'Veterans Status', 'Non-cash Information'],
        ['Social Security Number', 'Assessment Information', 'Program Objective & Outcome'],
        ['Demographic Information such as gender, race and ethnicity)', 'Case Manager', 'Services & Referral Information'],
        ['Driver’s License or ID Number & State', 'Case Notes and/or Client Notes', 'History of Domestic Violence'],
        ['Contact & Emergency Contact Information', 'Basic Disabling Conditions & Medical Information', 'Documents Received'],
        ['Household Composition', 'Use of Crisis Services, Hospitals and Jail', 'Photo other likeness (if included)']
    ];

export const section6List = [
    {
        section6Title: "Case Manager IDT Note", section6Date: ""
    },
    {
        section6Title: "Miscellaneous Documentation", section6Date: ""
    },
    {
        section6Title: "Personal Inventory", section6Date: ""
    },
    {
        section6Title: "Discharge", section6Date: ""
    }
];
export const inventoryClothingList = [
    { name: "BELTS / SUSPENDERS CASH", qty: "", date:""},{ name: "BILLFOLD / WALLETS", qty: "", date:""},{ name: "BLOUSE", qty: "", date:""},{ name: "SHIRTS", qty: "", date:""},{ name: "BRASSIERES", qty: "", date:""},{ name: "COATS", qty: "", date:""},
    { name: "COMB / BRUSH", qty: "", date:""},{ name: "CONTACT LENSES", qty: "", date:""},{ name: "DRESSES", qty: "", date:""},{ name: "JACKETS", qty: "", date:""},{ name: "GIRDLES", qty: "", date:""},{ name: "GLASSES", qty: "", date:""},
    { name: "GLOVES", qty: "", date:""},{ name: "HANDKERCHIEFS", qty: "", date:""},{ name: "HATS", qty: "", date:""},{ name: "HOSE", qty: "", date:""},{ name: "HOUSECOATS / ROBES", qty: "", date:""},{ name: "NIGHTGOWNS", qty: "", date:""},
    { name: "PAJAMAS", qty: "", date:""},{ name: "OVERNIGHT CASE", qty: "LUGGAGE", date:""},{ name: "PURSE", qty: "", date:""},{ name: "SCARFS", qty: "", date:""},{ name: "ELECTRIC RAZOR", qty: "", date:""},{ name: "SHOES", qty: "", date:""},
    { name: "SKIRTS", qty: "", date:""},{ name: "SLACKS", qty: "", date:""},{ name: "SLIPPERS", qty: "", date:""},{ name: "SLIPS", qty: "", date:""},{ name: "SOCKS", qty: "", date:""},{ name: "SPORTS JACKET", qty: "", date:""},
    { name: "SUITS", qty: "", date:""},{ name: "SWEATERS", qty: "", date:""},{ name: "SWEATSUITS", qty: "", date:""},{ name: "TIES", qty: "", date:""},{ name: "UNDERSHIRT", qty: "", date:""},{ name: "UNDERWEAR", qty: "", date:""}
];

export const inventorySpecList = [
    { name: "CASH", qty: "", date:""},{ name: "CREDIT CARDS / DEBIT CARDS", qty: "", date:""},{ name: "CHECKS", qty: "", date:""},{ name: "JEWELRY", qty: "", date:""}
];

export const inventoryAssistList = [
    { name: "COMMODES", qty: "", date:""},{ name: "CRUTCHES", qty: "", date:""},{ name: "DENTURES UPPER - FULL", qty: "", date:""},{ name: "DENTURES UPPER - PARTIAL", qty: "", date:""},{ name: "DENTURES LOWER - FULL", qty: "", date:""},{ name: "DENTURES LOWER - PARTIAL", qty: "", date:""},
    { name: "PROSTHESIS", qty: "", date:""},{ name: "WALKER", qty: "", date:""},{ name: "CANE", qty: "", date:""},{ name: "WHEELCHAIR", qty: "", date:""}
];


export const housingList = [ 
    { value: 'Section 8', label: 'Section 8' },
    { value: 'Shelter Plus Care', label: 'Shelter Plus Care' },
    { value: 'SRO', label: 'SRO' }
];
export const insList = [ "Medi-Cal", "Medicare", "HMO", "Private" ];
export const assistList = [ "","Self", "Partial Assistance", "Complete Assistance"];
export const famList = ["","Mother", "Father", "Other"];
export const famEconList = ["","Poverty level (on welfare)","Middle Class","Upper Middle Class","Wealthy"]
export const gfpList = ["","Good","Fair","Poor"];
export const relList = ["","Healthy/Typical","Strained","Unhealthy/Poor"];
export const mhList = [
    { value: 'Anxiety', label: 'Anxiety' },
    { value: 'Depression', label: 'Depression' },
    { value: 'Bipolar', label: 'Bipolar' },
    { value: 'Schizophrenia', label: 'Schizophrenia' },
    { value: 'Personality Disorder', label: 'Personality Disorder' },
    { value: 'Other:', label: 'Other:' }
];

// Legacy (pre-FY2024) race list, no longer shown on intake. Kept so old values in
// Clients.clientRace still make sense; see hmisRaceEthnicityList below.
export const clientRaceList = [
    "",
    "White",
    "Black or African-American",
    "Asian",
    "American Indian or Alaskan Native",
    "Native Hawaiian or other Pacific Islander",
    "Client doesn’t know",
    "Client refused",
    "Data not collected"
];

// ---------------------------------------------------------------------------
// HUD FY 2026 HMIS Data Standards (effective Oct 1, 2025). Keep in step with
// src/backend/utils/hmisDataStandards.js (a backend test checks they match).
// Confirm local LA HMIS picklists with the LAHSA HMIS lead before changing.
// ---------------------------------------------------------------------------
export const hmisMissingResponses = [
    "Client doesn't know",
    "Client prefers not to answer",
    "Data not collected",
];

// 3.04 Race and Ethnicity: select all that apply. A missing-data response can't be
// combined with any other. Saved as one string joined with "|".
export const hmisRaceEthnicityList = [
    "American Indian, Alaska Native, or Indigenous",
    "Asian or Asian American",
    "Black, African American, or African",
    "Hispanic/Latina/o",
    "Middle Eastern or North African",
    "Native Hawaiian or Pacific Islander",
    "White",
    ...hmisMissingResponses,
];
export const hmisRaceEthnicitySeparator = "|";

// 3.08 Disabling Condition
export const hmisDisablingConditionList = ["", "No", "Yes", ...hmisMissingResponses];

// 3.917 Prior Living Situation (Type of Residence), grouped as in HUD Appendix A
export const hmisPriorLivingSituationGroups = [
    {
        group: "Homeless situations",
        options: [
            "Place not meant for habitation (e.g., a vehicle, an abandoned building, bus/train/subway station/airport or anywhere outside)",
            "Emergency shelter, including hotel or motel paid for with emergency shelter voucher, Host Home shelter",
            "Safe Haven",
        ],
    },
    {
        group: "Institutional situations",
        options: [
            "Foster care home or foster care group home",
            "Hospital or other residential non-psychiatric medical facility",
            "Jail, prison, or juvenile detention facility",
            "Long-term care facility or nursing home",
            "Psychiatric hospital or other psychiatric facility",
            "Substance abuse treatment facility or detox center",
        ],
    },
    {
        group: "Temporary housing situations",
        options: [
            "Transitional housing for homeless persons (including homeless youth)",
            "Residential project or halfway house with no homeless criteria",
            "Hotel or motel paid for without emergency shelter voucher",
            "Host Home (non-crisis)",
            "Staying or living in a friend's room, apartment, or house",
            "Staying or living in a family member's room, apartment, or house",
        ],
    },
    {
        group: "Permanent housing situations",
        options: [
            "Rental by client, no ongoing housing subsidy",
            "Rental by client, with ongoing housing subsidy",
            "Owned by client, with ongoing housing subsidy",
            "Owned by client, no ongoing housing subsidy",
        ],
    },
    { group: "Other", options: [...hmisMissingResponses] },
];

// 3.917 Length of stay in prior living situation
export const hmisPriorLivingLOSList = [
    "",
    "One night or less",
    "Two to six nights",
    "One week or more, but less than one month",
    "One month or more, but less than 90 days",
    "90 days or more, but less than one year",
    "One year or longer",
    ...hmisMissingResponses,
];

export const edList = [
    "",
    "Mainstream",
    "Home/Independent Study",
    "Special Education"
];

export const substanceAbuseOften  = [
    "",
    "Daily",
    "Few times/week",
    "1x/week or less",
    "1x/month or less"
];

export const clientDiet = [
    {value: "Regular", label: "Regular"},
    {value: "Low Fat", label: "Low Fat"},
    {value: "Low Salt", label: "Low Salt"},
    {value: "Diabetic", label: "Diabetic"},
    {value: "Pureed", label: "Pureed"},
    {value: "Increased Calorie Intake", label: "Increased Calorie Intake"},
    {value: "Other", label: "Other"}
];

export const substanceAbuseUse  = [
    "","yes",
    "no", "past"
];

export const cesClientPossession = [
    "",
    "Birth Certificate",
     "Certificate of Disability",
     "DD214 (Veterans Only)",
     "Driver’s License / CA ID",
     "Homeless Verification",
     "Proof of Residency",
     "Reference Letter",
     "Social Security Card",
     "TB Certification",
     "Verification of Income",
     "VA Release",
     "LACDMH 677 Authorization Consent",
     "DHS Pre-release",
     "Other"
];

export const cesAddressType = [
    "",
    "Home",
     "Work",
     "School",
     "Mailing",
     "Emergency",
     "Father",
     "Mother",
     "Spouse",
     "Temporary",
     "Other",
     "Legal Guardian",
     "Message",
     "Management Company",
     "Forwarding Address"
];

export const cesRelHoH = [
    "",
    "Self (head of household)",
     "Head of household’s child",
     "Head of Household’s spouse or partner",
     "Head of household’s other relation member",
     "Other: non-relation member"
];

export const cesHousingStatus = [
    "",
    "Category 1 – Homeless",
     "Category 2 – At immininent risk of losing housing",
     "Category 3 – Homeless only under federal statutes",
     "Category 4 – Fleeing domestic violence",
     "At-risk of homelessness",
     "Stably housed",
     "Client doesn’t know",
     "Client refused",
     "Data not collected"
    ];

export const homelessSit = [
    "",
    "One night or less",
    "Two to six nights",
    "One week or more, but less than one month",
    "One month or more, but less than 90 days",
    "90 days or more, but less than one year",
    "One Year or Longer",
    "Client Doesn’t Know",
    "Client Refused",
    "Data Not Collected"
];

export const homelessSitOther = [
    "",
    "Client Doesn’t Know",
    "Client Refused",
    "Data Not Collected"
];

export const homelessLitSit = [
    "",
    "Place not meant for habitation (e.g., a vehicle, an abandoned building, bus/train/subway station/airport or anywhere outside)",
    "Emergency shelter, including hotel or motel paid for with emergency shelter voucher, or RHY-funded Host Home shelter",
    "Safe Haven",
    "Interim Housing"
];

export const homelessInstSit = [
    "",
    "Foster care home or foster care group home",
    "Hospital or other residential non-psychiatric medical facility",
    "Jail, prison or juvenile detention facility",
    "Long-term care facility or nursing home",
    "Psychiatric hospital or other psychiatric facility",
    "Substance abuse treatment facility or detox center"
    ];

export const homelessTransSit = [
    "",
    "Hotel or motel paid for without emergency shelter voucher",
    "Owned by client, no ongoing housing subsidy",
    "Owned by client, with ongoing housing subsidy",
    "Permanent housing (other than RRH) for formerly homeless persons",
    "Rental by client, no ongoing housing subsidy",
    "Rental by client, with other ongoing housing subsidy",
    "Rental by client, with VASH subsidy",
    "Rental by client, with GPD TIP subsidy",
    "Rental by client, with RRH or equivalent subsidy",
    "Rental by client, with HCV voucher (tenant or project based)",
    "Rental by client, in a public housing unit",
    "Residential project or halfway house with no homeless criteria",
    "Staying or living in a family member's room, apartment or house",
    "Staying or living in a friend’s room, apartment or house",
    "Transitional housing for homeless persons (including homeless youth)"
];

export const clientMentalStatus = [
    "",
    "Unconfirmed; presumptive or self-report",
    "Confirmed through assessment and clinical evaluation",
    "Confirmed by prior evaluation or clinical records"
];
export const clientChronicHomeless = [
    "",
    "Not chronic homesless",
    "Chronic homeless (cont 1 year or more)",
    "Chronic homeless (4 or more in 3 years)"
];

export const clientIPV = [
    "",
    "Within the past three months",
    "Three to six months ago (excluding six months exactly)",
    "From six to one year ago (excluding one year exactly)",
    "One year ago or more",
    "Client Refused","Client Doesn’t know",
    "Data Not Collected"
];

export const clientDisableSummary = [
    "",
    "Physical disability",
    "Developmental disability",
    "Chronic health condition",
    "HIV/AIDS",
    "Mental health condition",
    "Substance abuse"
];

export const ynd = [
    "",
    "Yes",
    "No",
    "Undetermined",
    "Client Refused","Client Doesn’t know",
    "Data Not Collected"
];

export const clientSexuality = [
    "",
    "Heterosexual",
    "Gay",
    "Lesbian",
    "Bisexual",
    "Questioning/Unsure",
    "Other (Specify:___________)",
    "Client Doesn’t Know",
    "Client Refused",
    "Data Not Collected"
];

export const clientEmployLooking = [
    "",
    "Looking for work",
    "Not looking for work",
    "Unable to work",

];

export const clientEmploy = [
    "",
    "Full-time",
    "Part-time",
    "Seasonal/Sporadic (including day labor)",

];

export const clientIncSource = [
     "",
    "Earned Income (employment wages / cash)",
    "Temporary Assistance for Needy Families(CalWorks)",
    "Unemployment Insurance",
    "General Assistance (GA) / General Relief (GR)",
    "Supplemental Security Income (SSI)",
    "Retirement Income from Social Security ",
    "Social Security Disability Insurance (SSDI)",
    "Pension or retirement income from a former job",
    "VA Service-Connected Disability Compensation",
    "Child Support",
    "VA Non-Service-Connected Disability Pension",
    "Alimony and other spousal support",
    "Private Disability Insurance",
    "Other Source",
    "Worker’s Compensation",
    "Other source (Specify:__________)"
];

export const clientIncome = [
    "",
    "GR Form",
    "Pay Stub",
    "Utility Allowance",
    "Child Support Forms",
    "Social Security Forms",
    "SSI Forms",
    "CalWORKs Form",
    "Unemployment Insurance Forms",
    "W-2 Forms",
    "SSDI Form",
    "Workmans Comp",
    "Self Employment Docs",
    "Pension Letter/Stub",
    "Unemployment Forms",
    "Self Declaration",
    "Employer Printout/Letter",
    "VA Documentation",
    "Other source (Specify:__________)"
];

export const clientNonCash = [
    "",
    "Food Stamps/CalFresh (Supplemental Nutrition Assistance Program, SNAP)",
    "WIC (Special Supplemental Nutrition Program for Women, Infants, and Children)",
    "CalWorks child care services",
    "CalWorks transportation services",
    "Other CalWorks-funded services",
    "Other source (Specify:__________)"
];

export const clientHealthINS = [
    "",
    "Applied; decision pending",
    "Applied; client not eligible",
    "Client did not apply",
    "Insurance type N/A for this client",
    "Client doesn’t know",
    "Client refused",
    "Data not collected"
];

export const clientHealthINSProv = [
    "",
    "Health Net",
    "Molina",
    "My Health LA (DHS)",
    "Anthem Blue Cross",
    "Kaiser Permanente",
    "VA",
    "L.A. Care",
    "Care 1st Health Plan",
    "Other",
    "Unknown"
];

export const drugAlcoholProb = [
    "",
    "Alcohol",
    "Drug",
    "Both",
    "No",
    "Undetermined",
    "Client Refused","Client Doesn’t know",
    "Data Not Collected"
];

export const militaryList = [
    {id: "Army", value: "Army"},{id: "Marines", value: "Marines"},
    {id: "Navy", value: "Navy"},{id: "Coast Guard", value: "Coast Guard"},
    {id: "Air Force", value: "Air Force"},{id: "Client doesn’t know", value: "Client doesn’t know"},
    {id: "Client refused", value: "Client refused"},{id: "", value: "Data not collected"}
];

export const militaryDischargeList = [
    {id: "Honorable", value: "Honorable"},{id: "General under honorable conditions", value: "General under honorable conditions"},
    {id: "Dishonorable", value: "Dishonorable"},{id: "Uncharacterized", value: "Uncharacterized"},
    {id: "Under other than honorable conditions (OTH)", value: "Under other than honorable conditions (OTH)"},{id: "Bad conduct", value: "Bad conduct"},
    {id: "Client doesn’t know", value: "Client doesn’t know"}, {id: "Client refused", value: "Client refused"},{id: "", value: "Data not collected"}
];

export const ssnQuality = [
    {id: "Full SSN reported", value: "Full SSN reported"},{id: "Approximate or partial SSN reported", value: "Approximate or partial SSN reported"},
    {id: "Client doesn’t know", value: "Client doesn’t know"}, {id: "Client refused", value: "Client refused"},{id: "", value: "Data not collected"}
];

export const test = [
    {id: "Full name reported", value: "Full name reported"},{id: "Partial, street name, or code name reported", value: "Partial, street name, or code name reported"},
    {id: "Client doesn’t know", value: "Client doesn’t know"}, {id: "Client refused", value: "Client refused"},{id: "", value: "Data not collected"}
];

export const times = [
    "",
    "0 times",
    "1 times",
    "2 times",
    "3 times",
    "4 times",
    "5 or more times",
    "Client Doesn’t Know",
    "Client Refused"
];

export const weeksToMonths = [
    "","Less than a week", "1 week – 3 months", "3 – 6 months","6 months to 1 year","1 – 2 years", "2 years or more",
    "Client doesn’t know","Client refused"
];
export const amountOfTimes = [
    {id: "0", value: "0"},{id: "1", value: "1"},{id: "2", value: "2"},{id: "3", value: "3"},
    {id: "4", value: "4"},{id: "5 or more", value: "5 or more"},{id: "Client doesn’t know", value: "Client doesn’t know"},{id: "Client refused", value: "Client refused"}
];
export const amountOfMonths = [
    "","0","1","2","3","4","5","6","7","8","9","10","11","12 or more","Client Doesn’t Know","Client Refused","Data Not Collected"
];

export const communityList = [
    "","SPA 1 – Antelope Valley","SPA 2 – San Fernando Valley",
    "SPA 3 – San Gabriel Valley","SPA 4 – Metro/Central LA",
    "SPA 5 – West LA","SPA 6 – South LA",
    "SPA 7 – Southeast / East LA","SPA 8 – South Bay",
    "Outside of LA County"
];

export const spa1Reg = ["","Lancaster","Palmdale","Other"];
export const spa1City = ["","Lancaster","Palmdale","Acton","Angeles National Forest","Bouquet Canyon","Del Sur",
    "Desert View Highlands","Elizabeth Lake","Hi Vista","Juniper Hills","Lake Los Angeles","Leona Valley","Littlerock","Llano","Pearblossom",
    "Quartz Hill","Santa Clarita Valley","South Edwards","Sun Village","West Antelope Valley"
];

export const spa2RegNorth = [
    "North"
];
export const spa2CityNorth = [
    "",
    "Santa Clarita",
    "Saugus",
    "Newhall",
    "Canyon Country",
    "Granada Hills",
    "Sylmar",
    "Castaic",
    "Valencia",
    "Val Verde",
    "San Fernando",
    "Sand Canyon"
];
export const spa2RegWest = ["West"];
export const spa2CityWest = [
    "",
    "Woodland Hills",
    "Winnetka",
    "Calabasas",
    "Agoura Hills",
    "Chatsworth",
    "Reseda",
    "Porter Ranch",
    "Canoga Park",
    "West Hills",
    "Westlake Village",
    "Hidden Hills",
    "Tarzana",
    "Warner Center"
];
export const spa2RegCen = ["Central"];
export const spa2CityCen = [
    "",
    "Van Nuys",
    "Lake Balboa",
    "Valley Glen",
    "Sherman Oaks",
    "Encino",
    "Panorama City",
    "Studio City",
    "Valley Village",
    "Northridge",
    "North Hills"
];
export const spa2RegEast = [
    "East"
];
export const spa2CityEast = [
    "",
    "North Hollywood",
    "Sunland",
    "Tujunga",
    "Pacoima",
    "Shadow Hills",
    "Arleta",
    "Lakeview Terrace",
    "Mission Hills",
    "Granada Hills",
    "Sun Valley"
];
export const spa2RegGlen = [ "Glendale"];
export const spa2CityGlen = [
    "",
    "Burbank",
    "Universal City",
    "La Crescenta",
    "La Canada",
    "Glendale",
    "Flintridge",
    "Toluca Lake"
];

export const spa3RegWest = ["West"];
export const spa3CityWest = [
    "",
    "Pasadena",
    "Altadena",
    "San Marino",
    "Monrovia",
    "Arcadia",
    "San Gabriel",
    "South Pasadena",
    "Alhambra",
    "Sierra Madre",
    "Monterey Park",
    "Duarte",
    "Bradbury"
];

export const spa3RegCen = ["Central"];
export const spa3CityCen = [
    "",
    "El Monte","South El Monte","Irwindale","Baldwin Park","Azusa","Covina","West Covina","La Puente","Rosemead",
    "Temple City","Hacienda Heights","Glendora"
];

export const spa3RegEast = ["East"];
export const spa3CityEast = [
    "",
    "San Dimas","La Verne","Claremont","Pomona","Diamond Bar","Walnut","Industry","Rowland Heights"
];

export const spa4Reg = ["","Downtown","Hollywood","North East LA","Silverlake/Westlake Central","Mid-Wilshire"];
export const spa4CityDown = ["","Downtown"];
export const spa4CityHolly = ["","Hollywood","East Hollywood","Los Feliz","Hollywood Hills","West Hollywood"];
export const spa4CityNELA = ["","Eagle Rock","El Sereno","Glassell Park","Cypress Park","Lincoln Heights","Montecito Heights","Chinatown","Hermon","Mount Olympus","Highland Park","Monterey Hills","Atwater Village",
     "Mount Washington","Boyle Heights","East LA"
];
export const spa4CitySilver = ["","Silverlake","Westlake","Korea Town","Echo Park","Pico Union"];
export const spa4CityMW = ["","Park La Brea","Hancock Park","Larchmont District","Wilshire","Mid-City","West Mid-City","Miracle Mile"];

export const spa5Reg = ["","West LA","South"];
export const spa5CityWLA = ["","Bel Air","Beverly Hills","Beverly Crest","Beverly Glen","Brentwood","Century City","Holmby Hills","Pacific Palisades","Malibu","Marina Del Rey","Manchester","Santa Monica","Venice","Westchester",
    "Westwood","Culver City","Palms","Rancho Park","South Robertson","Laurel Canyon","Mar Vista"
];


export const spa6Reg = ["","South","North","South East","West"];
export const spa6CitySouth = ["","Compton","Florence","South Central","South Los Angeles","Rosewood","Willowbrook","Watts"];
export const spa6CityNorth = ["","Crenshaw","Jefferson Park","University Park","Ladera Heights","Baldwin Hills","Leimert Park","Vermont","West Adams"];
export const spa6CitySE= ["","Lynwood","Paramount"];
export const spa6CityWest = ["","Hyde Park","Windsor Hills"];

export const spa7Reg = ["","LCA 1: Central","LCA 2: North","LCA 3: South","LCA 4: Long Beach"];
export const spa7CityCen = ["","Bell","Bell Gardens","Commerce","Cudahy","Huntington Park","Maywood","South Gate","Vernon","County Unincorporated"];
export const spa7CityNorth = ["","La Mirada","La Habra Heights","Montebello","Pico Rivera","Santa Fe Springs","Whittier","County Unincorporated"];
export const spa7CitySouth = ["","Artesia","Bellflower","Cerritos","Downey","Norwalk","County Unincorporated"];
export const spa7CityLB = ["","Hawaiian Gardens","Lakewood","Signal Hill","County Unincorporated"];

export const spa8Reg = ["","Harbor Area","North","Long Beach","Beach Cities"];
export const spa8CityHarbor = ["","Harbor City","Harbor Gateway","Wilmington","San Pedro","Carson","Rolling Hills","West Carson","Torrance","Lomita","Palos Verdes Cities","Avalon"];
export const spa8CityNorth = ["","Inglewood","Lennox","West Athens","Del Aire","Hawthorne","Gardena","Lawndale","Alondra Park","El Segundo"];
export const spa8CityLB = ["","Long Beach"];
export const spa8CityBC = ["","Hermosa Beach","Manhattan Beach","Redondo Beach"];

export const disableFeatures = [
    "","Yes: a mobility unit","Yes: a hearing/vision unit","Yes: a mobility and hearing/vision unit","No"
];
export const clientDisabled = [
    "","A mobility disability (uses a wheelchair, walker, or has difficulty walking)","A hearing disability (deaf or hard of hearing)",
    "A visual disability (blind or low vision)","None of the above"
];

export const dhsHealthHosp = [
    "LAC + USC Med Center","Harbor UCLA Med Center","Olive View Med Center","Rancho Los Amigos"
];
export const dhsHealthAmbCare = [
    "El Monte Comprehensive Health Center","Edward R. Roybal Comprehensive Health Center","H. Claude Hudson Comprehensive Health Center","Hubert H. Humphrey Comprehensive Health Center",
    "Long Beach Comprehensive Health Center","Mid-Valley Comprehensive Health Center"
];

export const dhsHealthCenter = [
    "Antelope Valley Health Center","Bellflower Health Center","Dollarhide Health Center",
    "Glendale Health Center","La Puente Health Center","Lake Los Angeles Health Center","Little Rock Health Center","San Fernando Health Center","South Antelope Valley Health Center",
    "Wilmington Health Center"
];

export const dhsHealthComp = [
    "Martin Luther King, Jr. Outpatient Center",
    "High Desert Regional Health Center"
];

export const clientConditionStatus = [
    "Substance abuse disorder","Physical disability","Mental health disability" , "Developmental disability","Chronic physical"
];
export const statusCitList = [
    "","US Citizen","Legal Resident", "None"
];

export const maritalStatusList = [
    "","Single","Married","Divorced", "Widowed", "Separated"
];

export const religiousPrefList = [
    "","Christian","Muslim/Islam","Catholic","Baptist",
    "Judaism","Buddhism","Other","None"
];

export const identityList = [
    {label: "Valid Government Issued Identification", value:"Valid Government Issued Identification"},
    {label: "Permanent Residence Card", value:"Permanent Residence Card"},
    {label: "Social Security Card", value:"Social Security Card"},
    {label: "Birth Certificate", value:"Birth Certificate"},
    {label: "", value:""},
    {label: "", value:""},
];

export const activitiesList = [
    "","Self","Partial Assistance","Complete Assistance"
];

export const gfp = [
    "","Excellent","Good","Fair","Poor","Very Poor"
];

export const relationshipList = [
    {id: "Healthy/Typical", value: "Healthy/Typical"},{id: "Strained", value: "Strained"},{id: "Unhealthy/Poor", value: "Unhealthy/Poor"}
];

export const howOftenList = [
    {id: "None at all", value: "None at all"},{id: "Few days a week", value: "Few days a week"},{id: "More than half of week", value: "More than half of week"},
    {id: "Nearly Everyday", value: "Nearly Everyday"},{id: "Daily", value: "Daily"}
];

export const sleepPatternList = [
    "","Normal", "Sleep too much","Sleep too little"
];

export const energyLevelList = [
    "","Low","Normal", "High"
];

export const assessmentTypeList = [
    {id: "Phone", value: "Phone"},{id: "Virtual", value: "Virtual"},{id: "In Person", value: "In Person"}
];

export const assessmentLocationList = [
    {id: "Crisis needs assessment", value: "Crisis needs assessment"},{id: "Housing needs assessment", value: "Housing needs assessment"}
];
export const traumaList = [ 
    {value: "Denies history of abuse", label: "Denies history of abuse"},
    {value: "History of physical/sexual/emotional abuse", label: "History of physical/sexual/emotional abuse"},
    {value: "History of sexual assault/rape", label: "History of sexual assault/rape"},
    {value: "Exploitation/Sex Trafficking", label: "Exploitation/Sex Trafficking"},
    {value: "Unwilling to provide information", label: "Unwilling to provide information"},
    {value: "History of intimate partner violence (victim/perpetrator)", label: "History of intimate partner violence (victim/perpetrator)"},
    {value: "History of trauma", label: "History of trauma"}
];

export const statusList = ["Active","Case Closed","Unknown"];
export const riskList = [
    {value: "Thoughts of harming him or herself", label: "Thoughts of harming him or herself"},
    {value: "Thoughts of harming others", label: "Thoughts of harming others"},
    {value: "Denies thoughts", label: "Denies thoughts"},

];
export const substanceList = ["Alcohol","Cocaine/Crack","Marijuana","Heroin","Methadone or Suboxone","Methamphetamine","Speed","LSD","Tobacco","Other"];
export const treatList = ["","Detox","Outpatient","Residential Treatment"];
export const legalList = [ 
    { label:  "No Legal Issues", value: "No Legal Issues"},
    { label:  "Tickets", value: "Tickets"},
    { label:  "Child Custody", value: "Child Custody"},
    { label:  "Divorce", value: "Divorce"},
    { label:  "Conservatorship", value: "Conservatorship"},
    { label:  "Probation (specify)", value: "Probation (specify)"},
    { label:  "Parole (specify)", value: "Parole (specify)"},
    { label:  "Arrests (specify)", value: "Arrests (specify)"},
    { label:  "Other (specify)", value: "Other (specify)"}
];
export const resultInList = ["","Informal Probation","Formal Probation","Parole","No Conditions"];
export const mfList = ["","Misdemeanor","Felony"];

export const needsCol1 = [
    { label:  "Medical", value: "Medical"},
    { label:  "Use of Medical Equipment /Supplies", value: "Use of Medical Equipment /Supplies"},
    { label:  "Mental Health", value: "Mental Health"},
    { label:  "Coping Skills", value: "Coping Skills"},
    { label:  "Medications", value: "Medications"},
    { label:  "Substance Abuse", value: "Substance Abuse"},
    { label:  "Patient/Family Responsibilities in Patient’s Care", value: "Patient/Family Responsibilities in Patient’s Care"},
    { label:  "Education", value: "Education"},
    { label:  "Vocational Skills", value: "Vocational Skills"},
    { label:  "Benefits (e.g. Medi-Cal, GR, SSI, etc.)", value: "Benefits (e.g. Medi-Cal, GR, SSI, etc.)"},
    { label:  "Housing", value: "Housing"},
    { label:  "Personal Hygiene", value: "Personal Hygiene"},
    { label:  "Diet/Nutrition/Oral Health", value: "Diet/Nutrition/Oral Health"},
    { label:  "Living Skills", value: "Living Skills"},
    { label:  "Community Resources", value: "Community Resources"},
    { label:  "Other", value: "Other"},
    
];

export const cmObNone = [
    { value: "None Apparent", label: "None Apparent" }
];

export const cmOb1 = [ 
    { value: "Well Groomed", label:  "Well Groomed"},
    { value: "Average", label:  "Average"},
    { value: "Dirty", label:  "Dirty"},
    { value: "Odorous", label:  "Odorous"}
];
export const cmOb2 = [ 
    { value: "Normal for culture", label:  "Normal for culture"},
    { value: "Little", label:  "Little"},
    { value: "Avoids", label:  "Avoids"},
    { value: "Erratic", label:  "Erratic"}
];
export const cmOb3 = [ 
    { value: "Calm", label:  "Calm"},
    { value: "Restless", label:  "Restless"},
    { value: "Agitated", label:  "Agitated"}
];
export const cmOb4 = [ 
    { value: "Unimpaired", label:  "Unimpaired"},
    { value: "Soft", label:  "Soft"},
    { value: "Slowed", label:  "Slowed"},
    { value: "Mute", label:  "Mute"},
    { value: "Pressured", label:  "Pressured"},
    { value: "Loud", label:  "Loud"},
    { value: "Excessive", label:  "Excessive"},
    { value: "Slurred", label:  "Slurred"},
    { value: "Incoherent", label:  "Incoherent"}
];
export const cmOb5 = [ 
    { value: "Culturally congruent", label:  "Culturally congruent"},
    { value: "Cooperative", label:  "Cooperative"},
    { value: "Guarded/Suspicious", label:  "Guarded/Suspicious"},
    { value: "Overly Dramatic", label:  "Overly Dramatic"},
    { value: "Negative", label:  "Negative"},
    { value: "", label:  ""},
    { value: "", label:  ""},
    { value: "", label:  ""},
    { value: "", label:  ""}
];
export const cmOb6 = [ 
    { value: "Happy", label:  "Happy"},
    { value: "Unhappy", label:  "Unhappy"},
    { value: "Tearful", label:  "Tearful"},
    { value: "Irritable", label:  "Irritable"},
    { value: "Hopeless/Worthless", label:  "Hopeless/Worthless"},
    { value: "Anxious", label:  "Anxious"}
];
export const cmOb7 = [ 
    { value: "Appropriate", label:  "Appropriate"},
    { value: "Labile", label:  "Labile"},
    { value: "Flat", label:  "Flat"},
    { value: "Sad", label:  "Sad"},
    { value: "Worried", label:  "Worried"}
];
export const cmOb8 = [ 
    { value: "Unimpaired", label:  "Unimpaired"},
    { value: "Impaired", label:  "Impaired"}
];
export const cmOb9 = [ 
    { value: "Bizarre", label:  "Bizarre"},
    { value: "Phobic", label:  "Phobic"},
    { value: "Suspicious", label:  "Suspicious"},
    { value: "Obsessive", label:  "Obsessive"},
    { value: "Blames Others", label:  "Blames Others"},
    { value: "Persecutory", label:  "Persecutory"},
    { value: "Assaultive ideas", label:  "Assaultive ideas"},
    { value: "Magical Thinking", label:  "Magical Thinking"},
    { value: "Irrational/Excessive Worry", label:  "Irrational/Excessive Worry"},
    { value: "Sexual Preoccupation", label:  "Sexual Preoccupation"},
    { value: "Excessive/Inappropriate Religiosity", label:  "Excessive/Inappropriate Religiosity"},
    { value: "Excessive/Inappropriate Guilt", label:  "Excessive/Inappropriate Guilt"},
];
export const cmOb10 = [ 
    { value: "None", label:  "None"},
    { value: "Aggressive", label:  "Aggressive"},
    { value: "Uncooperative", label:  "Uncooperative"},
    { value: "Demanding", label:  "Demanding"},
    { value: "Manipulative", label:  "Manipulative"},
];
export const cmOb11 = [ 
    { value: "A-motivational", label:  "A-motivational"},
    { value: "Apathetic", label:  "Apathetic"},
    { value: "Isolated", label:  "Isolated"},
    { value: "Evasive", label:  "Evasive"},
    { value: "Dependent", label:  "Dependent"}
];
export const medCond = [ 
    { value: "Anemia", label:  "Anemia"},
    { value: "GERD", label: "GERD" },
    { value: "Arthritis (Rheumatoid)", label: "Arthritis (Rheumatoid)" },
    { value: "Heart Disease", label: "Heart Disease" },
    { value: "High Blood Pressure", label: "High Blood Pressure" },
    { value: "Asthma", label: "Asthma"  },
    { value: "Heart attack / Cardiac Stent", label:  "Heart attack / Cardiac Stent"},
    { value: "Cancer", label:  "Cancer"},
    { value: "HIV / AIDS", label: "HIV / AIDS" },
    { value: "High Blood Pressure", label:  "High Blood Pressure"},
    { value: "Convulsions/Seizures", label:  "Convulsions/Seizures"},
    { value: "High Cholesterol", label:  "High Cholesterol"},
    { value: "Congestive Heart Failure(CHF)", label:  "Congestive Heart Failure(CHF)"},
    { value: "Liver Disease", label:  "Liver Disease"},
    { value: "Chronic Obstructive Pulmonary Disease (COPD)", label:  "Chronic Obstructive Pulmonary Disease (COPD)"},
    { value: "Renal Failure", label:  "Renal Failure"},
    { value: "Chronic Pain", label:  "Chronic Pain"},
    { value: "Sexually Transmitted Infections", label:  "Sexually Transmitted Infections"},
    { value: "Cirrhosis", label:  "Cirrhosis"},
    { value: "Sickle Cell Anemia", label:  "Sickle Cell Anemia"},
    { value: "Decubitus Ulcers(Bed Sore)/Wound", label:  "Decubitus Ulcers(Bed Sore)/Wound"},
    { value: "Stroke", label:  "Stroke"},
    { value: "Diabetes", label:  "Diabetes"},
    { value: "Thyroid Problem", label:  "Thyroid Problem"},
    { value: "Fractures", label:  "Fractures"},
    { value: "Traumatic Brain Injury", label:  "Traumatic Brain Injury"},
    { value: "Gout", label:  "Gout"}

];

export const medCond2 = [ 
    { value: "Colostomy Bag", label:  "Colostomy Bag"},
    { value: "On-going intravenous therapy", label:  "On-going intravenous therapy"},
    { value: "Feeding Tube", label:  "Feeding Tube"},
    { value: "Wounds that require care", label:  "Wounds that require care"},
    { value: "Tracheotomy", label:  "Tracheotomy"},
    { value: "Incontinent or urine/feces", label:  "Incontinent or urine/feces"},
    { value: "Urinary Catheter", label:  "Urinary Catheter"}
];

export const medCond3 = [ 
    { value: "Hepatitis B", label:  "Hepatitis B"},
    { value: "Hepatitis C", label:  "Hepatitis C"}
];
export const medCond4 = [ 
    { value: 'Syphillis', label: 'Syphillis' },{ value: 'Trichomonas', label: 'Trichomonas' },
    { value: 'Chlamydia', label: 'Chlamydia' },{ value: 'HIV', label: 'HIV' },
    { value: 'Gonorrhea', label: 'Gonorrhea' },{ value: 'Genital Warts', label: 'Genital Warts' },
    { value: 'Herpes', label: 'Herpes' },{ value: 'Other', label: 'Other' },
    { value: 'None', label: 'None' }
]; 


export const medCond5 = [ 
    { value: "Sex without a condom", label: "Sex without a condom"},
    { value: "Non-monogamous", label: "Non-monogamous"},
    { value: "Sex with a prostitute", label: "Sex with a prostitute"},
    { value: "Men having sex with men", label: "Men having sex with men"},
    { value: "Sex for drugs/money", label: "Sex for drugs/money"}
];

export const medRisk1 = [ "Sex without a condom","Sex with a prostitute","Sex for drugs/money","Men having sex with men","Non-monogamous"];
export const medRisk2 = [ 
    { value: "I am abstinent – not having sex", label: "I am abstinent – not having sex"},
    { value: "I use condoms 100% of the time", label: "I use condoms 100% of the time"},
    { value: "I am monogamous – sex with 1 person", label: "I am monogamous – sex with 1 person"}
];
export const clientLangList = [ "", "Armenian","Arabic", "English","Spanish","French","Italian","German","Greek","Polish","Portugese","Russian","Swedish",
    "American Sign Language","Chinese", "Korean","Client Doesn’t Know","Client Rsefiused"];

    export const clientLang2 = [ 
        {value: "English", label: "English"},
        {value: "Spanish", label: "Spanish"},
        {value: "French", label: "French"},
        {value: "Italian", label: "Italian"},
        {value: "German", label: "German"},
        {value: "Greek", label: "Greek"},
        {value: "Polish", label: "Polish"},
        {value: "Portugese", label: "Portugese"},
        {value: "Russian", label: "Russian"},
        {value: "Swedish", label: "Swedish"},
        {value: "American Sign Language", label: "American Sign Language"},
        {value: "Chinese", label: "Chinese"},
        {value: "Korean", label: "Korean"},
        {value: "Armenian", label: "Armenian"},
        {value: "Arabic", label: "Arabic"}

          
    ];

export const lungSounds = [ 
    {value: "Clear to Auscultation Bilateral Fields", label: "Clear to Auscultation Bilateral Fields"},
    {value: "Other", label: "Other"}
];
export const edema = [
    {value: "None", label: "None"},
    {value: "1", label: "1"},
    {value: "2", label: "2"},
    {value: "3", label: "3"},
    {value: "4", label: "4"}
];
export const historyOf = [
    {value: "Dyspnea", label: "Dyspnea"},
    {value: "SOB", label: "SOB"},
    {value: "Orthopnea", label: "Orthopnea"},
    {value: "Cough", label: "Cough"},
    {value: "Chest Pain", label: "Chest Pain"},
    {value: "Pacemaker Placement", label: "Pacemaker Placement"},
    {value: "AICD", label: "AICD"}
];

export const clientPain = [
    {value: "Denies Pain/Without Non-verbal Indicators", label: "Denies Pain/Without Non-verbal Indicators"},
    {value: "1", label: "1"},
    {value: "2", label: "2"},
    {value: "3", label: "3"},
    {value: "4", label: "4"},
    {value: "5", label: "5"},
    {value: "6", label: "6"},
    {value: "7", label: "7"},
    {value: "8", label: "8"},
    {value: "9", label: "9"},
    {value: "10", label: "10"},
];

export const painHistory = [
    {value: "Frequent*", label: "Frequent*"},
    {value: "Almost Constant*", label: "Almost Constant*"},
    {value: "Occasional*", label: "Occasional*"},
    {value: "Rarely / None", label: "Rarely / None"},
];

export const weightBearing = [
    {value: "Full weight", label: "Full weight"},
    {value: "Partial weight", label: "Partial weight"},
    {value: "Non-weight", label: "Non-weight"},
    {value: "Bed rest", label: "Bed rest"},
];

export const bowelBladder = [
    {value: "Continent of both Bowel & Bladder", label: "Continent of both Bowel & Bladder"},
    {value: "History of Incontinence", label: "History of Incontinence"},
    {value: "Unable to Determine Status", label: "Unable to Determine Status"},
    // {value: "", label: ""},
    // {value: "", label: ""},
    // {value: "", label: ""},
    // {value: "", label: ""},
    // {value: "", label: ""},
    // {value: "", label: ""},
];

export const transfers = [
    {value: "Independently", label: "Independently"},
    {value: "One person assist", label: "One person assist"},
    {value: "Two person assist", label: "Two person assist"},
    {value: "Mechanical lift", label: "Mechanical lift"},
];

export const ambulation = [
    {value: "Independent", label: "Independent"},
    {value: "Needs Assistance", label: "Needs Assistance"},
    {value: "Unable", label: "Unable"},
];

export const mobDevices = [
    {value: "Cane / Crutch", label: "Cane / Crutch"},
    {value: "Walker", label: "Walker"},
    {value: "Wheelchair", label: "Wheelchair"},
    {value: "Scooter", label: "Scooter"},
];

export const elimMethUsed = [
    {value: "Toilet", label: "Toilet"},
    {value: "Urinal", label: "Urinal"},
    {value: "Bedpan", label: "Bedpan"},
    {value: "Briefs/Insert", label: "Briefs/Insert"},
    {value: "Commode", label: "Commode"},
    {value: "Colostomy", label: "Colostomy"},
    {value: "Ileostomy", label: "Ileostomy"},
    {value: "Urostomy", label: "Urostomy"},
    {value: "Nephrostomy", label: "Nephrostomy"},
];
export const abdomen = [
    {value: "Soft", label: "Soft"},
    {value: "Firm", label: "Firm"},
    {value: "Distended", label: "Distended"},
    {value: "Tender", label: "Tender"}
];

export const physicalFuncStat = [
    {value: "Full/Functional ROM", label: "Full/Functional ROM"},
    {value: "Paralysis", label: "Paralysis"},
    {value: "Amputee", label: "Amputee"},
    {value: "Contractures", label: "Contractures"},
    {value: "Hip Precautions", label: "Hip Precautions"}
];

export const adlLevel = [
    {value: "Independent", label: "Independent"},
    {value: "Some Assist", label: "Some Assist"},
    {value: "Dependent", label: "Dependent"}
];

export const nutrHyd = [
    {value: "No recent history of nutrition, hydration, or weight issue", label: "No recent history of nutrition, hydration, or weight issue"},
    {value: "Recent history of weight gain", label: "Recent history of weight gain"},
    {value: "Recent history of weight loss", label: "Recent history of weight loss"},
    {value: "Diagnosis of malnutrition, failure to thrive, or end-stage", label: "Diagnosis of malnutrition, failure to thrive, or end-stage"},
    {value: "Unable to determine hls.tory from admission sources", label: "Unable to determine hls.tory from admission sources"},
    {value: "", label: ""},
];
export const enteral = [
    {value: "NGT", label: "NGT"},
    {value: "GT", label: "GT"},
    {value: "JT", label: "JT"}
];
export const oral = [
    {value: "Lesions", label: "Lesions"},
    {value: "Upper Denture", label: "Upper Denture"},
    {value: "Lower Denture", label: "Lower Denture"},
    {value: "Partials", label: "Partials"},
    {value: "Natural Teeth", label: "Natural Teeth"},
    {value: "Broken Teeth", label: "Broken Teeth"},
    {value: "Poor Dentition", label: "Poor Dentition"}
];

export const communication = [
    {value: "Clear", label: "Clear"},
    {value: "Unclear", label: "Unclear"},
    {value: "Slurred", label: "Slurred"},
    {value: "None", label: "None"},
    {value: "Writes Messages", label: "Writes Messages"},
    {value: "Signs / Gestures/ Sounds", label: "Signs / Gestures/ Sounds"},
    {value: "Lip Reads", label: "Lip Reads"},
    {value: "Communication Board", label: "Communication Board"}
];
export const hearingVision = [
    {value: "Adequate", label: "Adequate"},
    {value: "Poor", label: "Poor"},
    {value: "Deaf", label: "Deaf"}
];

export const hearingVision2 = [
    {value: "Adequate", label: "Adequate"},
    {value: "Poor", label: "Poor"},
    {value: "Blind", label: "Blind"}
];

export const skinRisk = [
    {value: "Has Pressure Ulcer(s)", label: "Has Pressure Ulcer(s)"},
    {value: "History of Pressure Ulcer(s)", label: "History of Pressure Ulcer(s)"}
];

export const initialSkin = [
    {value: "Pressure Reducing Mattress\",\"Chair or W/C Cushion", label: "Pressure Reducing Mattress\",\"Chair or W/C Cushion"},
    {value: "Repositioning Program", label: "Repositioning Program"},
    {value: "Heel Elevation", label: "Heel Elevation"},
    {value: "Patient Teaching", label: "Patient Teaching"},
    {value: "Nutritional Interventions", label: "Nutritional Interventions"},
    {value: "Incontinence Management", label: "Incontinence Management"},
    {value: "Specialty Mattress-LAL,etc", label: "Specialty Mattress-LAL,etc"},
    {value: "Foot Cradle", label: "Foot Cradle"}
];
/**/

export const falls = [ "History of Falls(Last 30 Days)","History of Falls(Last 2-6 Months)","Fall Resulting in Fracture: Last 6 Months"];
export const sideRails = [ "Is the bed equipped with any type of rails","Is safety maintained if rails are used","Do rails assist with bed mobility or transfers","Do rails allow freedom of movement"];
export const elopement = [ "Self-mobile by ambulation or wheelchair","History of Elopement in the last 6 months","Repetitive Pacing or Aimless Wandering","Asking how to Leave or Purposeful Exit-seeking","Expresses Desire to Leave Facility or Go Home"];
export const fallsClinical = [ "Evaluated room for immediate safety issues","Oriented to room, facility routine and use of call light","Placement of tab alarm or sensor"];
export const sideClinical = [ "If the first question is Yes and any of the other questions are No, side rails are not recommended without further assessment of need; Alternative devices and interventions should also be considered.","If Yes to all questions, side rails may be considered."];
export const elopeClinical = [ "Yes to self-mobile with No on additional risk factors, residents is not generally considered at risk for elopement","Yes to self-mobile and yes on 1 or more risk factors; Resident is considered to be at risk for elopement, implement an elopement risk prevention care plan"];
export const functionalCommunication = [ 
    {value: "Verbally", label: "Verbally"},
    {value: "Facial expressions or gestures", label: "Facial expressions or gestures"},
    {value: "Sounds or movements", label: "Sounds or movements"},
    {value: "Talking device", label: "Talking device"}
];

export const ambulatoryStatus = [
    {value: "", label: ""},
    {value: "Self", label: "Self"},
    {value: "Partial Assistance", label: "Partial Assistance"},
    {value: "Complete Assistance", label: "Complete Assistance"},
    {value: "Limb Braces", label: "Limb Braces"},
    {value: "Cane", label: "Cane"},
    {value: "Walker", label: "Walker"},
    {value: "Wheel Chair", label: "Wheel Chair"},
    {value: "Needs assistance in transferring in & out of bed", label: "Needs assistance in transferring in & out of bed"},
];

export const medicationData = [ 
    ['Tylenol', '1x/day', 'None', 'Yes'],
]; // eslint-disable-line

//
// export const medCond = [ "","","","","","","","","",""];
// const test = [ "","",];
// const test = [
//     {id: "", value: ""},
// ];


export default {
    medicationData, clientGenders, mfList, substanceAbuseOften, substanceAbuseUse, substanceList, clientEthnicityList,ynd, PatientProfileList, ppcList, acpList, finList, famList,section4List,encTypeList,hhhSiteList,behContractList, gadQuestList, gadDifList, crList, section5List, section6List,
    cmOb1,cmOb2,cmOb3,cmOb4,cmOb5,cmOb6,cmOb7,cmOb8,cmOb9,cmOb10,cmOb11, allergyList, edema, clientPronounsList, clientVeteranStatus, clientCitizenStatus, authClientAuthCheckInfo
}