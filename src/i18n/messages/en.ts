export const enMessages = {
  brand: "B-SCAN Connect",
  metadata: {
    description:
      "An accessible support-navigation, opportunity-matching, referral, and application-tracking platform for persons with disabilities in Bangladesh.",
  },
  navigation: {
    label: "Primary navigation",
    items: {
      support: "Find Support",
      opportunities: "Opportunities",
      organizations: "Organizations",
      referrals: "My Referrals",
      applications: "My Applications",
      saved: "Saved",
      notifications: "Notifications",
      profile: "Profile",
    },
  },
  home: {
    eyebrow: "Accessible support navigation",
    heading: "Find relevant disability support and opportunities.",
    introduction:
      "B-SCAN Connect is being designed to bring trustworthy information, understandable match explanations, and personal progress tracking into one accessible place.",
  },
  footer: {
    disclaimer:
      "B-SCAN Connect does not guarantee a service, referral outcome, admission, scholarship, or employment decision.",
  },
  publicDiscovery: {
    organizationsTitle: "Organizations",
    supportTitle: "Find Support",
    opportunitiesTitle: "Opportunities",
    searchLabel: "Search",
    searchPlaceholder: "Search by keyword",
    districtLabel: "District",
    allDistricts: "All districts",
    categoryLabel: "Category",
    allCategories: "All categories",
    deliveryModeLabel: "Delivery method",
    allDeliveryModes: "All delivery methods",
    typeLabel: "Opportunity type",
    allTypes: "All types",
    classificationLabel: "Disability inclusion",
    allClassifications: "All classifications",
    applyFilters: "Apply filters",
    resetFilters: "Reset",
    resultsFound: "record(s) found",
    closedApplications: "Applications closed",
    deadlineLabel: "Deadline",
    viewDetails: "View details",
    noResults: "No published records match these filters yet.",
    noResultsHint:
      "Verified records appear here after an administrator publishes them. Try clearing the filters.",
    evidenceHeading: "Sources and verification",
    sourcesEmpty: "No public source references are recorded for this entry.",
    verificationVerified: "Independently verified by B-SCAN Connect",
    verificationNextReview: "Next scheduled review",
    accessibilitySummaryHeading: "Accessibility notes",
    eligibilityHeading: "Eligibility information",
    contactInstructionsHeading: "How to make contact",
    publicContactsHeading: "Public contacts",
    websiteLabel: "Organization website",
    organizationSection: "About the organization",
    servicesFromOrganization: "Services from this organization",
    opportunitiesFromOrganization: "Opportunities from this organization",
    classificationLabels: {
      PWD_RESERVED: "Reserved for persons with disabilities",
      EXPLICITLY_INCLUSIVE: "Explicitly inclusive of persons with disabilities",
      GENERAL_UNVERIFIED: "General (unverified)",
    },
    deliveryModeLabels: {
      IN_PERSON: "In person",
      REMOTE: "Remote / online",
      HYBRID: "Hybrid",
      NOT_SPECIFIED: "Not specified",
    },
    opportunityTypeLabels: {
      EMPLOYMENT: "Employment",
      EDUCATION: "Education",
      TRAINING: "Training",
      SCHOLARSHIP: "Scholarship",
    },
  },
  matching: {
    panelHeading: "Why this may match you",
    potentialMatchLabel: "Potential match",
    scoreLabel: "Relevance score",
    confidenceLabel: "Confidence",
    reasonsHeading: "Reasons",
    missingInformationHeading: "Information that still needs confirmation",
    disclaimer:
      "This is a potential match only. The external organization makes the final decision; B-SCAN Connect does not guarantee eligibility, admission, employment, or service.",
    consentPrompt:
      "Potential matching is optional. Grant matching consent in your privacy settings to see why a record may suit you.",
    consentCta: "Review matching consent in your profile",
    signInToMatch: "Sign in as a registered user to see why this may match you.",
    excludedGeneric:
      "A mandatory requirement does not appear to match information currently recorded in your profile.",
    excludedAreaPrefix: "The area to review:",
    notCurrentlyAvailable: "This record is not currently available for matching.",
    deadlinePassed: "The application deadline has passed.",
    notActiveYet: "This record is not active yet.",
    // Weighted criterion messages
    opportunityTypeMatch: "Matches the types of opportunity you selected.",
    opportunityTypeMismatch: "Does not match the types of opportunity you selected.",
    opportunityTypesMissing:
      "Your profile does not yet record which types of opportunity interest you.",
    locationMatch: "Located in the area recorded in your profile.",
    locationPartialRelocation:
      "Located outside your recorded area, but you indicated willingness to relocate.",
    locationMismatch: "Located outside the area recorded in your profile.",
    locationUnknown: "Location is missing either from this listing or from your profile.",
    categoryMatch: "Matches the kind of support you recorded in your profile.",
    categoryMismatch: "Does not match the kind of support you recorded.",
    needsMissing: "Your profile does not yet record the kind of support you are looking for.",
    disabilityReservedMatch: "Reserved for persons with disabilities, consistent with your profile.",
    disabilityInclusiveMatch:
      "Explicitly inclusive of persons with disabilities, consistent with your profile.",
    disabilityContextMissingForInclusive:
      "Your profile does not record disability context, so inclusion cannot be compared; please confirm requirements directly.",
    disabilityInclusionUnverified:
      "Disability inclusion is not verified for this record; it is shown as General (unverified).",
    ageMatch: "Fits the recorded age range.",
    ageMismatch: "Does not fit the recorded age range.",
    ageUnknown: "The age requirement could not be compared with your profile.",
    educationMatch: "Matches the recorded education requirement.",
    educationUnknown:
      "The stated education requirement could not be compared reliably with your profile; please confirm it.",
    deliveryMatch: "Offered in your preferred way (in person, remote, or hybrid).",
    deliveryMismatch: "Not offered in the way you prefer.",
    deliveryUnknown: "The delivery method needs confirmation.",
    accessibilityPartial:
      "Describes accessibility features; please confirm they meet your specific needs.",
    accessibilityUnknown:
      "The source does not describe accessibility accommodations; please confirm availability.",
    accessibilityPreferencesMissing:
      "Your profile does not record accessibility preferences, so accommodations cannot be compared.",
  },
} as const;
