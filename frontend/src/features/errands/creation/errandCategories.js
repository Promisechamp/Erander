import { Briefcase, Home, ShieldCheck, ShoppingBag, Truck } from "lucide-react";

/**
 * Everything that differs between errand categories lives here, so the form,
 * the create modal and the edit page all read from one place.
 *
 * `customerCreatable` controls which categories the customer create modal
 * offers. Business errands are created from the business portal.
 */
export const ERRAND_CATEGORIES = {
  shopping: {
    value: "shopping",
    label: "Shopping and Groceries",
    description: "Buy groceries, household supplies, personal items and other products.",
    icon: ShoppingBag,
    formHint: "Add the items you need, quantities, shopping preferences and delivery details.",
    descriptionPlaceholder:
      "List what you need, quantities, preferred brands or acceptable alternatives...",
    hasItems: true,
    customerCreatable: true,
    detailFields: [
      { name: "preferred_store", label: "Preferred shop or store", placeholder: "e.g. Mile 3 Market or a named supermarket" },
      { name: "allow_substitutions", label: "Allow suitable substitutions?", type: "checkbox" },
      { name: "substitution_instructions", label: "Substitution instructions", placeholder: "What alternatives are acceptable?", multiline: true, dependsOn: "allow_substitutions" },
      { name: "delivery_contact_name", label: "Delivery contact name", placeholder: "Who should receive the shopping?" },
      { name: "delivery_contact_phone", label: "Delivery contact phone", placeholder: "Recipient phone number" },
    ],
  },

  delivery: {
    value: "delivery",
    label: "Item Pickup and Delivery",
    description: "Arrange collection and delivery of packages, purchases and personal belongings.",
    icon: Truck,
    formHint: "Describe the item, where it should be collected and where it should be delivered.",
    descriptionPlaceholder:
      "Describe the item, collection requirements and delivery instructions...",
    hasItems: false,
    customerCreatable: true,
    detailFields: [
      { name: "item_category", label: "Item type", placeholder: "e.g. parcel, electronics, clothing" },
      { name: "package_count", label: "Number of items or packages", placeholder: "e.g. 2" },
      { name: "pickup_location_instructions", label: "Pickup address and directions", placeholder: "Enter the full pickup address, landmark and directions", multiline: true },
      { name: "pickup_contact_name", label: "Pickup contact name", placeholder: "Person handing over the item" },
      { name: "pickup_contact_phone", label: "Pickup contact phone", placeholder: "Pickup contact phone number" },
      { name: "recipient_name", label: "Recipient name", placeholder: "Person receiving the item" },
      { name: "recipient_phone", label: "Recipient phone", placeholder: "Recipient phone number" },
    ],
  },

  confidential: {
    value: "confidential",
    label: "Document and Confidential Pickup and Delivery",
    description: "Collect and deliver documents, confidential files and sensitive materials.",
    icon: ShieldCheck,
    formHint:
      "Describe the document or material and explain any recipient verification or confidentiality requirements. Do not upload highly sensitive information unless the platform provides an approved secure attachment flow.",
    descriptionPlaceholder:
      "Describe the document or material, authorized recipient and confidentiality requirements...",
    hasItems: false,
    customerCreatable: true,
    detailFields: [
      { name: "document_type", label: "Document or material type", placeholder: "e.g. signed contract, sealed envelope, business file" },
      { name: "confidentiality_level", label: "Confidentiality instructions", placeholder: "e.g. confidential; keep sealed; do not disclose contents" },
      { name: "authorized_recipient_only", label: "Only the named recipient may receive it", type: "checkbox" },
      { name: "recipient_name", label: "Authorized recipient name", placeholder: "Full name of the authorized recipient", dependsOn: "authorized_recipient_only" },
      { name: "recipient_phone", label: "Recipient phone", placeholder: "Recipient phone number" },
      { name: "signature_required", label: "Require a signature on delivery", type: "checkbox" },
      { name: "pickup_contact", label: "Pickup contact and instructions", placeholder: "Who will hand over the document and how should the erander contact them?", multiline: true },
    ],
  },

  home_help: {
    value: "home_help",
    label: "Home and Everyday Tasks",
    description: "Get help with practical home-related and everyday personal tasks.",
    icon: Home,
    formHint: "Explain the task, where it needs to happen, any materials required and the expected result.",
    descriptionPlaceholder:
      "Describe the task, expected result, materials and any access instructions...",
    hasItems: false,
    customerCreatable: true,
    detailFields: [
      { name: "task_category", label: "Task category", placeholder: "e.g. home assistance, queueing, laundry-related task" },
      { name: "materials_needed", label: "Materials or supplies needed", placeholder: "List any materials required", multiline: true },
      { name: "materials_provided_by", label: "Who will provide the materials?", placeholder: "Customer, erander, or to be agreed" },
      { name: "expected_duration", label: "Expected task duration", placeholder: "e.g. 2 hours" },
      { name: "access_instructions", label: "Access instructions", placeholder: "Gate, floor, entry or arrival instructions", multiline: true },
    ],
  },

  business_support: {
    value: "business_support",
    label: "Business Errands",
    description: "Delegate office errands, procurement and other business-related tasks.",
    icon: Briefcase,
    formHint: "Describe the business task, relevant contacts, budget expectations and any approval instructions.",
    descriptionPlaceholder:
      "Describe the business task, contacts, procurement needs and approval instructions...",
    hasItems: false,
    customerCreatable: false,
    detailFields: [
      { name: "business_task_category", label: "Business task category", placeholder: "e.g. office errand, procurement, document collection" },
      { name: "business_name", label: "Business or organisation name", placeholder: "Business name" },
      { name: "business_contact_name", label: "Business contact person", placeholder: "Contact person's name" },
      { name: "business_contact_phone", label: "Business contact phone", placeholder: "Contact phone number" },
      { name: "approval_required", label: "Does this task require business approval?", type: "checkbox" },
      { name: "procurement_instructions", label: "Procurement or spending instructions", placeholder: "Approved supplier, purchasing limits or approval steps", multiline: true },
    ],
  },
};

/** Categories offered by the customer create modal, in display order. */
export const CUSTOMER_CATEGORIES = Object.values(ERRAND_CATEGORIES).filter(
  (category) => category.customerCreatable
);

/** Config for a category, or null when unknown. Check `isSupportedCategory` first. */
export function getCategoryConfig(category) {
  return ERRAND_CATEGORIES[category] || null;
}

export function isSupportedCategory(category) {
  return Boolean(ERRAND_CATEGORIES[category]);
}
